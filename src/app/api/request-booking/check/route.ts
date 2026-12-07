// // api/request-booking/check/route.ts
// import { prisma } from '@/libs/prisma'
// import { withLogger } from '@/libs/withlogger'
// import { NextRequest, NextResponse } from 'next/server'
// import { differenceInCalendarDays } from 'date-fns'
// import { toZonedTime } from 'date-fns-tz'

// export const GET = withLogger(async (request: NextRequest) => {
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
//       AND: [
//         {
//           OR: [
//             { bookingstatus: 2 }, // advance
//             {
//               AND: [
//                 { bookingstatus: 1 }, // checked-in
//                 { is_full_checkin: false } // but not fully checked-in
//               ]
//             }
//           ]
//         },
//         {
//           date: {
//             gte: startOfDay,
//             lte: endOfDay
//           }
//         },
//         {
//           status: true
//         }
//       ]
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
//         isonline: true,
//         is_mmt: true,
//         customer: {
//           select: {
//             phoneNumber: true,
//             name: true,
//             id: true
//           }
//         },
//         bookedRooms: {
//           select: {
//             isCheckIn: true,
//             room: {
//               select: {
//                 roomNumber: true
//               }
//             },
//             checkIn: true,
//             checkOut: true
//           }
//         },
//         payments: {
//           select: {
//             id: true,
//             amount: true,
//             method: true,
//             date: true,
//             transactionid: true,
//             note: true,
//             isadvance: true,
//             billId: true,
//             bankAccountId: true
//           }
//         }
//       }
//     })

//     const totalRooms = bookings.reduce((sum, booking) => sum + booking.rooms, 0)

//     // Calculate total payments for each booking
//     const bookingsWithPayments = bookings.map(booking => {
//       const totalPaid = booking.payments.reduce((sum, payment) => {
//         return sum + parseFloat(payment.amount.toString())
//       }, 0)

//       const firstRoom = booking?.bookedRooms[0]
//       const stay =
//         firstRoom?.checkIn && firstRoom?.checkOut
//           ? differenceInCalendarDays(
//               toZonedTime(firstRoom.checkOut, 'Asia/Kolkata'),
//               toZonedTime(firstRoom.checkIn, 'Asia/Kolkata')
//             )
//           : 0

//       return {
//         id: booking.id,
//         reference: booking.bookingref,
//         stay,
//         date: booking.date,
//         customerId: booking.customer?.id,
//         customerName: booking.customer?.name,
//         phoneNumber: booking.customer?.phoneNumber,
//         isonline: booking.isonline,
//         ismmt: booking.is_mmt,
//         rooms: booking.bookedRooms.map(room => ({
//           roomNumber: room.room.roomNumber,
//           isCheckIn: room.isCheckIn ?? false,
//           checkIn: room.checkIn,
//           checkOut: room.checkOut
//         })),
//         payments: booking.payments.map(payment => ({
//           id: payment.id,
//           amount: parseFloat(payment.amount.toString()),
//           method: payment.method,
//           methodName: getPaymentMethodName(payment.method),
//           date: payment.date,
//           transactionId: payment.transactionid,
//           note: payment.note,
//           isAdvance: payment.isadvance,
//           billId: payment.billId,
//           bankAccountId: payment.bankAccountId
//         })),
//         totalPaid: totalPaid,
//         hasPayments: booking.payments.length > 0
//       }
//     })

//     console.log('data', bookingsWithPayments, totalRooms)
//     return NextResponse.json({
//       date: date.toISOString().split('T')[0],
//       totalRooms,
//       bookings: bookingsWithPayments
//     })
//   } catch (error) {
//     console.error('Booking Check Error:', error)
//     throw error
//   }
// })

// // Helper function to convert payment method code to readable name
// function getPaymentMethodName(methodCode: number): string {
//   const paymentMethods: Record<number, string> = {
//     0: 'Cash',
//     1: 'Card',
//     2: 'Online'
//     // Add more methods if needed
//   }
//   return paymentMethods[methodCode] || `Unknown (${methodCode})`
// }

import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'
import { differenceInCalendarDays } from 'date-fns'
import { formatInTimeZone, fromZonedTime, toZonedTime } from 'date-fns-tz'

export const dynamic = 'force-dynamic' // never cache availability

