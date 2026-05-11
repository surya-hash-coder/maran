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

    // Calculate date range
    const startDate = istToUtc(yearNum, monthNum, 1)
    const endDate = istToUtc(monthNum === 12 ? yearNum + 1 : yearNum, monthNum === 12 ? 1 : monthNum + 1, 1)

    // Fetch ONLY refund payments (negative amounts)
    const refunds = await prisma.payment.findMany({
      where: {
        date: {
          gte: startDate,
          lt: endDate
        },
        amount: {
          lt: 0 // Negative amounts indicate refunds
        },
        status: true // Usually refunds are marked as inactive/status 0
      },
      include: {
        booking: {
          select: {
            id: true,
            bookingref: true,
            bookingstatus: true,
            customer: {
              select: {
                name: true,
                phoneNumber: true
              }
            }
          }
        }
      },
      orderBy: {
        date: 'desc'
      }
    })

    // Format refunds for response
    const formattedRefunds = refunds.map(refund => ({
      id: refund.id,
      amount: Math.abs(Number(refund.amount)), // Return as positive number for display
      date: refund.date,
      method: refund.method,
      methodText: refund.method === 0 ? 'Cash' : refund.method === 1 ? 'Card' : 'Online',
      transactionid: refund.transactionid || '',
      note: refund.note || 'Refund processed',
      booking: {
        bookingref: refund.booking?.bookingref || '',
        customerName: refund.booking?.customer?.name || '',
        phoneNumber: refund.booking?.customer?.phoneNumber || ''
      }
    }))

    // Calculate summary
    const totalRefundAmount = formattedRefunds.reduce((sum, r) => sum + r.amount, 0)

    const methodTotals = {
      cash: formattedRefunds.filter(r => r.method === 0).reduce((sum, r) => sum + r.amount, 0),
      card: formattedRefunds.filter(r => r.method === 1).reduce((sum, r) => sum + r.amount, 0),
      online: formattedRefunds.filter(r => r.method === 2).reduce((sum, r) => sum + r.amount, 0)
    }

    return NextResponse.json({
      refunds: formattedRefunds,
      summary: {
        totalRefundAmount: totalRefundAmount || 0,
        methodTotals,
        refundCount: formattedRefunds.length
      }
    })
  } catch (error) {
    console.error('Refund report error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
})
