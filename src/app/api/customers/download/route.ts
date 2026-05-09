// app/api/customers/download/route.ts

import { NextRequest, NextResponse } from 'next/server'
import ExcelJS from 'exceljs'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async (_request: NextRequest) => {
  try {
    // Fetch all active customers with bookings
    const customers = await prisma.customer.findMany({
      where: {
        status: true
      },
      include: {
        bookings: {
          where: {
            status: true
          },
          include: {
            payments: {
              where: {
                status: true
              }
            }
          },
          orderBy: {
            createdAt: 'desc'
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    if (customers.length === 0) {
      return NextResponse.json({ error: 'No customers found' }, { status: 404 })
    }

    // Statistics
    const totalCustomers = customers.length
    const companyCustomers = customers.filter(c => c.companyName && c.companyName.trim() !== '').length

    const gstCustomers = customers.filter(c => c.gst_no && c.gst_no.trim() !== '').length

    const totalBookings = customers.reduce((sum, customer) => sum + customer.bookings.length, 0)

    // Create workbook
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet('Customers Report')

    // Column widths
    worksheet.columns = [
      { width: 8 }, // ID
      { width: 28 }, // Name
      { width: 18 }, // Phone
      { width: 35 }, // Address
      { width: 28 }, // Company
      { width: 22 }, // GST
      { width: 18 }, // ID Number
      { width: 15 }, // Customer Type
      { width: 15 }, // Bookings Count
      { width: 22 }, // Last Booking
      { width: 20 } // Created Date
    ]

    // Title
    worksheet.mergeCells('A1:K1')

    const titleCell = worksheet.getCell('A1')
    titleCell.value = 'Customers Report'
    titleCell.font = {
      bold: true,
      size: 16
    }
    titleCell.alignment = {
      horizontal: 'center'
    }

    worksheet.addRow([])

    // Statistics Header
    worksheet.mergeCells('A3:B3')

    const statsHeader = worksheet.getCell('A3')
    statsHeader.value = 'CUSTOMER STATISTICS'
    statsHeader.font = {
      bold: true,
      size: 12
    }
    statsHeader.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9D9D9' }
    }

    // Statistics Data
    const statsData = [
      ['Total Customers', totalCustomers],
      ['Company Customers', companyCustomers],
      ['GST Customers', gstCustomers],
      ['Total Bookings', totalBookings]
    ]

    let currentRow = 4

    statsData.forEach(([label, value]) => {
      worksheet.getCell(`A${currentRow}`).value = label
      worksheet.getCell(`B${currentRow}`).value = value

      worksheet.getCell(`A${currentRow}`).font = {
        bold: true
      }

      currentRow++
    })

    currentRow += 2

    // Table Headers
    const headers = [
      'ID',
      'Customer Name',
      'Phone Number',
      'Address',
      'Company Name',
      'GST Number',
      'ID Number',
      'Customer Type',
      'Bookings Count',
      'Last Booking Date',
      'Created Date'
    ]

    const headerRow = worksheet.getRow(currentRow)

    headers.forEach((header, index) => {
      const cell = headerRow.getCell(index + 1)

      cell.value = header

      cell.font = {
        bold: true
      }

      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFD9D9D9' }
      }

      cell.alignment = {
        vertical: 'middle',
        horizontal: 'center'
      }

      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      }
    })

    headerRow.height = 20
    headerRow.commit()

    // Data rows start
    const dataStartRow = currentRow + 1

    customers.forEach((customer, index) => {
      const bookingsCount = customer.bookings.length

      const customerType = customer.companyName && customer.companyName.trim() !== '' ? 'Company' : 'Normal'

      const lastBooking =
        customer.bookings.length > 0
          ? new Date(customer.bookings[0].createdAt)
              .toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })
              .replace(',', '')
          : '-'

      const createdDate = new Date(customer.createdAt)
        .toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })
        .replace(',', '')

      const row = worksheet.addRow([
        index + 1,
        customer.name || '-',
        customer.phoneNumber || '-',
        customer.address || '-',
        customer.companyName || '-',
        customer.gst_no || '-',
        customer.idNumber || '-',
        customerType,
        bookingsCount,
        lastBooking,
        createdDate
      ])

      row.eachCell((cell, colNumber) => {
        if ([1, 9].includes(colNumber)) {
          cell.alignment = {
            vertical: 'middle',
            horizontal: 'center'
          }
        } else {
          cell.alignment = {
            vertical: 'middle',
            horizontal: 'left',
            wrapText: true
          }
        }

        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        }
      })

      row.height = 28
      row.commit()
    })

    // Totals row
    const lastDataRow = worksheet.lastRow!.number

    const totalsRow = worksheet.addRow([
      'TOTAL',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      { formula: `SUM(I${dataStartRow}:I${lastDataRow})` },
      '',
      ''
    ])

    totalsRow.font = {
      bold: true
    }

    totalsRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE6E6E6' }
    }

    totalsRow.eachCell(cell => {
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      }

      cell.alignment = {
        vertical: 'middle',
        horizontal: 'center'
      }
    })

    totalsRow.commit()

    const buffer = await workbook.xlsx.writeBuffer()

    const filename = `Customers_Report.xlsx`

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, max-age=0'
      }
    })
  } catch (error) {
    console.error('Error generating customers excel:', error)

    if (error instanceof Error) {
      console.error({
        message: error.message,
        stack: error.stack
      })
    }

    throw error
  }
})
