// import { NextRequest, NextResponse } from 'next/server'
// import { prisma } from '@/libs/prisma'
// import { z } from 'zod'
// import { sendSMS } from '@/utils/sendsms'

// // Updated validation schema to include checkout flag
// export async function POST(request: NextRequest) {
//   try {
//     const body = await request.json()
//     console.log('Request body:', body)
//     const { transact } = body
//     const validatedData = paymentSchema.parse(body)
//     const { bookingId, amount, totalAmount, checkout, checkoutDate } = validatedData

//     return await prisma.$transaction(async tx => {
//       const booking = await tx.booking.findUnique({
//         where: { id: bookingId },
//         include: {
//           bill: true,
//           payments: true,
//           bookedRooms: true,
//           customer: true
//         }
//       })
//       console.log('booking found')
//       if (!booking) {
//         return NextResponse.json({ success: false, error: 'Booking not found' }, { status: 404 })
//       }

//       // Handle checkout if requested
//       if (checkout) {
//         if (booking.bookingstatus === 0) {
//           return NextResponse.json({ success: false, error: 'Booking already closed' }, { status: 400 })
//         }

//         const currentDate = checkoutDate ? new Date(checkoutDate) : new Date()

//         // Update booking status and rooms
//         await tx.booking.update({
//           where: { id: bookingId },
//           data: { bookingstatus: 0 }
//         })
//         console.log('Booking status updated to closed')
//         // Update room statuses
//         await Promise.all(
//           booking.bookedRooms.map(room =>
//             tx.room.update({
//               where: { id: room.roomId },
//               data: { roomStatus: 0, updatedAt: currentDate }
//             })
//           )
//         )
//         console.log('Room statuses updated to available')
//         // Update booking rooms with checkout info
//         await Promise.all(
//           booking.bookedRooms.map(room => {
//             const checkInDate = new Date(room.checkIn)
//             const durationInMs = currentDate.getTime() - checkInDate.getTime()
//             const stayedDays = Math.max(1, Math.ceil(durationInMs / (1000 * 60 * 60 * 24)))

//             return tx.bookingRoom.update({
//               where: { id: room.id },
//               data: {
//                 isCheckedOut: true,
//                 checkOut: currentDate,
//                 stayed: stayedDays
//               }
//             })
//           })
//         )
//         console.log('Booking rooms updated with checkout info')
//       }

//       // Handle bill creation/update
//       let bill
//       if (booking.bill) {
//         bill = await tx.bill.update({
//           where: { id: booking.bill.id },
//           data: {
//             totalAmount,
//             updatedAt: new Date()
//           }
//         })
//       } else {
//         // Calculate total tax from all booking rooms
//         const totalTax = booking.bookedRooms.reduce((sum, room) => {
//           return sum + (Number(room.tax) || 0)
//         }, 0)

//         // Determine if this is a tax bill or non-tax bill
//         const isTaxBill = totalTax > 0
//         const prefixName = isTaxBill ? 'tax' : 'non_tax'

//         // Create new bill with invoice number based on tax status
//         const invoicePrefix = await tx.invoiceprefix.findFirst({
//           where: {
//             name: prefixName,
//             status: true
//           }
//         })
//         console.log('Invoice prefix fetched:', invoicePrefix)
//         if (!invoicePrefix) {
//           return NextResponse.json(
//             {
//               success: false,
//               error: `No active invoice prefix found for ${prefixName}`
//             },
//             { status: 400 }
//           )
//         }

//         const formattedNumber = String(invoicePrefix.number).padStart(4, '0')
//         const invoiceId = `${invoicePrefix.prefix}${formattedNumber}`

//         await tx.invoiceprefix.update({
//           where: { id: invoicePrefix.id },
//           data: { number: invoicePrefix.number + 1 }
//         })

//         bill = await tx.bill.create({
//           data: {
//             bookingId: booking.id,
//             invoiceId,
//             totalAmount: totalAmount || 0,
//             istax: isTaxBill // Set istax based on whether there's tax
//           }
//         })
//         console.log('New bill created:', bill)
//       }

//       // Create payment
//       const payment = await tx.payment.create({
//         data: {
//           billId: bill.id,
//           bookingId,
//           amount,
//           method: validatedData.method,
//           note: validatedData.note,
//           transactionid: transact,
//           bankAccountId: validatedData.bank || null
//         }
//       })
//       console.log('Payment recorded:', payment)
//       // Calculate payment summary
//       const totalPaid = booking.payments.reduce((sum, p) => sum + Number(p.amount), 0) + Number(amount)
//       const balance = Number(bill.totalAmount) - totalPaid
//       // if (booking.customer?.phoneNumber) {
//       //   await sendSMS(booking.customer.phoneNumber, 'reviewRequest', {
//       //     name: booking.customer.name || 'Guest',
//       //     date: `on ${new Date().toLocaleDateString('en-IN', {
//       //       day: 'numeric',
//       //       month: 'short',
//       //       year: 'numeric'
//       //     })}`
//       //   })
//       // }
//       return NextResponse.json({
//         success: true,
//         data: {
//           bookingId,
//           payment,
//           bill,
//           checkoutProcessed: checkout,
//           totalPaid,
//           balance,
//           message: `Payment processed${checkout ? ' and booking checked out' : ''} successfully`
//         }
//       })
//     })
//   } catch (error: any) {
//     console.error('Error:', error)
//     if (error instanceof z.ZodError) {
//       return NextResponse.json({ success: false, error: 'Invalid data', details: error.errors }, { status: 400 })
//     }
//     return NextResponse.json({ success: false, error: 'Server error', details: error.message }, { status: 500 })
//   }
// }

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { z } from 'zod'
import { sendSMS } from '@/utils/sendsms'

