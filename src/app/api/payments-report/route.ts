// app/api/reports/monthly/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

const IST_OFFSET = 5.5 * 60 * 60 * 1000

function istToUtc(year: number, month: number, day: number) {
  const utc = Date.UTC(year, month - 1, day, 0, 0, 0, 0)
  return new Date(utc - IST_OFFSET)
}

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const searchParams = request.nextUrl.searchParams
    const month = searchParams.get('month')
    const year = searchParams.get('year')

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

    // ✅ Correct UTC-safe date range
    const startDate = istToUtc(yearNum, monthNum, 1)
    const endDate = istToUtc(monthNum === 12 ? yearNum + 1 : yearNum, monthNum === 12 ? 1 : monthNum + 1, 1)

    // ✅ Fetch ONLY from payment table
    const payments = await prisma.payment.findMany({
      where: {
        date: {
          gte: startDate,
          lt: endDate
        },
        status: true
      },
      include: {
        booking: {
          select: {
            bookingref: true,
            customer: {
              select: {
                name: true,
                phoneNumber: true
              }
            }
          }
        }
      },
      orderBy: [{ bookingId: 'asc' }]
    })

    // ✅ Method mapping + clean response
    const formattedPayments = payments.map(p => ({
      id: p.id,
      bookingId: p.bookingId,
      billId: p.billId,
      bankAccountId: p.bankAccountId,
      amount: p.amount,
      date: p.date,
      isadvance: p.isadvance,
      note: p.note,
      method: p.method,
      methodText: p.method === 0 ? 'Cash' : p.method === 1 ? 'Card' : 'Online',

      booking: {
        bookingref: p.booking?.bookingref || '',
        customerName: p.booking?.customer?.name || '',
        phoneNumber: p.booking?.customer.phoneNumber || ''
      }
    }))

    // ✅ Totals
    const totalAmount = formattedPayments.reduce((sum, p) => sum + Number(p.amount), 0)

    const methodTotals = {
      cash: formattedPayments.filter(p => p.method === 0).reduce((sum, p) => sum + Number(p.amount), 0),

      card: formattedPayments.filter(p => p.method === 1).reduce((sum, p) => sum + Number(p.amount), 0),

      online: formattedPayments.filter(p => p.method === 2).reduce((sum, p) => sum + Number(p.amount), 0)
    }

    const advanceTotal = formattedPayments.filter(p => p.isadvance).reduce((sum, p) => sum + Number(p.amount), 0)

    const fullPaymentTotal = formattedPayments.filter(p => !p.isadvance).reduce((sum, p) => sum + Number(p.amount), 0)

    return NextResponse.json({
      payments: formattedPayments,
      summary: {
        totalAmount: totalAmount || 0,
        methodTotals,
        advanceTotal,
        fullPaymentTotal
      }
    })
  } catch (error) {
    console.error('Monthly report error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
})
