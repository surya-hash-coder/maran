import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import ExcelJS from 'exceljs'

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

    // Calculate date range
    const startDate = istToUtc(yearNum, monthNum, 1)
    const endDate = istToUtc(monthNum === 12 ? yearNum + 1 : yearNum, monthNum === 12 ? 1 : monthNum + 1, 1)

    // Fetch refunds
    const refunds = await prisma.payment.findMany({
      where: {
        date: {
          gte: startDate,
          lt: endDate
        },
        amount: {
          lt: 0
        }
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
        date: 'desc'
      }
    })

    // Create Excel workbook
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet('Refunds Report')

    // Define columns
    worksheet.columns = [
      { header: 'Sl No', key: 'slNo', width: 8 },
      { header: 'Booking Ref', key: 'bookingRef', width: 15 },
      { header: 'Customer Name', key: 'customerName', width: 25 },
      { header: 'Phone Number', key: 'phoneNumber', width: 15 },
      { header: 'Refund Date', key: 'date', width: 20 },
      { header: 'Amount', key: 'amount', width: 12 },
      { header: 'Payment Method', key: 'method', width: 15 },
      { header: 'Transaction ID', key: 'transactionId', width: 20 },
      { header: 'Reason', key: 'reason', width: 30 }
    ]

    // Style header row
    worksheet.getRow(1).font = { bold: true }
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFEF4444' }
    }
    worksheet.getRow(1).font = { color: { argb: 'FFFFFFFF' }, bold: true }

    // Add data rows
    refunds.forEach((refund, index) => {
      const row = worksheet.addRow({
        slNo: index + 1,
        bookingRef: refund.booking?.bookingref || '',
        customerName: refund.booking?.customer?.name || '',
        phoneNumber: refund.booking?.customer?.phoneNumber || '',
        date: new Date(refund.date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        amount: -Number(refund.amount),
        method: refund.method === 0 ? 'Cash' : refund.method === 1 ? 'Card' : 'Online',
        transactionId: refund.transactionid || '-',
        reason: refund.note || 'Refund processed'
      })

      // Color the amount row in red for refunds
      row.getCell('amount').font = { color: { argb: 'FFEF4444' }, bold: true }
    })

    // Add summary row
    const totalAmount = refunds.reduce((sum, r) => sum + Math.abs(Number(r.amount)), 0)
    worksheet.addRow([])
    const summaryRow = worksheet.addRow({
      slNo: '',
      bookingRef: '',
      customerName: '',
      phoneNumber: '',
      date: 'TOTAL:',
      amount: totalAmount,
      method: '',
      transactionId: '',
      reason: ''
    })
    summaryRow.getCell('date').font = { bold: true }
    summaryRow.getCell('amount').font = { bold: true, color: { argb: 'FFEF4444' } }

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer()

    // Return Excel file
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename=refunds-${year}-${month}.xlsx`
      }
    })
  } catch (error) {
    console.error('Excel download error:', error)
    return NextResponse.json({ error: 'Failed to generate Excel file' }, { status: 500 })
  }
})
