// // app/api/reports/monthly/route.ts
// import { NextRequest, NextResponse } from 'next/server'
// import { prisma } from '@/libs/prisma'
// import { withLogger } from '@/libs/withlogger'

// export const GET = withLogger(async (request: NextRequest) => {
//   try {
//     const searchParams = request.nextUrl.searchParams
//     const month = searchParams.get('month')
//     const year = searchParams.get('year')
//     const taxFilter = searchParams.get('taxFilter') || 'both' // 'tax', 'non-tax', 'both'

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

//     const startDate = new Date(`${year}-${month}-01T00:00:00.000Z`)
//     const endDate = new Date(startDate)
//     endDate.setMonth(endDate.getMonth() + 1)

//     // Build tax filter condition
//     let taxCondition = {}
//     if (taxFilter === 'tax') {
//       taxCondition = { istax: true }
//     } else if (taxFilter === 'non-tax') {
//       taxCondition = { istax: false }
//     }
//     // For 'both', no tax condition needed

//     // Fetch all bills within the month with tax filter
//     const bills = await prisma.bill.findMany({
//       where: {
//         status: true,
//         ...taxCondition,
//         createdAt: {
//           gte: startDate,
//           lt: endDate
//         },
//         booking: {
//           bookingstatus: {
//             not: 3
//           },
//           status: true
//         }
//       },
//       include: {
//         booking: {
//           include: {
//             customer: true,
//             payments: {
//               where: {
//                 status: true
//               },
//               orderBy: {
//                 createdAt: 'asc'
//               }
//             }
//           }
//         }
//       },
//       orderBy: {
//         createdAt: 'asc'
//       }
//     })

//     const bookingIds = bills.map(bill => bill.bookingId)

//     const bookingRooms = await prisma.bookingRoom.findMany({
//       where: {
//         bookingId: {
//           in: bookingIds
//         },
//         status: true
//       },
//       select: {
//         bookingId: true,
//         extraBeds: true,
//         extraBedPrice: true,
//         stayed: true
//       }
//     })

//     const bookingRoomMap = new Map()
//     bookingRooms.forEach(room => {
//       if (!bookingRoomMap.has(room.bookingId)) {
//         bookingRoomMap.set(room.bookingId, [])
//       }
//       bookingRoomMap.get(room.bookingId).push(room)
//     })

//     // Initialize payment statistics
//     const paymentStats = {
//       totalPayment: 0,
//       totalCash: 0,
//       totalOnline: 0, // Includes both card and online/UPI
//       totalCard: 0,
//       totalUpi: 0,
//       count: {
//         cash: 0,
//         card: 0,
//         upi: 0
//       }
//     }

//     // Transform data according to requirements
//     const reportData = bills.map((bill, index) => {
//       const customer = bill.booking.customer
//       const payments = bill.booking.payments
//       const rooms = bookingRoomMap.get(bill.bookingId) || []

//       // Calculate extra bed charges
//       let totalExtraBedCharges = 0
//       rooms.forEach((room: any) => {
//         if (room.extraBeds > 0 && room.extraBedPrice && room.stayed) {
//           totalExtraBedCharges += room.extraBeds * Number(room.extraBedPrice) * room.stayed
//         }
//       })

//       const customerType = customer.gst_no && customer.gst_no.trim() !== '' ? 'company' : 'normal'
//       let gstType = 'state'
//       if (customer.gst_no && customer.gst_no.trim() !== '') {
//         if (!customer.gst_no.startsWith('33')) {
//           gstType = 'central'
//         }
//       }

//       // Calculate payment totals for this bill
//       let billCashTotal = 0
//       let billCardTotal = 0
//       let billUpiTotal = 0

//       payments.forEach(payment => {
//         const amount = Number(payment.amount)
//         if (payment.method === 0) {
//           // Cash
//           billCashTotal += amount
//           paymentStats.totalCash += amount
//           paymentStats.count.cash++
//         } else if (payment.method === 1) {
//           // Card
//           billCardTotal += amount
//           paymentStats.totalCard += amount
//           paymentStats.totalOnline += amount
//           paymentStats.count.card++
//         } else if (payment.method === 2) {
//           // Online/UPI
//           billUpiTotal += amount
//           paymentStats.totalUpi += amount
//           paymentStats.totalOnline += amount
//           paymentStats.count.upi++
//         }
//       })

//       const billTotalPayment = billCashTotal + billCardTotal + billUpiTotal
//       paymentStats.totalPayment += billTotalPayment

//       // Determine primary payment type for this bill
//       let payType = 'cash'
//       if (billCardTotal > billCashTotal && billCardTotal > billUpiTotal) {
//         payType = 'card'
//       } else if (billUpiTotal > billCashTotal && billUpiTotal > billCardTotal) {
//         payType = 'upi'
//       }

