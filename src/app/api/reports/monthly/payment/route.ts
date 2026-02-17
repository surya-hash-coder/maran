// // app/api/reports/monthly/route.ts
// import { NextRequest, NextResponse } from 'next/server'
// import { prisma } from '@/libs/prisma'
// import { withLogger } from '@/libs/withlogger'

// const IST_OFFSET_MS = 330 * 60 * 1000

// function toUTCRange(yearNum: number, monthNum: number) {
//   const localStart = new Date(`${yearNum}-${String(monthNum).padStart(2, '0')}-01T00:00:00.000`)
//   const localEnd = new Date(localStart)
//   localEnd.setMonth(localEnd.getMonth() + 1)

//   return {
//     startDate: new Date(localStart.getTime() - IST_OFFSET_MS),
//     endDate: new Date(localEnd.getTime() - IST_OFFSET_MS)
//   }
// }

// const ACTIVE_BOOKING = {
//   status: true,
//   bookingstatus: { not: 3 }
// } as const

// function payBucket(method: number | null | undefined): 'cash' | 'online' {
//   return method === 1 || method === 2 ? 'online' : 'cash'
// }

// function payLabel(method: number | null | undefined): string {
//   if (method === 1) return 'Card'
//   if (method === 2) return 'UPI'
//   return 'Cash'
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // Route
// // ─────────────────────────────────────────────────────────────────────────────
// export const GET = withLogger(async (request: NextRequest) => {
//   try {
//     const searchParams = request.nextUrl.searchParams
//     const month = searchParams.get('month')
//     const year = searchParams.get('year')

//     if (!month || !year) {
//       return NextResponse.json({ error: 'Month and year are required' }, { status: 400 })
//     }

//     const monthNum = parseInt(month)
//     const yearNum = parseInt(year)

//     if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
//       return NextResponse.json({ error: 'Invalid month' }, { status: 400 })
//     }
//     if (isNaN(yearNum) || yearNum < 2000 || yearNum > 2100) {
//       return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
//     }

//     const { startDate, endDate } = toUTCRange(yearNum, monthNum)
//     console.log('startDate (UTC):', startDate, endDate)

//     const checkInsThisMonth = await prisma.bookingRoom.findMany({
//       where: {
//         status: true,
//         checkIn: { gte: startDate, lt: endDate },
//         booking: ACTIVE_BOOKING
//       },
//       select: {
//         bookingId: true,
//         checkIn: true,
//         booking: {
//           select: {
//             bookingref: true,
//             customer: { select: { name: true } }
//           }
//         }
//       }
//     })

//     const checkinBookingIds = [...new Set(checkInsThisMonth.map(r => r.bookingId))]

//     // bookingId → first-seen meta
//     const checkinMeta = new Map<number, { ref: string; customerName: string; checkIn: Date }>()
//     for (const r of checkInsThisMonth) {
//       if (!checkinMeta.has(r.bookingId)) {
//         checkinMeta.set(r.bookingId, {
//           ref: r.booking.bookingref,
//           customerName: r.booking.customer?.name ?? 'Unknown',
//           checkIn: r.checkIn
//         })
//       }
//     }

//     const checkinPayments =
//       checkinBookingIds.length > 0
//         ? await prisma.payment.findMany({
//             where: {
//               status: true,
//               bookingId: { in: checkinBookingIds }
//               // payment itself doesn't carry bookingstatus, but the booking already
//               // filtered above so we only have active booking IDs in the list
//             },
//             select: {
//               id: true,
//               amount: true,
//               method: true,
//               createdAt: true,
//               bookingId: true,
//               note: true,
//               transactionid: true
//             },
//             orderBy: { createdAt: 'asc' }
//           })
//         : []

//     const currentMonth = { cash: 0, online: 0 }
//     const advancePaid = { cash: 0, online: 0 }
//     const currentMonthBookingIds = new Set<number>()
//     const advancePaidBookingIds = new Set<number>()
//     const currentMonthList: object[] = []
//     const advancePaidList: object[] = []

