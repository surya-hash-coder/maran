// // app/api/reports/monthly/download/route.ts
// import { NextRequest, NextResponse } from 'next/server'
// import { PrismaClient } from '@prisma/client'
// import ExcelJS from 'exceljs'

// const prisma = new PrismaClient()

// export async function GET(request: NextRequest) {
//   try {
//     const searchParams = request.nextUrl.searchParams
//     const month = searchParams.get('month')
//     const year = searchParams.get('year')

//     if (!month || !year) {
//       return NextResponse.json({ error: 'Month and year are required' }, { status: 400 })
//     }

//     // Validate inputs
//     const monthNum = parseInt(month)
//     const yearNum = parseInt(year)

//     if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
//       return NextResponse.json({ error: 'Invalid month' }, { status: 400 })
//     }

//     if (isNaN(yearNum) || yearNum < 2000 || yearNum > 2100) {
//       return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
//     }

//     // Create date range for the selected month
//     const startDate = new Date(`${year}-${month}-01T00:00:00.000Z`)
//     const endDate = new Date(startDate)
//     endDate.setMonth(endDate.getMonth() + 1)

//     // Fetch all taxable bookings within the month
//     const bills = await prisma.bill.findMany({
//       where: {
//         status: true,
//         istax: true,
//         createdAt: {
//           gte: startDate,
//           lt: endDate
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

//     if (bills.length === 0) {
//       return NextResponse.json({ error: 'No data available for the selected period' }, { status: 404 })
//     }

//     // Create a new workbook and worksheet
//     const workbook = new ExcelJS.Workbook()
//     const worksheet = workbook.addWorksheet('Monthly Report')

//     // Define columns with exact headers as per requirement
//     worksheet.columns = [
//       { header: 'id', key: 'id', width: 8 },
//       { header: 'Invoice Date', key: 'invoiceDate', width: 25 },
//       { header: 'invoiceId', key: 'invoiceId', width: 20 },
//       { header: 'Customer type', key: 'customerType', width: 15 },
//       { header: 'GST TYPE', key: 'gstType', width: 12 },
//       { header: 'orginal taxable value', key: 'originalTaxableValue', width: 22 },
//       { header: 'Orginal tax', key: 'originalTax', width: 15 },
//       { header: 'OG Invoice Value', key: 'ogInvoiceValue', width: 18 },
//       { header: 'paytype', key: 'paytype', width: 12 }
//     ]

//     // Style header row
//     worksheet.getRow(1).font = { bold: true }
//     worksheet.getRow(1).fill = {
//       type: 'pattern',
//       pattern: 'solid',
//       fgColor: { argb: 'FFD9D9D9' }
//     }
//     worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' }
//     worksheet.getRow(1).height = 20

//     // Add data rows
//     bills.forEach((bill, index) => {
//       const customer = bill.booking.customer
//       const payment = bill.booking.payments[0]

//       // Determine customer type
//       const customerType = customer.gst_no && customer.gst_no.trim() !== '' ? 'company' : 'normal'

//       // Determine GST type
//       let gstType = 'state'
//       if (customer.gst_no && customer.gst_no.trim() !== '') {
//         if (!customer.gst_no.startsWith('33')) {
//           gstType = 'central'
//         }
//       }

//       // Determine payment type
//       let payType = 'cash'
//       if (payment) {
//         if (payment.method === 2) {
//           payType = 'upi'
//         } else if (payment.method === 1) {
//           payType = 'card'
//         } else {
//           payType = 'cash'
//         }
//       }

//       // Calculate values
//       const serviceAmount = Number(bill.totalAmount) - Number(bill.taxAmount)
//       const taxAmount = Number(bill.taxAmount || 0)
//       const totalAmount = Number(bill.totalAmount)

//       // Format date
//       const formattedDate = new Date(bill.createdAt)
//         .toLocaleString('en-IN', {
//           timeZone: 'Asia/Kolkata',
//           day: '2-digit',
//           month: '2-digit',
//           year: 'numeric',
//           hour: '2-digit',
//           minute: '2-digit'
//         })
//         .replace(',', '')

//       // Add row
//       worksheet.addRow({
//         id: index + 1,
//         invoiceDate: formattedDate,
//         invoiceId: bill.invoiceId || 'N/A',
//         customerType: customerType,
//         gstType: gstType,
//         originalTaxableValue: serviceAmount,
//         originalTax: taxAmount,
//         ogInvoiceValue: totalAmount,
//         paytype: payType
//       })
//     })

//     // Style data rows
//     worksheet.eachRow((row, rowNumber) => {
//       if (rowNumber > 1) {
//         // Skip header
//         row.alignment = { vertical: 'middle' }

