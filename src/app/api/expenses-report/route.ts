// app/api/expenses-report/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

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

    // ✅ UTC-safe date range
    const startDate = new Date(Date.UTC(yearNum, monthNum - 1, 1))
    const endDate = new Date(Date.UTC(yearNum, monthNum, 1))

    // ✅ Fetch expenses only
    const expenses = await prisma.expense.findMany({
      where: {
        entrytype: false, // 0 = expense
        status: 1,
        date: {
          gte: startDate,
          lt: endDate
        }
      },
      include: {
        category: {
          select: {
            id: true,
            name: true
          }
        },
        vendor: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: [{ date: 'desc' }]
    })

    // ✅ Format response
    const formattedExpenses = expenses.map(e => ({
      id: e.id,
      amount: Number(e.amount),
      date: e.date,
      description: e.description,
      category: e.category?.name || 'Uncategorized',
      categoryId: e.categoryId,
      vendorName: e.vendor?.name || '',
      paymentMethod: e.paymentMethod,
      paymentMethodText: e.paymentMethod === 1 ? 'Cash' : e.paymentMethod === 2 ? 'Card' : 'Online'
    }))

    // ✅ Total
    const totalAmount = formattedExpenses.reduce((sum, e) => sum + e.amount, 0)

    // ✅ Category totals
    const categoryTotals: Record<string, number> = {}

    for (const exp of formattedExpenses) {
      if (!categoryTotals[exp.category]) {
        categoryTotals[exp.category] = 0
      }
      categoryTotals[exp.category] += exp.amount
    }
    // ✅ Method totals
    let cashTotal = 0
    let onlineTotal = 0

    formattedExpenses.forEach(e => {
      if (e.paymentMethod === 1) {
        cashTotal += e.amount
      } else if (e.paymentMethod === 2 || e.paymentMethod === 3) {
        onlineTotal += e.amount
      }
    })

    console.log('cash,', cashTotal, 'Online', onlineTotal)
    // ✅ Final response
    return NextResponse.json({
      expenses: formattedExpenses,
      summary: {
        totalAmount: totalAmount || 0,
        categoryTotals,
        methodTotals: {
          cash: cashTotal,
          online: onlineTotal
        }
      }
    })
  } catch (error) {
    console.error('Monthly expense report error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
})
