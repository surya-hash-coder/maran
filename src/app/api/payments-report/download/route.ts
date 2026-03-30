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

    if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
      return NextResponse.json({ error: 'Invalid month' }, { status: 400 })
    }

    if (isNaN(yearNum)) {
      return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
    }

    // ✅ Date range
    const startDate = new Date(Date.UTC(yearNum, monthNum - 1, 1))
    const endDate = new Date(Date.UTC(yearNum, monthNum, 1))

    // ✅ Fetch payments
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
      orderBy: {
        date: 'asc'
      }
    })

    if (payments.length === 0) {
      return NextResponse.json({ error: 'No data found' }, { status: 404 })
    }

    // ✅ Stats
    let total = 0
    let cash = 0
    let card = 0
    let online = 0

    payments.forEach(p => {
      const amt = Number(p.amount)
      total += amt

      if (p.method === 0) cash += amt
      else if (p.method === 1) card += amt
      else if (p.method === 2) online += amt
    })

    // ✅ Workbook
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Payments')

    // ✅ Columns
    sheet.columns = [
      { header: 'Sl.No', key: 'sl', width: 8 },
      { header: 'Booking Ref', key: 'bookingref', width: 20 },
      { header: 'Customer Name', key: 'name', width: 25 },
      { header: 'Mobile', key: 'mobile', width: 18 },
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Amount', key: 'amount', width: 15 },
      { header: 'Method', key: 'method', width: 15 }
    ]

    // ✅ Add rows
    payments.forEach((p, index) => {
      const dateOnly = new Date(p.date).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      })

      sheet.addRow({
        sl: index + 1,
        bookingref: p.booking?.bookingref || '',
        name: p.booking?.customer?.name || '',
        mobile: p.booking?.customer?.phoneNumber || '',
        date: dateOnly,
        amount: Number(p.amount),
        method: p.method === 0 ? 'Cash' : p.method === 1 ? 'Card' : 'Online'
      })
    })

    // ✅ Style header
    sheet.getRow(1).font = { bold: true }

    // ✅ Format amount column
    sheet.getColumn('amount').numFmt = '#,##0.00'

    const buffer = await workbook.xlsx.writeBuffer()

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="payments-${month}-${year}.xlsx"`
      }
    })
  } catch (error) {
    console.error('Excel error:', error)
    return NextResponse.json({ error: 'Failed to generate excel' }, { status: 500 })
  }
})