//         // Right align numeric columns
//         row.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' }
//         row.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' }
//         row.getCell(8).alignment = { vertical: 'middle', horizontal: 'right' }
//       }
//     })

//     // Add borders to all cells
//     worksheet.eachRow(row => {
//       row.eachCell(cell => {
//         cell.border = {
//           top: { style: 'thin' },
//           left: { style: 'thin' },
//           bottom: { style: 'thin' },
//           right: { style: 'thin' }
//         }
//       })
//     })

//     // Generate month name for filename
//     const monthNames = [
//       'January',
//       'February',
//       'March',
//       'April',
//       'May',
//       'June',
//       'July',
//       'August',
//       'September',
//       'October',
//       'November',
//       'December'
//     ]
//     const monthName = monthNames[parseInt(month) - 1]
//     const filename = `Monthly_Taxable_Report_${monthName}_${year}.xlsx`

//     // Generate Excel file buffer
//     const buffer = await workbook.xlsx.writeBuffer()

//     // Return Excel file
//     return new NextResponse(buffer, {
//       headers: {
//         'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
//         'Content-Disposition': `attachment; filename="${filename}"`,
//         'Cache-Control': 'no-store, max-age=0'
//       }
//     })
//   } catch (error) {
//     console.error('Error generating Excel report:', error)

//     if (error instanceof Error) {
//       console.error('Error details:', {
//         message: error.message,
//         stack: error.stack
//       })
//     }

//     return NextResponse.json({ error: 'Failed to generate Excel report. Please try again.' }, { status: 500 })
//   } finally {
//     await prisma.$disconnect()
//   }
// }

// app/api/reports/monthly/download/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'
import ExcelJS from 'exceljs'