//     for (const p of checkinPayments) {
//       const amt = Number(p.amount)
//       const bucket = payBucket(p.method)
//       const meta = checkinMeta.get(p.bookingId)

//       const row = {
//         paymentId: p.id,
//         bookingId: p.bookingId,
//         bookingRef: meta?.ref ?? 'N/A',
//         customerName: meta?.customerName ?? 'Unknown',
//         checkIn: meta?.checkIn ?? null,
//         paymentDate: p.createdAt,
//         method: payLabel(p.method),
//         amount: amt,
//         note: p.note ?? null,
//         transactionId: p.transactionid ?? null
//       }

//       if (new Date(p.createdAt) < startDate) {
//         // Paid BEFORE this month → advance paid previously for a this-month stay
//         advancePaid[bucket] += amt
//         advancePaidBookingIds.add(p.bookingId)
//         advancePaidList.push(row)
//       } else {
//         // Paid IN or after this month
//         currentMonth[bucket] += amt
//         currentMonthBookingIds.add(p.bookingId)
//         currentMonthList.push(row)
//       }
//     }

//     // ─────────────────────────────────────────────────────────────────────────
//     // BLOCK 3 — payments made IN this month for future-month check-ins
//     //           (non-cancelled bookings only)
//     // ─────────────────────────────────────────────────────────────────────────

//     const paymentsInMonth = await prisma.payment.findMany({
//       where: {
//         status: true,
//         createdAt: { gte: startDate, lt: endDate },
//         booking: ACTIVE_BOOKING
//       },
//       select: {
//         id: true,
//         amount: true,
//         method: true,
//         createdAt: true,
//         bookingId: true,
//         note: true,
//         transactionid: true,
//         booking: {
//           select: {
//             bookingref: true,
//             customer: { select: { name: true } }
//           }
//         }
//       },
//       orderBy: { createdAt: 'asc' }
//     })

//     const futurePaymentBookingIds = [...new Set(paymentsInMonth.map(p => p.bookingId))]

//     const futureCheckIns =
//       futurePaymentBookingIds.length > 0
//         ? await prisma.bookingRoom.findMany({
//             where: {
//               status: true,
//               bookingId: { in: futurePaymentBookingIds }
//             },
//             select: { bookingId: true, checkIn: true }
//           })
//         : []

//     // bookingId → earliest checkIn
//     const earliestCheckIn = new Map<number, Date>()
//     for (const r of futureCheckIns) {
//       const existing = earliestCheckIn.get(r.bookingId)
//       const d = new Date(r.checkIn)
//       if (!existing || d < existing) earliestCheckIn.set(r.bookingId, d)
//     }

//     const futureAdvance = { cash: 0, online: 0 }
//     const futureAdvanceBookingIds = new Set<number>()
//     const futureAdvanceList: object[] = []

//     for (const p of paymentsInMonth) {
//       const checkIn = earliestCheckIn.get(p.bookingId)
//       if (checkIn && checkIn >= endDate) {
//         const amt = Number(p.amount)
//         const bucket = payBucket(p.method)
//         futureAdvance[bucket] += amt
//         futureAdvanceBookingIds.add(p.bookingId)
//         futureAdvanceList.push({
//           paymentId: p.id,
//           bookingId: p.bookingId,
//           bookingRef: p.booking.bookingref,
//           customerName: p.booking.customer?.name ?? 'Unknown',
//           checkIn: checkIn,
//           paymentDate: p.createdAt,
//           method: payLabel(p.method),
//           amount: amt,
//           note: p.note ?? null,
//           transactionId: p.transactionid ?? null
//         })
//       }
//     }

//     // ─────────────────────────────────────────────────────────────────────────
//     // Response
//     // ─────────────────────────────────────────────────────────────────────────
//     return NextResponse.json(
//       {
//         month: monthNum,
//         year: yearNum,

//         // Shows the exact UTC window queried — handy for verifying the IST shift
//         _utcWindow: {
//           from: startDate.toISOString(),
//           to: endDate.toISOString()
//         },