//       // Calculate values INCLUDING extra bed charges
//       const baseServiceAmount = Number(bill.totalAmount) - Number(bill.taxAmount || 0)
//       const serviceAmount = baseServiceAmount + totalExtraBedCharges
//       const taxAmount = Number(bill.taxAmount || 0)
//       const totalAmount = Number(bill.totalAmount || 0) + totalExtraBedCharges

//       return {
//         id: index + 1,
//         invoiceDate: bill.createdAt.toISOString(),
//         invoiceId: bill.invoiceId || 'N/A',
//         customerType,
//         gstType,
//         originalTaxableValue: serviceAmount,
//         originalTax: taxAmount,
//         ogInvoiceValue: totalAmount,
//         payType,
//         paymentBreakdown: {
//           cash: billCashTotal,
//           card: billCardTotal,
//           upi: billUpiTotal,
//           total: billTotalPayment
//         },
//         isTaxable: bill.istax,
//         _debug: {
//           billServiceAmount: baseServiceAmount,
//           extraBedCharges: totalExtraBedCharges,
//           totalRooms: rooms.length
//         }
//       }
//     })

//     // Add payment statistics to the response
//     const response = {
//       data: reportData,
//       stats: {
//         payment: paymentStats,
//         summary: {
//           totalBills: reportData.length,
//           taxableBills: reportData.filter(b => b.isTaxable).length,
//           nonTaxableBills: reportData.filter(b => !b.isTaxable).length,
//           totalInvoiceValue: reportData.reduce((sum, bill) => sum + bill.ogInvoiceValue, 0),
//           totalTaxableValue: reportData.reduce((sum, bill) => sum + bill.originalTaxableValue, 0),
//           totalTax: reportData.reduce((sum, bill) => sum + bill.originalTax, 0)
//         }
//       },
//       filters: {
//         month,
//         year,
//         taxFilter
//       }
//     }

//     return NextResponse.json(response, {
//       headers: {
//         'Cache-Control': 'no-store, max-age=0'
//       }
//     })
//   } catch (error) {
//     console.error('Error fetching monthly report:', error)

//     if (error instanceof Error) {
//       console.error('Error details:', {
//         message: error.message,
//         stack: error.stack
//       })
//     }

//     throw error
//   }
// })

// app/api/reports/monthly/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

// IST is UTC+5:30 — 5 hours and 30 minutes ahead
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000 // 19800000 ms

/**
 * Convert a local IST calendar date/time to a UTC Date.
 * e.g. "2024-01-01 00:00:00 IST" → 2023-12-31T18:30:00.000Z
 *      "2024-01-31 23:59:59 IST" → 2024-01-31T18:29:59.999Z
 */
function istToUtc(
  year: number,
  month: number, // 1-based
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  ms = 0
): Date {
  // Build the unix timestamp as if this were UTC, then subtract the IST offset
  const pseudoUtcMs = Date.UTC(year, month - 1, day, hour, minute, second, ms)
  return new Date(pseudoUtcMs - IST_OFFSET_MS)
}

/**
 * Returns the UTC Date range that covers the entire IST calendar month.
 *
 * For January 2024 (IST):
 *   startUTC = 2023-12-31T18:30:00.000Z  (= Jan  1 00:00:00.000 IST)
 *   endUTC   = 2024-01-31T18:29:59.999Z  (= Jan 31 23:59:59.999 IST)
 */