const prisma = new PrismaClient()

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const month = searchParams.get('month')
    const year = searchParams.get('year')

    if (!month || !year) {
      return NextResponse.json({ error: 'Month and year are required' }, { status: 400 })
    }

    // Validate inputs
    const monthNum = parseInt(month)
    const yearNum = parseInt(year)

    if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
      return NextResponse.json({ error: 'Invalid month' }, { status: 400 })
    }

    if (isNaN(yearNum) || yearNum < 2000 || yearNum > 2100) {
      return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
    }

    // Create date range for the selected month
    const startDate = new Date(`${year}-${month}-01T00:00:00.000Z`)
    const endDate = new Date(startDate)
    endDate.setMonth(endDate.getMonth() + 1)

    // Fetch all taxable bookings within the month
    const bills = await prisma.bill.findMany({
      where: {
        status: true,
        istax: true,
        createdAt: {
          gte: startDate,
          lt: endDate
        }
      },
      include: {
        booking: {
          include: {
            customer: true,
            payments: {
              where: {
                status: true
              },
              orderBy: {
                createdAt: 'asc'
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'asc'
      }
    })

    if (bills.length === 0) {
      return NextResponse.json({ error: 'No data available for the selected period' }, { status: 404 })
    }

    // Get all booking IDs from bills
    const bookingIds = bills.map(bill => bill.bookingId)

    // Fetch bookingRoom data for extra bed charges
    const bookingRooms = await prisma.bookingRoom.findMany({
      where: {
        bookingId: {
          in: bookingIds
        },
        status: true
      },
      select: {
        bookingId: true,
        extraBeds: true,
        extraBedPrice: true,
        stayed: true
      }
    })

    // Create a map for booking room charges
    const extraBedChargesMap = new Map()
    bookingRooms.forEach(room => {
      const bookingId = room.bookingId
      let extraBedCharges = 0

      if (room.extraBeds > 0 && room.extraBedPrice && room.stayed) {
        extraBedCharges = room.extraBeds * Number(room.extraBedPrice) * room.stayed
      }

      // Sum up charges for all rooms in same booking
      const currentCharges = extraBedChargesMap.get(bookingId) || 0
      extraBedChargesMap.set(bookingId, currentCharges + extraBedCharges)
    })

    // Create a new workbook and worksheet
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet('Monthly Report')

    // Define columns with exact headers as per requirement
    worksheet.columns = [
      { header: 'id', key: 'id', width: 8 },
      { header: 'Invoice Date', key: 'invoiceDate', width: 25 },
      { header: 'invoiceId', key: 'invoiceId', width: 20 },
      { header: 'Customer type', key: 'customerType', width: 15 },
      { header: 'GST TYPE', key: 'gstType', width: 12 },
      { header: 'orginal taxable value', key: 'originalTaxableValue', width: 22 },
      { header: 'Orginal tax', key: 'originalTax', width: 15 },
      { header: 'OG Invoice Value', key: 'ogInvoiceValue', width: 18 },
      { header: 'paytype', key: 'paytype', width: 12 },
      { header: 'Extra Bed Charges', key: 'extraBedCharges', width: 18 } // Optional column for verification
    ]

    // Style header row
    worksheet.getRow(1).font = { bold: true }
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9D9D9' }
    }
    worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' }
    worksheet.getRow(1).height = 20

    // Add data rows
    bills.forEach((bill, index) => {
      const customer = bill.booking.customer
      const payment = bill.booking.payments[0]

      // Get extra bed charges for this booking
      const extraBedCharges = extraBedChargesMap.get(bill.bookingId) || 0

      // Determine customer type
      const customerType = customer.gst_no && customer.gst_no.trim() !== '' ? 'company' : 'normal'

      // Determine GST type
      let gstType = 'state'
      if (customer.gst_no && customer.gst_no.trim() !== '') {
        if (!customer.gst_no.startsWith('33')) {
          gstType = 'central'
        }
      }

      // Determine payment type
      let payType = 'cash'
      if (payment) {
        if (payment.method === 2) {
          payType = 'upi'
        } else if (payment.method === 1) {
          payType = 'card'
        } else {
          payType = 'cash'
        }
      }

      // Calculate values INCLUDING extra bed charges
      const baseServiceAmount = Number(bill.totalAmount) - Number(bill.taxAmount)
      const serviceAmountWithExtraBeds = baseServiceAmount + extraBedCharges
      const taxAmount = Number(bill.taxAmount || 0)
      const totalAmount = Number(bill.totalAmount) + extraBedCharges

      // Format date
      const formattedDate = new Date(bill.createdAt)
        .toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })
        .replace(',', '')

      // Add row
      worksheet.addRow({
        id: index + 1,
        invoiceDate: formattedDate,
        invoiceId: bill.invoiceId || 'N/A',
        customerType: customerType,
        gstType: gstType,
        originalTaxableValue: serviceAmountWithExtraBeds, // Includes extra bed
        originalTax: taxAmount,
        ogInvoiceValue: totalAmount, // Includes extra bed
        paytype: payType,
        extraBedCharges: extraBedCharges // Optional: for verification
      })
    })

    // Style data rows
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        // Skip header
        row.alignment = { vertical: 'middle' }

        // Right align numeric columns (columns 6, 7, 8, 10)
        row.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' } // originalTaxableValue
        row.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' } // originalTax
        row.getCell(8).alignment = { vertical: 'middle', horizontal: 'right' } // ogInvoiceValue
        row.getCell(10).alignment = { vertical: 'middle', horizontal: 'right' } // extraBedCharges (optional)
      }
    })

    // Add borders to all cells
    worksheet.eachRow(row => {
      row.eachCell(cell => {
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        }
      })
    })

    // Add totals row
    const lastRow = worksheet.lastRow!.number + 1

    // Calculate totals
    let totalTaxable = 0
    let totalTax = 0
    let totalInvoice = 0
    let totalExtraBeds = 0

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1 && rowNumber < lastRow) {
        totalTaxable += (row.getCell(6).value as number) || 0
        totalTax += (row.getCell(7).value as number) || 0
        totalInvoice += (row.getCell(8).value as number) || 0
        totalExtraBeds += (row.getCell(10).value as number) || 0
      }
    })

    // Add totals row
    const totalsRow = worksheet.addRow({
      id: 'TOTALS',
      invoiceDate: '',
      invoiceId: '',
      customerType: '',
      gstType: '',
      originalTaxableValue: totalTaxable,
      originalTax: totalTax,
      ogInvoiceValue: totalInvoice,
      paytype: '',
      extraBedCharges: totalExtraBeds
    })

    // Style totals row
    totalsRow.font = { bold: true }
    totalsRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE6E6E6' }
    }
    totalsRow.eachCell(cell => {
      if (cell.value && typeof cell.value === 'number') {
        cell.numFmt = '#,##0.00'
      }
    })

    // Generate month name for filename
    const monthNames = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December'
    ]
    const monthName = monthNames[parseInt(month) - 1]
    const filename = `Monthly_Taxable_Report_${monthName}_${year}.xlsx`

    // Generate Excel file buffer
    const buffer = await workbook.xlsx.writeBuffer()

    // Return Excel file
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, max-age=0'
      }
    })
  } catch (error) {
    console.error('Error generating Excel report:', error)

    if (error instanceof Error) {
      console.error('Error details:', {
        message: error.message,
        stack: error.stack
      })
    }

    return NextResponse.json({ error: 'Failed to generate Excel report. Please try again.' }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}