//         currentMonthPayments: {
//           bookingCount: currentMonthBookingIds.size,
//           cash: parseFloat(currentMonth.cash.toFixed(2)),
//           online: parseFloat(currentMonth.online.toFixed(2)),
//           total: parseFloat((currentMonth.cash + currentMonth.online).toFixed(2))
//           // list: currentMonthList
//         },

//         advancePaidPreviously: {
//           bookingCount: advancePaidBookingIds.size,
//           cash: parseFloat(advancePaid.cash.toFixed(2)),
//           online: parseFloat(advancePaid.online.toFixed(2)),
//           total: parseFloat((advancePaid.cash + advancePaid.online).toFixed(2))
//           // list: advancePaidList
//         },

//         futureAdvanceCollected: {
//           bookingCount: futureAdvanceBookingIds.size,
//           cash: parseFloat(futureAdvance.cash.toFixed(2)),
//           online: parseFloat(futureAdvance.online.toFixed(2)),
//           total: parseFloat((futureAdvance.cash + futureAdvance.online).toFixed(2))
//           // list: futureAdvanceList
//         }
//       },
//       { headers: { 'Cache-Control': 'no-store, max-age=0' } }
//     )
//   } catch (error) {
//     console.error('Error fetching monthly report:', error)
//     if (error instanceof Error) {
//       console.error('Error details:', { message: error.message, stack: error.stack })
//     }
//     throw error
//   }
// })

// app/api/reports/monthly/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'

const TIMEZONE = 'Asia/Kolkata' // IST

function toUTCRange(yearNum: number, monthNum: number) {
  // Create date strings in IST
  const monthStr = String(monthNum).padStart(2, '0')
  const lastDay = new Date(yearNum, monthNum, 0).getDate()

  const startDateStr = `${yearNum}-${monthStr}-01T00:00:00.000`
  const endDateStr = `${yearNum}-${monthStr}-${lastDay}T23:59:59.999`

  // Convert to UTC using fromZonedTime
  const utcStart = fromZonedTime(startDateStr, TIMEZONE)
  const utcEnd = fromZonedTime(endDateStr, TIMEZONE)

  console.log({
    timezone: TIMEZONE,
    istStart: startDateStr,
    istEnd: endDateStr,
    utcStart: utcStart.toISOString(),
    utcEnd: utcEnd.toISOString(),
    istStartConverted: toZonedTime(utcStart, TIMEZONE).toISOString(),
    istEndConverted: toZonedTime(utcEnd, TIMEZONE).toISOString()
  })

  return {
    startDate: utcStart,
    endDate: utcEnd
  }
}

const ACTIVE_BOOKING = {
  status: true,
  bookingstatus: { not: 3 }
} as const

function payBucket(method: number | null | undefined): 'cash' | 'online' {
  return method === 1 || method === 2 ? 'online' : 'cash'
}

function payLabel(method: number | null | undefined): string {
  if (method === 1) return 'Card'
  if (method === 2) return 'UPI'
  return 'Cash'
}