// Updated validation schema to include checkout flag
const paymentSchema = z.object({
  bookingId: z.number().int().positive(),
  amount: z.number().positive(),
  method: z.number(),
  note: z.string().optional(),
  totalAmount: z.number().positive().optional(),
  checkout: z.boolean().optional().default(false), // New field for checkout flag
  checkoutDate: z.string().optional(), // Optional checkout date
  bank: z.number().optional(),
  transact: z.string().optional()
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    console.log('Request body:', body)
    const { transact } = body
    const validatedData = paymentSchema.parse(body)
    const { bookingId, amount, totalAmount, checkout, checkoutDate } = validatedData

    return await prisma.$transaction(async tx => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          bill: true,
          payments: true,
          bookedRooms: true,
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

        const currentDate = checkoutDate ? new Date(checkoutDate) : new Date()

        // Fetch room tax percentage from tax table
        const roomTax = await tx.tax.findUnique({
          where: { name: 'room' }
        })
        console.log('Room tax fetched:', roomTax)

        if (!roomTax) {
          return NextResponse.json({ success: false, error: 'Room tax configuration not found' }, { status: 400 })
        }

        // Update booking status and rooms
        await tx.booking.update({
          where: { id: bookingId },
          data: { bookingstatus: 0 }
        })
        console.log('Booking status updated to closed')

        // Update room statuses
        await Promise.all(
          booking.bookedRooms.map(room =>
            tx.room.update({
              where: { id: room.roomId },
              data: { roomStatus: 0, updatedAt: currentDate }
            })
          )
        )
        console.log('Room statuses updated to available')

        // Update booking rooms with checkout info and recalculate tax
        await Promise.all(
          booking.bookedRooms.map(room => {
            const checkInDate = new Date(room.checkIn)
            const durationInMs = currentDate.getTime() - checkInDate.getTime()
            const stayedDays = Math.max(1, Math.ceil(durationInMs / (1000 * 60 * 60 * 24)))

            const bookedPrice = Number(room.bookedPrice) || 0
            const extraBedPrice = Number(room.extraBedPrice) || 0
            const extraBeds = Number(room.extraBeds) || 0 // make sure you have this field

            // only count extra beds if > 0
            const totalRoomPrice = (bookedPrice + (extraBeds > 0 ? extraBedPrice * extraBeds : 0)) * stayedDays

            const newTaxAmount = (totalRoomPrice * roomTax.percentage) / 100
            console.log(`Recalculated tax for room ${room.id}:`, newTaxAmount, roomTax.percentage, totalRoomPrice)

            return tx.bookingRoom.update({
              where: { id: room.id },
              data: {
                isCheckedOut: true,
                checkOut: currentDate,
                stayed: stayedDays,
                tax_percentage: roomTax.percentage,
                tax: newTaxAmount
              }
            })
          })
        )

        console.log('Booking rooms updated with checkout info and recalculated tax')
      }

      // Handle bill creation/update
      let bill
      if (booking.bill) {
        bill = await tx.bill.update({
          where: { id: booking.bill.id },
          data: {
            totalAmount,
            updatedAt: new Date()
          }
        })
      } else {
        // Calculate total tax from all booking rooms
        const totalTax = booking.bookedRooms.reduce((sum, room) => {
          return sum + (Number(room.tax) || 0)
        }, 0)

        // Determine if this is a tax bill or non-tax bill
        const isTaxBill = totalTax > 0
        const prefixName = isTaxBill ? 'tax' : 'non_tax'

        // Create new bill with invoice number based on tax status
        const invoicePrefix = await tx.invoiceprefix.findFirst({
          where: {
            name: prefixName,
            status: true
          }
        })
        console.log('Invoice prefix fetched:', invoicePrefix)
        if (!invoicePrefix) {
          return NextResponse.json(
            {
              success: false,
              error: `No active invoice prefix found for ${prefixName}`
            },
            { status: 400 }
          )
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
            totalAmount: totalAmount || 0,
            istax: isTaxBill // Set istax based on whether there's tax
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
          transactionid: transact,
          bankAccountId: validatedData.bank || null
        }
      })
      console.log('Payment recorded:', payment)

      // Calculate payment summary
      const totalPaid = booking.payments.reduce((sum, p) => sum + Number(p.amount), 0) + Number(amount)
      const balance = Number(bill.totalAmount) - totalPaid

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
          totalPaid,
          balance,
          message: `Payment processed${checkout ? ' and booking checked out' : ''} successfully`
        }
      })
    })
  } catch (error: any) {
    console.error('Error:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: 'Invalid data', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ success: false, error: 'Server error', details: error.message }, { status: 500 })
  }
}
