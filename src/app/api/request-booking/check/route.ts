// // api/request-booking/check/route.ts
// import { PrismaClient } from '@prisma/client'
// import { NextRequest, NextResponse } from 'next/server'

// const prisma = new PrismaClient({
//   log: [
//     { emit: 'event', level: 'query' },
//     { emit: 'stdout', level: 'info' },
//     { emit: 'stdout', level: 'warn' },
//     { emit: 'stdout', level: 'error' }
//   ]
// })

// export async function GET(request: NextRequest) {
//   try {
//     const searchParams = request.nextUrl.searchParams
//     const dateParam = searchParams.get('date')
//     const excludeId = searchParams.get('exclude')

//     if (!dateParam) {
//       return NextResponse.json({ message: 'Date parameter is required' }, { status: 400 })
//     }

//     const date = new Date(dateParam)
//     if (isNaN(date.getTime())) {
//       return NextResponse.json({ message: 'Invalid date format' }, { status: 400 })
//     }

//     const istOffsetMinutes = 330
//     const startOfDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0))
//     startOfDay.setUTCMinutes(startOfDay.getUTCMinutes() - istOffsetMinutes)
//     const endOfDay = new Date(startOfDay)
//     endOfDay.setUTCMinutes(endOfDay.getUTCMinutes() + 24 * 60 - 1)
//     const whereClause: any = {
//       OR: [{ bookingstatus: 2 }],
//       date: {
//         gte: startOfDay,
//         lte: endOfDay
//       },
//       status: true
//     }

//     if (excludeId && !isNaN(Number(excludeId))) {
//       whereClause.id = {
//         not: Number(excludeId)
//       }
//     }

//     const bookings = await prisma.booking.findMany({
//       where: whereClause,
//       select: {
//         id: true,
//         bookingref: true,
//         date: true,
//         rooms: true,
//         customer: {
//           select: {
//             phoneNumber: true,
//             name: true,
//             id: true
//           }
//         },
//         bookedRooms: {
//           select: {
//             room: {
//               select: {
//                 roomNumber: true
//               }
//             }
//           }
//         }
//       }
//     })

//     const totalRooms = bookings.reduce((sum, booking) => sum + booking.rooms, 0)
//     console.log('data', bookings, totalRooms)
//     return NextResponse.json({
//       date: date.toISOString().split('T')[0],
//       totalRooms,
//       bookings: bookings.map(booking => ({
//         id: booking.id,
//         reference: booking.bookingref,
//         date: booking.date,
//         customerId: booking.customer?.id,
//         customerName: booking.customer?.name,
//         phoneNumber: booking.customer?.phoneNumber,
//         rooms: booking.bookedRooms.map(room => room.room.roomNumber)
//       }))
//     })
//   } catch (error) {
//     console.error('Booking Check Error:', error)
//     return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
//   }
// }

// api/request-booking/check/route.ts
import { PrismaClient } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'

const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'stdout', level: 'info' },
    { emit: 'stdout', level: 'warn' },
    { emit: 'stdout', level: 'error' }
  ]
})

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const dateParam = searchParams.get('date')
    const excludeId = searchParams.get('exclude')

    if (!dateParam) {
      return NextResponse.json({ message: 'Date parameter is required' }, { status: 400 })
    }

    const date = new Date(dateParam)
    if (isNaN(date.getTime())) {
      return NextResponse.json({ message: 'Invalid date format' }, { status: 400 })
    }

    const istOffsetMinutes = 330
    const startOfDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0))
    startOfDay.setUTCMinutes(startOfDay.getUTCMinutes() - istOffsetMinutes)
    const endOfDay = new Date(startOfDay)
    endOfDay.setUTCMinutes(endOfDay.getUTCMinutes() + 24 * 60 - 1)
    const whereClause: any = {
      OR: [{ bookingstatus: 2 }],
      date: {
        gte: startOfDay,
        lte: endOfDay
      },
      status: true
    }

    if (excludeId && !isNaN(Number(excludeId))) {
      whereClause.id = {
        not: Number(excludeId)
      }
    }

    const bookings = await prisma.booking.findMany({
      where: whereClause,
      select: {
        id: true,
        bookingref: true,
        date: true,
        rooms: true,
        customer: {
          select: {
            phoneNumber: true,
            name: true,
            id: true
          }
        },
        bookedRooms: {
          select: {
            room: {
              select: {
                roomNumber: true
              }
            }
          }
        },
        payments: {
          select: {
            id: true,
            amount: true,
            method: true,
            date: true,
            transactionid: true,
            note: true,
            isadvance: true,
            billId: true,
            bankAccountId: true
          }
        }
      }
    })

    const totalRooms = bookings.reduce((sum, booking) => sum + booking.rooms, 0)

    // Calculate total payments for each booking
    const bookingsWithPayments = bookings.map(booking => {
      const totalPaid = booking.payments.reduce((sum, payment) => {
        return sum + parseFloat(payment.amount.toString())
      }, 0)

      return {
        id: booking.id,
        reference: booking.bookingref,
        date: booking.date,
        customerId: booking.customer?.id,
        customerName: booking.customer?.name,
        phoneNumber: booking.customer?.phoneNumber,
        rooms: booking.bookedRooms.map(room => room.room.roomNumber),
        payments: booking.payments.map(payment => ({
          id: payment.id,
          amount: parseFloat(payment.amount.toString()),
          method: payment.method,
          methodName: getPaymentMethodName(payment.method),
          date: payment.date,
          transactionId: payment.transactionid,
          note: payment.note,
          isAdvance: payment.isadvance,
          billId: payment.billId,
          bankAccountId: payment.bankAccountId
        })),
        totalPaid: totalPaid,
        hasPayments: booking.payments.length > 0
      }
    })

    console.log('data', bookingsWithPayments, totalRooms)
    return NextResponse.json({
      date: date.toISOString().split('T')[0],
      totalRooms,
      bookings: bookingsWithPayments
    })
  } catch (error) {
    console.error('Booking Check Error:', error)
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
  }
}

// Helper function to convert payment method code to readable name
function getPaymentMethodName(methodCode: number): string {
  const paymentMethods: Record<number, string> = {
    0: 'Cash',
    1: 'Card',
    2: 'Online'
    // Add more methods if needed
  }
  return paymentMethods[methodCode] || `Unknown (${methodCode})`
}