function getMonthUtcRange(year: number, month: number): { startDate: Date; endDate: Date } {
  const lastDay = new Date(year, month, 0).getDate() // last calendar day of the month

  const startDate = istToUtc(year, month, 1, 0, 0, 0, 0) // Jan  1 00:00:00.000 IST
  const endDate = istToUtc(year, month, lastDay, 23, 59, 59, 999) // Jan 31 23:59:59.999 IST

  return { startDate, endDate }
}

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const searchParams = request.nextUrl.searchParams
    const month = searchParams.get('month')
    const year = searchParams.get('year')
    const taxFilter = searchParams.get('taxFilter') || 'both' // 'tax' | 'non-tax' | 'both'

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

    // ── Correct IST-aware UTC window ─────────────────────────────────────────
    const { startDate, endDate } = getMonthUtcRange(yearNum, monthNum)
    // startDate → first moment of the month in IST expressed as UTC
    // endDate   → last  moment of the month in IST expressed as UTC
    // Prisma query uses lte (<=) for endDate so the 23:59:59.999 boundary is inclusive

    // Build tax filter condition
    const taxCondition: Record<string, unknown> =
      taxFilter === 'tax' ? { istax: true } : taxFilter === 'non-tax' ? { istax: false } : {}

    // Fetch all bills whose createdAt falls within the IST calendar month
    const bills = await prisma.bill.findMany({
      where: {
        status: true,
        ...taxCondition,
        createdAt: {
          gte: startDate, // >= Jan  1 00:00:00.000 IST (in UTC)
          lte: endDate // <= Jan 31 23:59:59.999 IST (in UTC)
        },
        booking: {
          bookingstatus: { not: 3 },
          status: true
        }
      },
      include: {
        booking: {
          include: {
            customer: true,
            payments: {
              where: { status: true },
              orderBy: { createdAt: 'asc' }
            }
          }
        }
      },
      orderBy: { createdAt: 'asc' }
    })

    const bookingIds = bills.map(bill => bill.bookingId)

    const bookingRooms = await prisma.bookingRoom.findMany({
      where: {
        bookingId: { in: bookingIds },
        status: true
      },
      select: {
        bookingId: true,
        extraBeds: true,
        extraBedPrice: true,
        stayed: true
      }
    })

    const bookingRoomMap = new Map<number, typeof bookingRooms>()
    bookingRooms.forEach(room => {
      if (!bookingRoomMap.has(room.bookingId)) {
        bookingRoomMap.set(room.bookingId, [])
      }
      bookingRoomMap.get(room.bookingId)!.push(room)
    })

    // ── Payment statistics (accumulated across all bills) ────────────────────
    const paymentStats = {
      totalPayment: 0,
      totalCash: 0,
      totalOnline: 0, // card + UPI combined
      totalCard: 0,
      totalUpi: 0,
      count: { cash: 0, card: 0, upi: 0 }
    }

    // ── Transform bills → report rows ────────────────────────────────────────
    const reportData = bills.map((bill, index) => {
      const customer = bill.booking.customer
      const payments = bill.booking.payments
      const rooms = bookingRoomMap.get(bill.bookingId) ?? []

      // Extra bed charges
      let totalExtraBedCharges = 0
      rooms.forEach(room => {
        if (room.extraBeds > 0 && room.extraBedPrice && room.stayed) {
          totalExtraBedCharges += room.extraBeds * Number(room.extraBedPrice) * room.stayed
        }
      })

      // Customer / GST classification
      const hasGst = !!(customer.gst_no && customer.gst_no.trim() !== '')
      const customerType = hasGst ? 'company' : 'normal'
      const gstType = hasGst && !customer.gst_no!.startsWith('33') ? 'central' : 'state'

      // Per-bill payment totals
      let billCashTotal = 0
      let billCardTotal = 0
      let billUpiTotal = 0

      payments.forEach(payment => {
        const amount = Number(payment.amount)
        if (payment.method === 0) {
          billCashTotal += amount
          paymentStats.totalCash += amount
          paymentStats.count.cash += 1
        } else if (payment.method === 1) {
          billCardTotal += amount
          paymentStats.totalCard += amount
          paymentStats.totalOnline += amount
          paymentStats.count.card += 1
        } else if (payment.method === 2) {
          billUpiTotal += amount
          paymentStats.totalUpi += amount
          paymentStats.totalOnline += amount
          paymentStats.count.upi += 1
        }
      })

      const billTotalPayment = billCashTotal + billCardTotal + billUpiTotal
      paymentStats.totalPayment += billTotalPayment

      // Primary payment type for this bill
      let payType = 'cash'
      if (billCardTotal > billCashTotal && billCardTotal > billUpiTotal) payType = 'card'
      else if (billUpiTotal > billCashTotal && billUpiTotal > billCardTotal) payType = 'upi'

      // Amounts (bill values + extra bed charges)
      const baseServiceAmount = Number(bill.totalAmount) - Number(bill.taxAmount ?? 0)
      const serviceAmount = baseServiceAmount + totalExtraBedCharges
      const taxAmount = Number(bill.taxAmount ?? 0)
      const totalAmount = Number(bill.totalAmount ?? 0) + totalExtraBedCharges

      return {
        id: index + 1,
        invoiceDate: bill.createdAt.toISOString(),
        invoiceId: bill.invoiceId || 'N/A',
        customerType,
        gstType,
        originalTaxableValue: serviceAmount,
        originalTax: taxAmount,
        ogInvoiceValue: totalAmount,
        payType,
        paymentBreakdown: {
          cash: billCashTotal,
          card: billCardTotal,
          upi: billUpiTotal,
          total: billTotalPayment
        },
        isTaxable: bill.istax,
        _debug: {
          billServiceAmount: baseServiceAmount,
          extraBedCharges: totalExtraBedCharges,
          totalRooms: rooms.length
        }
      }
    })

    // ── Response (same structure as before) ──────────────────────────────────
    const response = {
      data: reportData,
      stats: {
        payment: paymentStats,
        summary: {
          totalBills: reportData.length,
          taxableBills: reportData.filter(b => b.isTaxable).length,
          nonTaxableBills: reportData.filter(b => !b.isTaxable).length,
          totalInvoiceValue: reportData.reduce((sum, b) => sum + b.ogInvoiceValue, 0),
          totalTaxableValue: reportData.reduce((sum, b) => sum + b.originalTaxableValue, 0),
          totalTax: reportData.reduce((sum, b) => sum + b.originalTax, 0)
        }
      },
      filters: { month, year, taxFilter }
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
