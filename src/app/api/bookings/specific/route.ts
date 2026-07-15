// app/api/bookings/specific/route.ts
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'

export const GET = withLogger(async (req: NextRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const bookingId = searchParams.get('bookingId')

    if (!bookingId) {
      return NextResponse.json({ message: 'Booking ID is required' }, { status: 400 })
    }

    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(bookingId) },
      select: {
        id: true,
        bookingref: true,
        bookingstatus: true,
        createdAt: true,
        payments: {
          select: {
            id: true,
            amount: true,
            method: true,
            date: true,
            note: true,
            transactionid: true
          }
        },
        customer: {
          select: {
            id: true,
            name: true,
            phoneNumber: true
          }
        },
        bookedBy: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        bookedRooms: {
          select: {
            id: true,
            room: {
              select: {
                id: true,
                roomNumber: true
              }
            },
            checkIn: true,
            checkOut: true,
            bookedPrice: true,
            tax: true,
            adults: true,
            children: true,
            extraBeds: true,
            extraBedPrice: true,
            isAc: true
          }
        },
        bill: {
          select: {
            id: true,
            totalAmount: true,
            invoiceId: true,
            createdAt: true,
            payments: {
              select: {
                id: true,
                amount: true,
                method: true,
                date: true,
                note: true
              }
            }
          }
        }
      }
    })

    if (!booking) {
      return NextResponse.json({ message: 'Booking not found' }, { status: 404 })
    }

    const totalPaid = booking.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
    const balance = booking.bill ? Number(booking.bill.totalAmount) - totalPaid : 0

    const formattedBooking = {
      id: booking.id,
      bookingref: booking.bookingref,
      bookingstatus: booking.bookingstatus,
      createdAt: booking.createdAt,
      customer: booking.customer,
      bookedBy: booking.bookedBy,
      roomNumbers: booking.bookedRooms.map(br => br.room.roomNumber).join(', '),
      bookedRooms: booking.bookedRooms,
      bill: booking.bill
        ? {
            id: booking.bill.id,
            totalAmount: booking.bill.totalAmount,
            invoiceId: booking.bill.invoiceId,
            createdAt: booking.bill.createdAt,
            totalPaid,
            balance,
            payments: booking.bill.payments
          }
        : null,
      payments: booking.payments
    }

    return NextResponse.json({
      success: true,
      data: formattedBooking
    })
  } catch (error) {
    console.error('Error fetching specific booking:', error)
    throw error
  }
})

function calculateStayedDays(checkIn: Date, checkOut: Date) {
  const diffMs = checkOut.getTime() - checkIn.getTime()
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  return Math.max(days, 1)
}

export const PUT = withLogger(async (req: NextRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const bookingId = Number(searchParams.get('bookingId'))

    if (!bookingId) {
      return NextResponse.json({ success: false, message: 'Booking ID is required' }, { status: 400 })
    }

    const body = await req.json()
    const { customerName, customerPhone, customerEmail, bookedRooms, payments } = body

    const result = await prisma.$transaction(async tx => {
      /* =========================
         1) UPDATE CUSTOMER DETAILS
      ============================*/
      if (customerName || customerPhone || customerEmail) {
        const booking = await tx.booking.findUnique({
          where: { id: bookingId },
          select: { customerId: true }
        })

        if (booking) {
          await tx.customer.update({
            where: { id: booking.customerId },
            data: {
              ...(customerName && { name: customerName }),
              ...(customerPhone && { phoneNumber: customerPhone }),
              ...(customerEmail && { email: customerEmail })
            }
          })
        }
      }

      /* ================================
         2) UPDATE BOOKED ROOMS & STAYED
      =================================*/
      if (Array.isArray(bookedRooms)) {
        await Promise.all(
          bookedRooms.map(async room => {
            if (!room.id) return

            const existingRoom = await tx.bookingRoom.findUnique({
              where: { id: room.id },
              select: {
                tax_percentage: true,
                bookedPrice: true,
                extraBeds: true,
                extraBedPrice: true
              }
            })

            const updateData: any = {
              ...(room.bookedPrice !== undefined && { bookedPrice: room.bookedPrice }),
              ...(room.adults !== undefined && { adults: room.adults }),
              ...(room.children !== undefined && { children: room.children }),
              ...(room.extraBeds !== undefined && { extraBeds: room.extraBeds }),
              ...(room.extraBedPrice !== undefined && { extraBedPrice: room.extraBedPrice }),
              ...(room.isAc !== undefined && { isAc: room.isAc })
            }

            const checkIn = room.checkIn ? new Date(room.checkIn) : null
            const checkOut = room.checkOut ? new Date(room.checkOut) : null

            if (checkIn && checkOut) {
              if (checkOut < checkIn) throw new Error('Checkout cannot be before Check-in')
              updateData.checkIn = checkIn
              updateData.checkOut = checkOut
              updateData.stayed = calculateStayedDays(checkIn, checkOut)

              const stayed = updateData.stayed
              const roomAmount =
                Number(updateData.bookedPrice ?? existingRoom?.bookedPrice ?? 0) +
                Number(updateData.extraBeds ?? existingRoom?.extraBeds ?? 0) *
                  Number(updateData.extraBedPrice ?? existingRoom?.extraBedPrice ?? 0)

              const taxPercentage = Number(existingRoom?.tax_percentage ?? 0)

              updateData.tax = (roomAmount * stayed * taxPercentage) / 100
            }

            return tx.bookingRoom.update({ where: { id: room.id }, data: updateData })
          })
        )
      }

      /* ================================
         3) RECALCULATE BILL TOTAL
      =================================*/
      const updatedBooking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { bookedRooms: true }
      })

      let roomTotal = 0,
        extraTotal = 0,
        taxTotal = 0

      updatedBooking?.bookedRooms.forEach(r => {
        const stay = r.stayed ?? 1
        roomTotal += Number(r.bookedPrice) * stay
        extraTotal += Number(r.extraBedPrice || 0) * (r.extraBeds || 0) * stay
        taxTotal += Number(r.tax || 0)
      })

      const newBillAmount = roomTotal + extraTotal + taxTotal

      await tx.bill.updateMany({
        where: { bookingId },
        data: {
          totalAmount: newBillAmount,
          taxAmount: taxTotal,
          updatedAt: new Date()
        }
      })

      /* ================================
         4) UPDATE PAYMENTS
      =================================*/
      if (Array.isArray(payments)) {
        await Promise.all(
          payments
            .filter(p => p.id)
            .map(p =>
              tx.payment.update({
                where: { id: p.id },
                data: {
                  ...(p.amount !== undefined && { amount: p.amount }),
                  ...(p.method !== undefined && { method: p.method }),
                  ...(p.note !== undefined && { note: p.note }),
                  ...(p.transactionid !== undefined && { transactionid: p.transactionid })
                }
              })
            )
        )
      }

      /* ================================
         5) RETURN FINAL UPDATED BOOKING
      =================================*/
      return tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          customer: true,
          bookedRooms: true,
          bill: true,
          payments: true
        }
      })
    })

    return NextResponse.json({ success: true, message: 'Booking updated successfully', data: result })
  } catch (err: any) {
    console.error('Update Booking Error:', err.message)
    throw err
  }
})