export const GET = withLogger(async (request: NextRequest) => {
  try {
    const searchParams = request.nextUrl.searchParams
    const month = searchParams.get('month')
    const year = searchParams.get('year')
    const includeDetails = searchParams.get('details') === 'true'

    if (!month || !year) {
      return NextResponse.json({ error: 'Month and year are required' }, { status: 400 })
    }

    const monthNum = parseInt(month)
    const yearNum = parseInt(year)

    if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
      return NextResponse.json({ error: 'Invalid month' }, { status: 400 })
    }
    if (isNaN(yearNum) || yearNum < 2000 || yearNum > 2100) {
      return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
    }

    const { startDate, endDate } = toUTCRange(yearNum, monthNum)

    // For debugging: show both UTC and IST
    console.log({
      month: monthNum,
      year: yearNum,
      utc: { start: startDate.toISOString(), end: endDate.toISOString() },
      ist: {
        start: toZonedTime(startDate, TIMEZONE).toISOString(),
        end: toZonedTime(endDate, TIMEZONE).toISOString()
      }
    })

    // Get all bookings that checked in during this month
    const checkInsThisMonth = await prisma.bookingRoom.findMany({
      where: {
        status: true,
        checkIn: { gte: startDate, lt: endDate },
        booking: ACTIVE_BOOKING
      },
      select: {
        bookingId: true,
        checkIn: true,
        booking: {
          select: {
            bookingref: true,
            customer: { select: { name: true } }
          }
        }
      }
    })

    const checkinBookingIds = [...new Set(checkInsThisMonth.map(r => r.bookingId))]

    // bookingId → first-seen meta
    const checkinMeta = new Map<number, { ref: string; customerName: string; checkIn: Date }>()
    for (const r of checkInsThisMonth) {
      if (!checkinMeta.has(r.bookingId)) {
        checkinMeta.set(r.bookingId, {
          ref: r.booking.bookingref,
          customerName: r.booking.customer?.name ?? 'Unknown',
          checkIn: r.checkIn
        })
      }
    }

    // Get all payments for these bookings
    const checkinPayments =
      checkinBookingIds.length > 0
        ? await prisma.payment.findMany({
            where: {
              status: true,
              bookingId: { in: checkinBookingIds }
            },
            select: {
              id: true,
              amount: true,
              method: true,
              createdAt: true,
              bookingId: true,
              note: true,
              transactionid: true
            },
            orderBy: { createdAt: 'asc' }
          })
        : []

    const currentMonth = { cash: 0, online: 0 }
    const advancePaid = { cash: 0, online: 0 }
    const currentMonthBookingIds = new Set<number>()
    const advancePaidBookingIds = new Set<number>()
    const currentMonthList: object[] = []
    const advancePaidList: object[] = []

    for (const p of checkinPayments) {
      const amt = Number(p.amount)
      const bucket = payBucket(p.method)
      const meta = checkinMeta.get(p.bookingId)

      const row = {
        paymentId: p.id,
        bookingId: p.bookingId,
        bookingRef: meta?.ref ?? 'N/A',
        customerName: meta?.customerName ?? 'Unknown',
        checkIn: meta?.checkIn ?? null,
        paymentDate: p.createdAt,
        paymentDateIST: toZonedTime(p.createdAt, TIMEZONE).toISOString(),
        method: payLabel(p.method),
        amount: amt,
        note: p.note ?? null,
        transactionId: p.transactionid ?? null
      }

      if (new Date(p.createdAt) < startDate) {
        // Paid BEFORE this month → advance paid previously for a this-month stay
        advancePaid[bucket] += amt
        advancePaidBookingIds.add(p.bookingId)
        advancePaidList.push(row)
      } else {
        // Paid IN or after this month
        currentMonth[bucket] += amt
        currentMonthBookingIds.add(p.bookingId)
        currentMonthList.push(row)
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // BLOCK 3 — payments made IN this month for future-month check-ins
    // ─────────────────────────────────────────────────────────────────────────

    const paymentsInMonth = await prisma.payment.findMany({
      where: {
        status: true,
        createdAt: { gte: startDate, lt: endDate },
        booking: ACTIVE_BOOKING
      },
      select: {
        id: true,
        amount: true,
        method: true,
        createdAt: true,
        bookingId: true,
        note: true,
        transactionid: true,
        booking: {
          select: {
            bookingref: true,
            customer: { select: { name: true } }
          }
        }
      },
      orderBy: { createdAt: 'asc' }
    })

    const futurePaymentBookingIds = [...new Set(paymentsInMonth.map(p => p.bookingId))]

    const futureCheckIns =
      futurePaymentBookingIds.length > 0
        ? await prisma.bookingRoom.findMany({
            where: {
              status: true,
              bookingId: { in: futurePaymentBookingIds }
            },
            select: { bookingId: true, checkIn: true }
          })
        : []

    // bookingId → earliest checkIn
    const earliestCheckIn = new Map<number, Date>()
    for (const r of futureCheckIns) {
      const existing = earliestCheckIn.get(r.bookingId)
      const d = new Date(r.checkIn)
      if (!existing || d < existing) earliestCheckIn.set(r.bookingId, d)
    }

    const futureAdvance = { cash: 0, online: 0 }
    const futureAdvanceBookingIds = new Set<number>()
    const futureAdvanceList: object[] = []

    for (const p of paymentsInMonth) {
      const checkIn = earliestCheckIn.get(p.bookingId)
      if (checkIn && checkIn >= endDate) {
        const amt = Number(p.amount)
        const bucket = payBucket(p.method)
        futureAdvance[bucket] += amt
        futureAdvanceBookingIds.add(p.bookingId)
        futureAdvanceList.push({
          paymentId: p.id,
          bookingId: p.bookingId,
          bookingRef: p.booking.bookingref,
          customerName: p.booking.customer?.name ?? 'Unknown',
          checkIn: checkIn,
          paymentDate: p.createdAt,
          paymentDateIST: toZonedTime(p.createdAt, TIMEZONE).toISOString(),
          method: payLabel(p.method),
          amount: amt,
          note: p.note ?? null,
          transactionId: p.transactionid ?? null
        })
      }
    }

    // Build response
    const response: any = {
      month: monthNum,
      year: yearNum,
      timezone: TIMEZONE,

      // Show the exact UTC window queried
      _utcWindow: {
        from: startDate.toISOString(),
        to: endDate.toISOString()
      },

      // Show IST equivalent for verification
      _istWindow: {
        from: toZonedTime(startDate, TIMEZONE).toISOString(),
        to: toZonedTime(endDate, TIMEZONE).toISOString()
      },

      summary: {
        totalBookingsInMonth: checkinBookingIds.length,

        currentMonthPayments: {
          bookingCount: currentMonthBookingIds.size,
          cash: parseFloat(currentMonth.cash.toFixed(2)),
          online: parseFloat(currentMonth.online.toFixed(2)),
          total: parseFloat((currentMonth.cash + currentMonth.online).toFixed(2))
        },

        advancePaidPreviously: {
          bookingCount: advancePaidBookingIds.size,
          cash: parseFloat(advancePaid.cash.toFixed(2)),
          online: parseFloat(advancePaid.online.toFixed(2)),
          total: parseFloat((advancePaid.cash + advancePaid.online).toFixed(2))
        },

        futureAdvanceCollected: {
          bookingCount: futureAdvanceBookingIds.size,
          cash: parseFloat(futureAdvance.cash.toFixed(2)),
          online: parseFloat(futureAdvance.online.toFixed(2)),
          total: parseFloat((futureAdvance.cash + futureAdvance.online).toFixed(2))
        }
      }
    }

    // Add detailed lists if requested
    if (includeDetails) {
      response.details = {
        payments: {
          currentMonth: currentMonthList,
          advancePaid: advancePaidList,
          futureAdvance: futureAdvanceList
        },
        statistics: {
          currentMonth: {
            uniqueBookings: currentMonthBookingIds.size,
            totalPayments: currentMonthList.length,
            totalAmount: currentMonth.cash + currentMonth.online
          },
          advancePaid: {
            uniqueBookings: advancePaidBookingIds.size,
            totalPayments: advancePaidList.length,
            totalAmount: advancePaid.cash + advancePaid.online
          },
          futureAdvance: {
            uniqueBookings: futureAdvanceBookingIds.size,
            totalPayments: futureAdvanceList.length,
            totalAmount: futureAdvance.cash + futureAdvance.online
          }
        }
      }
    }

    return NextResponse.json(response, {
      headers: { 'Cache-Control': 'no-store, max-age=0' }
    })
  } catch (error) {
    console.error('Error fetching monthly report:', error)
    if (error instanceof Error) {
      console.error('Error details:', { message: error.message, stack: error.stack })
    }
    throw error
  }
})