const IST = 'Asia/Kolkata'

// Must match the look-ahead used by your availability/blocking logic (futureLimit)
const LOOKAHEAD_MS = 6 * 60 * 60 * 1000

// True when the string carries an explicit timezone (Z or +05:30)
const HAS_OFFSET = /T.*(Z|[+-]\d{2}:?\d{2})$/i

/** Explicit offset/Z -> exact instant. No offset -> interpreted as IST wall time. */
function parseRequestedInstant(raw: string): Date | null {
  const value = raw.trim()
  const parsed = HAS_OFFSET.test(value) ? new Date(value) : fromZonedTime(value, IST)
  return isNaN(parsed.getTime()) ? null : parsed
}

/** UTC instant of 00:00 IST on the IST calendar day containing `d` */
function startOfIstDay(d: Date): Date {
  const istDay = formatInTimeZone(d, IST, 'yyyy-MM-dd')
  return fromZonedTime(`${istDay}T00:00:00`, IST)
}

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const searchParams = request.nextUrl.searchParams
    const dateParam = searchParams.get('date')
    const excludeId = searchParams.get('exclude')

    if (!dateParam) {
      return NextResponse.json({ message: 'Date parameter is required' }, { status: 400 })
    }

    const requestedAt = parseRequestedInstant(dateParam)
    if (!requestedAt) {
      return NextResponse.json({ message: 'Invalid date format' }, { status: 400 })
    }

    // Window (all UTC instants):
    //   from: start of the requested IST day  -> keeps earlier-today bookings that haven't arrived yet
    //   to:   requested time + 24h            -> catches bookings after midnight (e.g. 12:20 AM next day)
    const windowStart = startOfIstDay(requestedAt)
    const windowEnd = new Date(requestedAt.getTime() + LOOKAHEAD_MS)

    const excludeNumber = excludeId !== null && excludeId !== '' ? Number(excludeId) : NaN

    const bookings = await prisma.booking.findMany({
      where: {
        AND: [
          {
            OR: [
              { bookingstatus: 2 }, // advance
              {
                AND: [
                  { bookingstatus: 1 }, // checked-in
                  { is_full_checkin: false } // but not fully checked-in
                ]
              }
            ]
          },
          { date: { gte: windowStart, lte: windowEnd } },
          { status: true }
        ],
        ...(Number.isFinite(excludeNumber) ? { id: { not: excludeNumber } } : {})
      },
      orderBy: { date: 'asc' },
      select: {
        id: true,
        bookingref: true,
        date: true,
        rooms: true,
        isonline: true,
        is_mmt: true,
        customer: {
          select: {
            phoneNumber: true,
            name: true,
            id: true
          }
        },
        bookedRooms: {
          select: {
            isCheckIn: true,
            room: {
              select: {
                roomNumber: true
              }
            },
            checkIn: true,
            checkOut: true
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

    const bookingsWithPayments = bookings.map(booking => {
      const totalPaid = booking.payments.reduce((sum, payment) => {
        return sum + parseFloat(payment.amount.toString())
      }, 0)

      const firstRoom = booking.bookedRooms[0]
      const stay =
        firstRoom?.checkIn && firstRoom?.checkOut
          ? differenceInCalendarDays(toZonedTime(firstRoom.checkOut, IST), toZonedTime(firstRoom.checkIn, IST))
          : 0

      return {
        id: booking.id,
        reference: booking.bookingref,
        stay,
        date: booking.date,
        customerId: booking.customer?.id,
        customerName: booking.customer?.name,
        phoneNumber: booking.customer?.phoneNumber,
        isonline: booking.isonline,
        ismmt: booking.is_mmt,
        rooms: booking.bookedRooms.map(room => ({
          roomNumber: room.room.roomNumber,
          isCheckIn: room.isCheckIn ?? false,
          checkIn: room.checkIn,
          checkOut: room.checkOut
        })),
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
        totalPaid,
        hasPayments: booking.payments.length > 0
      }
    })

    return NextResponse.json({
      date: formatInTimeZone(requestedAt, IST, 'yyyy-MM-dd'), // IST calendar date of the request
      totalRooms,
      bookings: bookingsWithPayments
    })
  } catch (error) {
    console.error('Booking Check Error:', error)
    throw error
  }
})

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
