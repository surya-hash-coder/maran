// app/api/expenses-report/download/route.ts

import { NextRequest, NextResponse } from 'next/server'
import ExcelJS from 'exceljs'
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

    const startDate = new Date(Date.UTC(yearNum, monthNum - 1, 1))
    const endDate = new Date(Date.UTC(yearNum, monthNum, 1))

    const expenses = await prisma.expense.findMany({
      where: {
        entrytype: false,
        status: 1,
        date: {
          gte: startDate,
          lt: endDate
        }
      },
      include: {
        category: {
          select: { name: true }
        }
      },
      orderBy: {
        date: 'asc'
      }
    })

    if (expenses.length === 0) {
      return NextResponse.json({ error: 'No data found' }, { status: 404 })
    }

    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Expenses')

    sheet.columns = [
      { header: 'Sl.No', key: 'sl', width: 8 },
      { header: 'Category', key: 'category', width: 20 },
      { header: 'Description', key: 'description', width: 30 },
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Amount', key: 'amount', width: 15 },
      { header: 'Method', key: 'method', width: 15 }
    ]

    expenses.forEach((e, index) => {
      const dateOnly = new Date(e.date).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      })

      sheet.addRow({
        sl: index + 1,
        category: e.category?.name || '',
        description: e.description || '',
        date: dateOnly,
        amount: Number(e.amount),
        method: e.paymentMethod === 1 ? 'Cash' : 'Online'
      })
    })

    sheet.getRow(1).font = { bold: true }
    sheet.getColumn('amount').numFmt = '#,##0.00'

    const buffer = await workbook.xlsx.writeBuffer()

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="expenses-${month}-${year}.xlsx"`
      }
    })
  } catch (error) {
    console.error('Excel error:', error)
    return NextResponse.json({ error: 'Failed to generate excel' }, { status: 500 })
  }
})
