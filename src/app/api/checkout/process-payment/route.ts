// api/checkout/process-payment/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { z } from 'zod'
import { sendSMS } from '@/utils/sendsms'
import { withLogger } from '@/libs/withlogger'

const paymentSchema = z.object({
  bookingId: z.number().int().positive(),
  amount: z.number().positive(),
  method: z.number(),
  note: z.string().optional(),
  paymentDate: z.string().optional(),
  totalAmount: z.number().positive().optional(),
  checkout: z.boolean().optional().default(false),
  checkoutDate: z.string().optional(),
  bank: z.number().optional(),
  transact: z.string().optional()
})

export const POST = withLogger(async (request: NextRequest) => {
  try {
    const body = await request.json()
    console.log('Request body:', body)
    const { transact } = body
    const validatedData = paymentSchema.parse(body)
    const { bookingId, amount, totalAmount, checkout, checkoutDate, paymentDate } = validatedData
    const serviceAmount = Number(body.serviceAmount) || 0
    return await prisma.$transaction(async tx => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          bill: true,
          payments: true,
          bookedRooms: {
            where: {
              status: true
            }
          },
          customer: true
        }
      })
      console.log('booking found')

      if (!booking) {
        return NextResponse.json({ success: false, error: 'Booking not found' }, { status: 404 })
      }

      // Handle checkout if requested
      if (checkout) {
        if (booking.bookingstatus === 0) {
          return NextResponse.json({ success: false, error: 'Booking already closed' }, { status: 400 })
        }

        const activeRooms = booking.bookedRooms.filter(room => !room.isCheckedOut)

        if (activeRooms.length === 0) {
          return NextResponse.json({ success: false, error: 'All rooms are already checked out' }, { status: 400 })
        }

        const currentDate = checkoutDate ? new Date(checkoutDate) : new Date()

        // Fetch room tax percentage from tax table
        const roomTax = await tx.tax.findUnique({
          where: { name: 'room' }
        })
        console.log('Room tax fetched:', roomTax)

        const isTaxable = booking.bill?.istax ?? booking.bookedRooms.some(room => room.tax_percentage !== null)

        if (!roomTax) {
          return NextResponse.json({ success: false, error: 'Room tax configuration not found' }, { status: 400 })
        }

        // Update booking status
        await tx.booking.update({
          where: { id: bookingId },
          data: { bookingstatus: 0 }
        })
        console.log('Booking status updated to closed')

        // FIXED: Update ONLY active room statuses
        await Promise.all(
          activeRooms.map(room =>
            tx.room.update({
              where: { id: room.roomId },
              data: { roomStatus: 0, updatedAt: currentDate }
            })
          )
        )
        console.log('Active room statuses updated to available')

        // FIXED: Update ONLY active booking rooms with checkout info and recalculate tax
        await Promise.all(
          activeRooms.map(room => {
            const checkInDate = new Date(room.checkIn)
            const durationInMs = currentDate.getTime() - checkInDate.getTime()
            const stayedDays = Math.max(1, Math.ceil(durationInMs / (1000 * 60 * 60 * 24)))

            const bookedPrice = Number(room.bookedPrice) || 0
            const extraBedPrice = Number(room.extraBedPrice) || 0
            const extraBeds = Number(room.extraBeds) || 0

            const totalRoomPrice = (bookedPrice + (extraBeds > 0 ? extraBedPrice * extraBeds : 0)) * stayedDays
            const newTaxAmount = isTaxable && roomTax ? (totalRoomPrice * roomTax.percentage) / 100 : null

            console.log(`Recalculated tax for room ${room.id}:`, newTaxAmount, roomTax.percentage, totalRoomPrice)

            return tx.bookingRoom.update({
              where: { id: room.id },
              data: {
                isCheckedOut: true,
                checkOut: currentDate,
                stayed: stayedDays,
                tax_percentage: isTaxable ? roomTax.percentage : null,
                tax: isTaxable ? newTaxAmount : null
              }
            })
          })
        )

        console.log('Active booking rooms updated with checkout info and recalculated tax')
      }

      // Handle bill creation/update
      let bill
      const updatedBooking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          services: true,
          bookedRooms: {
            where: {
              status: true
            }
          },
          bill: true,
          payments: true,
          customer: true
        }
      })

      const isTaxable = updatedBooking?.bookedRooms.some(room => room.tax_percentage !== null || Number(room.tax) > 0)

      const isIGST = updatedBooking?.bookedRooms.some(room => room.is_igst)
      const totalTaxAmount = updatedBooking?.bookedRooms.reduce((sum, room) => sum + (Number(room.tax) || 0), 0)

      let roomAmount = 0
      let extraBedAmount = 0

      for (const room of updatedBooking?.bookedRooms ?? []) {
        const stayed = Number(room.stayed || 1)

        roomAmount += Number(room.bookedPrice) * stayed

        extraBedAmount += Number(room.extraBeds || 0) * Number(room.extraBedPrice || 0) * stayed
      }

      const backendServiceAmount =
        updatedBooking?.services?.reduce((sum, service) => sum + Number(service.price || 0), 0) ?? serviceAmount

      const backendTotalAmount = roomAmount + extraBedAmount + backendServiceAmount + Number(totalTaxAmount || 0)

      console.log('Amount comparison', {
        frontendTotal: Number(totalAmount),
        backendTotal: backendTotalAmount,
        frontendService: serviceAmount,
        backendService: backendServiceAmount,
        frontendTax: Number(body.taxAmount || 0),
        backendTax: Number(totalTaxAmount || 0)
      })

      const prefixName = booking.is_mmt ? 'makemytrip' : isTaxable ? 'tax' : 'non_tax'
      if (booking.bill) {
        bill = await tx.bill.update({
          where: { id: booking.bill.id },
          data: {
            totalAmount: backendTotalAmount,
            updatedAt: new Date(),
            taxAmount: totalTaxAmount,
            is_igst: isTaxable ? isIGST : false,
            serviceAmount: backendServiceAmount,
            istax: isTaxable
          }
        })
      } else {
        // Calculate total tax from ALL booking rooms (including already checked out)

        console.log({
          isTaxable,
          prefixName,
          bookingIsMMT: booking.is_mmt
        })

        const invoicePrefix = await tx.invoiceprefix.findFirst({
          where: {
            name: prefixName,
            status: true
          }
        })
        console.log('Invoice prefix fetched:', invoicePrefix)

        if (!invoicePrefix) {
          throw new Error(`No active prefix found for ${prefixName}`)
        }

        const formattedNumber = String(invoicePrefix.number).padStart(4, '0')
        const invoiceId = `${invoicePrefix.prefix}${formattedNumber}`

        await tx.invoiceprefix.update({
          where: { id: invoicePrefix.id },
          data: { number: invoicePrefix.number + 1 }
        })

        bill = await tx.bill.create({
          data: {
            bookingId: booking.id,
            invoiceId,
            totalAmount: backendTotalAmount || 0,
            istax: isTaxable,
            taxAmount: totalTaxAmount,
            is_igst: isTaxable ? isIGST : false,
            serviceAmount: backendServiceAmount,
            is_mmt: booking.is_mmt
          }
        })
        console.log('New bill created:', bill)
      }

      // Create payment
      const payment = await tx.payment.create({
        data: {
          billId: bill.id,
          bookingId,
          amount,
          method: validatedData.method,
          note: validatedData.note,
          date: paymentDate ? new Date(paymentDate) : new Date(),
          transactionid: transact,
          bankAccountId: validatedData.bank || null,
          isadvance: false
        }
      })
      console.log('Payment recorded:', payment)

      // if (booking.customer?.phoneNumber) {
      //   await sendSMS(booking.customer.phoneNumber, 'reviewRequest', {
      //     name: booking.customer.name || 'Guest',
      //     date: `on ${new Date().toLocaleDateString('en-IN', {
      //       day: 'numeric',
      //       month: 'short',
      //       year: 'numeric'
      //     })}`
      //   })
      // }

      return NextResponse.json({
        success: true,
        data: {
          bookingId,
          payment,
          bill,
          checkoutProcessed: checkout,
          message: `Payment processed${checkout ? ' and booking checked out' : ''} successfully`
        }
      })
    })
  } catch (error: any) {
    console.error('Error:', error)
    throw error
  }
})
