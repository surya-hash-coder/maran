// /api/reports/revenue/export/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

const IST_OFFSET_MS = 330 * 60 * 1000

function toISTMidnightUTC(dateStr: string): Date {
  const local = new Date(`${dateStr}T00:00:00.000`)
  return new Date(local.getTime() - IST_OFFSET_MS)
}

function safeLogError(context: string, error: any) {
  console.error(`✗ ${context}`)
  console.error('Error details:', {
    name: error?.name,
    message: error?.message,
    code: error?.code,
    meta: error?.meta,
    cause: error?.cause
  })
}

export const GET = withLogger(async (request: NextRequest) => {
  try {
    console.log('=== STEP 1: Parsing request parameters ===')
    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get('startDate') // expected: "YYYY-MM-DD"
    const endDate = searchParams.get('endDate') // expected: "YYYY-MM-DD"
    const format = searchParams.get('format') || 'excel'
    const dataOnly = searchParams.get('dataOnly') === 'true'

    // Filter parameters
    const customerId = searchParams.get('customerId')
    const roomId = searchParams.get('roomId')
    const bookedById = searchParams.get('bookedById')

    console.log('Export request received:', {
      startDate,
      endDate,
      format,
      dataOnly,
      customerId,
      roomId,
      bookedById
    })

    if (!startDate || !endDate) {
      console.log('=== ERROR: Missing required dates ===')
      return NextResponse.json({ error: 'Start date and end date are required' }, { status: 400 })
    }

    const utcStart = toISTMidnightUTC(startDate)

    // Advance endDate by 1 calendar day so the query is exclusive-end
    const endLocal = new Date(`${endDate}T00:00:00.000`)
    endLocal.setDate(endLocal.getDate() + 1)
    const utcEnd = new Date(endLocal.getTime() - IST_OFFSET_MS)

    console.log('UTC query window:', {
      utcStart: utcStart.toISOString(),
      utcEnd: utcEnd.toISOString()
    })

    console.log('=== STEP 2: Building where clauses ===')
    const bookingWhere: any = {
      date: {
        gte: utcStart,
        lt: utcEnd // exclusive — lt, not lte
      },
      status: true,
      bookingstatus: {
        not: 3
      }
    }

    if (customerId) {
      bookingWhere.customerId = parseInt(customerId)
      console.log('Added customer filter:', bookingWhere.customerId)
    }

    if (bookedById) {
      bookingWhere.bookedById = parseInt(bookedById)
      console.log('Added bookedBy filter:', bookingWhere.bookedById)
    }

    if (roomId) {
      bookingWhere.bookedRooms = {
        some: {
          roomId: parseInt(roomId),
          status: true
        }
      }
      console.log('Added room filter:', roomId)
    }

    console.log('Final booking where clause:', JSON.stringify(bookingWhere, null, 2))

    console.log('=== STEP 3: Fetching bookings from database ===')
    let bookings
    try {
      // ── Orphaned booking guard (keeps Nov behaviour intact) ────────────────
      const allBookings = await prisma.booking.findMany({
        where: bookingWhere,
        select: { id: true, bookingTypeId: true }
      })

      const bookingTypeIds = [...new Set(allBookings.map(b => b.bookingTypeId))]
      const existingBookingTypes = await prisma.bookingType.findMany({
        where: { id: { in: bookingTypeIds } },
        select: { id: true }
      })

      const existingIds = new Set(existingBookingTypes.map(bt => bt.id))
      const orphanedBookings = allBookings.filter(b => !existingIds.has(b.bookingTypeId))

      if (orphanedBookings.length > 0) {
        console.warn(`⚠️ Found ${orphanedBookings.length} bookings with missing bookingType:`)
        console.warn(
          'Booking IDs:',
          orphanedBookings.map(b => b.id)
        )
        console.warn('Missing bookingTypeIds:', [...new Set(orphanedBookings.map(b => b.bookingTypeId))])

        bookingWhere.id = { notIn: orphanedBookings.map(b => b.id) }
        console.log(`Excluding ${orphanedBookings.length} orphaned bookings from export`)
      }
      // ── End orphaned booking guard ─────────────────────────────────────────

      bookings = await prisma.booking.findMany({
        where: bookingWhere,
        include: {
          customer: true,
          bookingType: true,
          bookedBy: true,
          bookedRooms: {
            where: { status: true },
            include: {
              room: {
                include: { type: true }
              }
            }
          },
          payments: {
            where: { status: true }
          },
          bill: true
        },
        orderBy: { date: 'asc' }
      })
      console.log('✓ Bookings fetched successfully:', bookings.length)
    } catch (bookingError: any) {
      safeLogError('BOOKING QUERY FAILED', bookingError)
      throw new Error(`Booking query failed: ${bookingError?.message || 'Unknown error'}`)
    }

    console.log('=== STEP 4: Fetching expenses from database ===')
    let expenses
    try {
      expenses = await prisma.expense.findMany({
        where: {
          date: {
            gte: utcStart,
            lt: utcEnd
          }
        },
        include: {
          category: true,
          recorder: true
        },
        orderBy: { date: 'asc' }
      })
      console.log('✓ Expenses fetched successfully:', expenses.length)
    } catch (expenseError: any) {
      safeLogError('EXPENSE QUERY FAILED', expenseError)
      throw new Error(`Expense query failed: ${expenseError?.message || 'Unknown error'}`)
    }

    console.log('=== STEP 5: Processing booking data ===')
    let reportData
    try {
      reportData = processBookingData(bookings, expenses)
      console.log('✓ Data processed successfully')
      console.log('Summary:', {
        totalBookings: reportData.summary.totalBookings,
        totalIncome: reportData.summary.totalIncome,
        totalExpenses: reportData.summary.totalExpenses,
        netRevenue: reportData.summary.netRevenue
      })
    } catch (processError: any) {
      safeLogError('DATA PROCESSING FAILED', processError)
      throw new Error(`Data processing failed: ${processError?.message || 'Unknown error'}`)
    }

    console.log('=== STEP 6: Returning response ===')
    return NextResponse.json({
      success: true,
      data: reportData,
      period: {
        startDate,
        endDate,
        // Expose exact UTC window for debugging
        _utcWindow: {
          from: utcStart.toISOString(),
          to: utcEnd.toISOString()
        }
      },
      filters: {
        customerId: customerId ? parseInt(customerId) : null,
        roomId: roomId ? parseInt(roomId) : null,
        bookedById: bookedById ? parseInt(bookedById) : null
      },
      totalBookings: bookings.length
    })
  } catch (error: any) {
    console.error('=== FATAL ERROR IN EXPORT API ===')
    safeLogError('MAIN ERROR', error)
    throw error
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// processBookingData — unchanged business logic
// ─────────────────────────────────────────────────────────────────────────────
function processBookingData(bookings: any[], expenses: any[] = []) {
  console.log('>>> Processing bookings data...')

  try {
    const processedData = {
      summary: {
        totalBookings: bookings.length,
        totalRevenue: 0,
        totalIncome: 0,
        otherIncome: 0,
        totalExpenses: 0,
        netRevenue: 0,
        totalRooms: 0,
        averageBookingValue: 0,
        paymentMethods: {
          cash: 0,
          card: 0,
          online: 0
        }
      },
      bookings: [] as any[],
      dailySummary: {} as Record<string, any>,
      expenses: expenses
    }

    console.log('>>> Processing individual bookings...')
    processedData.bookings = bookings.map((booking, index) => {
      try {
        const totalAmount = booking.bill?.totalAmount || 0
        const totalPaid = (booking.payments || []).reduce((sum: number, payment: any) => {
          return sum + Number(payment?.amount || 0)
        }, 0)

        return {
          id: booking.id,
          bookingRef: booking.bookingref || 'N/A',
          date: booking.date,
          is_mmt: booking.is_mmt,
          is_online: booking.isonline,
          customerName: booking.customer?.name || 'N/A',
          customerPhone: booking.customer?.phone || 'N/A',
          customerId: booking.customerId || null,
          bookedById: booking.bookedById || null,
          bookedByName: booking.bookedBy?.name || 'N/A',
          bookingType: booking.bookingType?.name || 'N/A',
          roomsCount: booking.rooms || 0,
          rooms: (booking.bookedRooms || []).map((br: any) => ({
            roomId: br.room?.id || null,
            roomNumber: br.room?.roomNumber || 'N/A',
            roomType: br.room?.type?.name || 'N/A',
            checkIn: br.checkIn,
            checkOut: br.checkOut,
            bookedPrice: Number(br.bookedPrice || 0),
            isAc: br.isAc || false,
            adults: br.adults || 0,
            children: br.children || 0,
            extraBeds: br.extraBeds || 0
          })),
          totalAmount: Number(totalAmount),
          totalPaid: totalPaid,
          balance: Number(totalAmount) - totalPaid,
          payments: (booking.payments || []).map((payment: any) => ({
            amount: Number(payment?.amount || 0),
            method: payment?.method ?? null,
            date: payment?.date,
            isAdvance: payment?.isadvance || false,
            transactionId: payment?.transactionid || null,
            note: payment?.note || null
          })),
          status: booking.bookingstatus
        }
      } catch (mappingError: any) {
        console.error(`✗ Error processing booking ${booking.id}: ${mappingError?.message}`)
        throw new Error(`Failed to process booking ${booking.id}: ${mappingError?.message || 'Unknown error'}`)
      }
    })

    console.log('>>> Calculating payment totals...')
    processedData.bookings.forEach(booking => {
      try {
        processedData.summary.totalIncome += booking.totalPaid
        processedData.summary.totalRooms += booking.roomsCount
        ;(booking.payments || []).forEach((payment: { method: any; amount: number }) => {
          switch (payment.method) {
            case 0:
              processedData.summary.paymentMethods.cash += payment.amount
              break
            case 1:
              processedData.summary.paymentMethods.card += payment.amount
              break
            case 2:
              processedData.summary.paymentMethods.online += payment.amount
              break
          }
        })
      } catch (summaryError: any) {
        console.error(`✗ Error calculating summary for booking ${booking.id}: ${summaryError?.message}`)
      }
    })

    console.log('>>> Processing expenses...')
    expenses.forEach((expense, index) => {
      try {
        const amount = Number(expense.amount || 0)
        if (expense.entrytype) {
          processedData.summary.otherIncome += amount
        } else {
          processedData.summary.totalExpenses += amount
        }
      } catch (expenseError: any) {
        console.error(`✗ Error processing expense ${index}: ${expenseError?.message}`)
      }
    })

    console.log('>>> Calculating net revenue...')
    processedData.summary.netRevenue =
      processedData.summary.totalIncome + processedData.summary.otherIncome - processedData.summary.totalExpenses

    processedData.summary.totalRevenue = processedData.summary.netRevenue

    processedData.summary.averageBookingValue =
      processedData.summary.totalBookings > 0
        ? processedData.summary.totalIncome / processedData.summary.totalBookings
        : 0

    console.log('>>> Creating daily summary...')
    const dailySummary: Record<string, any> = {}

    processedData.bookings.forEach(booking => {
      try {
        const date = new Date(booking.date).toISOString().split('T')[0]
        if (!dailySummary[date]) {
          dailySummary[date] = {
            date,
            bookings: 0,
            income: 0,
            otherIncome: 0,
            expenses: 0,
            netRevenue: 0,
            rooms: 0
          }
        }
        dailySummary[date].bookings += 1
        dailySummary[date].income += booking.totalPaid
        dailySummary[date].rooms += booking.roomsCount
      } catch (dailyError: any) {
        console.error(`✗ Error creating daily summary for booking ${booking.id}: ${dailyError?.message}`)
      }
    })

    expenses.forEach(expense => {
      try {
        const date = new Date(expense.date).toISOString().split('T')[0]
        if (!dailySummary[date]) {
          dailySummary[date] = {
            date,
            bookings: 0,
            income: 0,
            otherIncome: 0,
            expenses: 0,
            netRevenue: 0,
            rooms: 0
          }
        }
        const amount = Number(expense.amount || 0)
        if (expense.entrytype) {
          dailySummary[date].otherIncome += amount
        } else {
          dailySummary[date].expenses += amount
        }
      } catch (dailyExpenseError: any) {
        console.error(`✗ Error adding expense to daily summary: ${dailyExpenseError?.message}`)
      }
    })

    Object.keys(dailySummary).forEach(date => {
      dailySummary[date].netRevenue =
        dailySummary[date].income + dailySummary[date].otherIncome - dailySummary[date].expenses
    })

    processedData.dailySummary = dailySummary

    console.log('✓ Processing complete!')
    return processedData
  } catch (error: any) {
    console.error('✗ CRITICAL ERROR in processBookingData:', error?.message)
    throw error
  }
}
