// // app/api/reports/monthly/download/route.ts
// import { NextRequest, NextResponse } from 'next/server'
// import ExcelJS from 'exceljs'
// import { prisma } from '@/libs/prisma'
// import { withLogger } from '@/libs/withlogger'

// export const GET = withLogger(async (request: NextRequest) => {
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

//     // Get all booking IDs from bills
//     const bookingIds = bills.map(bill => bill.bookingId)

//     // Fetch bookingRoom data for extra bed charges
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

//     // Create a map for booking room charges
//     const extraBedChargesMap = new Map()
//     bookingRooms.forEach(room => {
//       const bookingId = room.bookingId
//       let extraBedCharges = 0

//       if (room.extraBeds > 0 && room.extraBedPrice && room.stayed) {
//         extraBedCharges = room.extraBeds * Number(room.extraBedPrice) * room.stayed
//       }

//       // Sum up charges for all rooms in same booking
//       const currentCharges = extraBedChargesMap.get(bookingId) || 0
//       extraBedChargesMap.set(bookingId, currentCharges + extraBedCharges)
//     })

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
//       { header: 'paytype', key: 'paytype', width: 12 },
//       { header: 'Extra Bed Charges', key: 'extraBedCharges', width: 18 } // Optional column for verification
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

//       // Get extra bed charges for this booking
//       const extraBedCharges = extraBedChargesMap.get(bill.bookingId) || 0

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

//       // Calculate values INCLUDING extra bed charges
//       const baseServiceAmount = Number(bill.totalAmount) - Number(bill.taxAmount)
//       const serviceAmountWithExtraBeds = baseServiceAmount + extraBedCharges
//       const taxAmount = Number(bill.taxAmount || 0)
//       const totalAmount = Number(bill.totalAmount) + extraBedCharges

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
//         originalTaxableValue: serviceAmountWithExtraBeds, // Includes extra bed
//         originalTax: taxAmount,
//         ogInvoiceValue: totalAmount, // Includes extra bed
//         paytype: payType,
//         extraBedCharges: extraBedCharges // Optional: for verification
//       })
//     })

//     // Style data rows
//     worksheet.eachRow((row, rowNumber) => {
//       if (rowNumber > 1) {
//         // Skip header
//         row.alignment = { vertical: 'middle' }

//         // Right align numeric columns (columns 6, 7, 8, 10)
//         row.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' } // originalTaxableValue
//         row.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' } // originalTax
//         row.getCell(8).alignment = { vertical: 'middle', horizontal: 'right' } // ogInvoiceValue
//         row.getCell(10).alignment = { vertical: 'middle', horizontal: 'right' } // extraBedCharges (optional)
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

//     // Add totals row
//     const lastRow = worksheet.lastRow!.number + 1

//     // Calculate totals
//     let totalTaxable = 0
//     let totalTax = 0
//     let totalInvoice = 0
//     let totalExtraBeds = 0

//     worksheet.eachRow((row, rowNumber) => {
//       if (rowNumber > 1 && rowNumber < lastRow) {
//         totalTaxable += (row.getCell(6).value as number) || 0
//         totalTax += (row.getCell(7).value as number) || 0
//         totalInvoice += (row.getCell(8).value as number) || 0
//         totalExtraBeds += (row.getCell(10).value as number) || 0
//       }
//     })

//     // Add totals row
//     const totalsRow = worksheet.addRow({
//       id: 'TOTALS',
//       invoiceDate: '',
//       invoiceId: '',
//       customerType: '',
//       gstType: '',
//       originalTaxableValue: totalTaxable,
//       originalTax: totalTax,
//       ogInvoiceValue: totalInvoice,
//       paytype: '',
//       extraBedCharges: totalExtraBeds
//     })

//     // Style totals row
//     totalsRow.font = { bold: true }
//     totalsRow.fill = {
//       type: 'pattern',
//       pattern: 'solid',
//       fgColor: { argb: 'FFE6E6E6' }
//     }
//     totalsRow.eachCell(cell => {
//       if (cell.value && typeof cell.value === 'number') {
//         cell.numFmt = '#,##0.00'
//       }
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

//     throw error
//   }
// })

// app/api/reports/monthly/download/route.ts
import { NextRequest, NextResponse } from 'next/server'
import ExcelJS from 'exceljs'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const searchParams = request.nextUrl.searchParams
    const month = searchParams.get('month')
    const year = searchParams.get('year')
    const taxFilter = searchParams.get('taxFilter') || 'both'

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

    // Build tax filter condition
    let taxCondition = {}
    if (taxFilter === 'tax') {
      taxCondition = { istax: true }
    } else if (taxFilter === 'non-tax') {
      taxCondition = { istax: false }
    }
    // For 'both', no tax condition needed

    // Fetch all bills within the month with tax filter
    const bills = await prisma.bill.findMany({
      where: {
        status: true,
        ...taxCondition,
        createdAt: {
          gte: startDate,
          lt: endDate
        },
        booking: {
          bookingstatus: {
            not: 3
          },
          status: true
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

    // Calculate statistics
    let totalPayment = 0
    let totalCash = 0
    let totalCard = 0
    let totalUpi = 0
    let totalOnline = 0
    let cashCount = 0
    let cardCount = 0
    let upiCount = 0

    bills.forEach(bill => {
      bill.booking.payments.forEach(payment => {
        const amount = Number(payment.amount)
        totalPayment += amount

        if (payment.method === 0) {
          // Cash
          totalCash += amount
          cashCount++
        } else if (payment.method === 1) {
          // Card
          totalCard += amount
          totalOnline += amount
          cardCount++
        } else if (payment.method === 2) {
          // Online/UPI
          totalUpi += amount
          totalOnline += amount
          upiCount++
        }
      })
    })

    // Summary statistics
    const totalBills = bills.length
    const taxableBills = bills.filter(b => b.istax).length
    const nonTaxableBills = bills.filter(b => !b.istax).length
    const totalInvoiceValue = bills.reduce((sum, bill) => sum + Number(bill.totalAmount || 0), 0)
    const totalTax = bills.reduce((sum, bill) => sum + Number(bill.taxAmount || 0), 0)
    const totalTaxableValue = bills.reduce(
      (sum, bill) => sum + (Number(bill.totalAmount || 0) - Number(bill.taxAmount || 0)),
      0
    )

    // Create a map for payment breakdown per bookingId
const paymentBreakdownMap = new Map()

bills.forEach(bill => {
  let cash = 0
  let card = 0
  let upi = 0
  
  bill.booking.payments.forEach(payment => {
    const amount = Number(payment.amount)
    if (payment.method === 0) {
      cash += amount
    } else if (payment.method === 1) {
      card += amount
    } else if (payment.method === 2) {
      upi += amount
    }
  })
  
  paymentBreakdownMap.set(bill.bookingId, { cash, card, upi })
})

    // Create a new workbook and worksheet
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet('Monthly Report')

    // Set column widths first
    worksheet.columns = [
      { width: 8 }, // id
      { width: 25 }, // Invoice Date
      { width: 20 }, // invoiceId
      { width: 15 }, // Customer Name
      { width: 15 }, // Customer type
      { width: 12 }, // GST TYPE
      { width: 22 }, // orginal taxable value
      { width: 15 }, // Orginal tax
      { width: 18 }, // OG Invoice Value
      { width: 12 }, // paytype
      { width: 18 }, // Extra Bed Charges
      { width: 28 } // Payment breakdown
    ]

    // Add title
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

    worksheet.mergeCells('A1:K1')
    const titleRow = worksheet.getCell('A1')
    titleRow.value = `Monthly Report - ${monthName} ${year} (${taxFilter === 'tax' ? 'Taxable Only' : taxFilter === 'non-tax' ? 'Non-Taxable Only' : 'Both Tax & Non-Tax'})`
    titleRow.font = { size: 16, bold: true }
    titleRow.alignment = { horizontal: 'center' }

    // Add empty row
    worksheet.addRow([])

    // Add Payment Statistics Section
    worksheet.mergeCells('A3:B3')
    worksheet.getCell('A3').value = 'PAYMENT STATISTICS'
    worksheet.getCell('A3').font = { bold: true, size: 12 }
    worksheet.getCell('A3').fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9D9D9' }
    }

    // Payment Statistics Table
    const paymentStatsData = [
      ['Total Payment', `₹${totalPayment.toFixed(2)}`, '', 'Payment Counts', ''],
      ['Cash', `₹${totalCash.toFixed(2)}`, '', 'Cash Transactions', cashCount.toString()],
      ['Card', `₹${totalCard.toFixed(2)}`, '', 'Card Transactions', cardCount.toString()],
      ['UPI', `₹${totalUpi.toFixed(2)}`, '', 'UPI Transactions', upiCount.toString()],
      ['Total Online (Card + UPI)', `₹${totalOnline.toFixed(2)}`, '', '', '']
    ]

    let currentRow = 4
    paymentStatsData.forEach((rowData, index) => {
      if (index === 0) {
        // Header row
        worksheet.getCell(`A${currentRow}`).value = rowData[0]
        worksheet.getCell(`A${currentRow}`).font = { bold: true }
        worksheet.getCell(`B${currentRow}`).value = rowData[1]
        worksheet.getCell(`B${currentRow}`).font = { bold: true }
        worksheet.getCell(`D${currentRow}`).value = rowData[3]
        worksheet.getCell(`D${currentRow}`).font = { bold: true }
        worksheet.getCell(`E${currentRow}`).value = rowData[4]
        worksheet.getCell(`E${currentRow}`).font = { bold: true }
      } else {
        worksheet.getCell(`A${currentRow}`).value = rowData[0]
        worksheet.getCell(`B${currentRow}`).value = rowData[1]
        worksheet.getCell(`D${currentRow}`).value = rowData[3]
        worksheet.getCell(`E${currentRow}`).value = rowData[4]
      }
      currentRow++
    })

    // Add empty row
    currentRow++
    worksheet.addRow([])

    // Add Summary Statistics Section
    worksheet.mergeCells(`A${currentRow}:B${currentRow}`)
    worksheet.getCell(`A${currentRow}`).value = 'SUMMARY STATISTICS'
    worksheet.getCell(`A${currentRow}`).font = { bold: true, size: 12 }
    worksheet.getCell(`A${currentRow}`).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9D9D9' }
    }
    currentRow++

    const summaryData = [
      ['Total Bills', totalBills.toString()],
      ['Taxable Bills', taxableBills.toString()],
      ['Non-Taxable Bills', nonTaxableBills.toString()],
      ['Total Invoice Value', `₹${totalInvoiceValue.toFixed(2)}`],
      ['Total Taxable Value', `₹${totalTaxableValue.toFixed(2)}`],
      ['Total Tax', `₹${totalTax.toFixed(2)}`]
    ]

    summaryData.forEach(([label, value]) => {
      worksheet.getCell(`A${currentRow}`).value = label
      worksheet.getCell(`B${currentRow}`).value = value
      worksheet.getCell(`A${currentRow}`).font = { bold: true }
      currentRow++
    })

    // Add two empty rows before the main table
    currentRow += 2

    // Add the main table headers
    const headers = [
      'id',
      'Invoice Date',
      'invoiceId',
      'Customer Name',
      'Customer type',
      'GST TYPE',
      'orginal taxable value',
      'Orginal tax',
      'OG Invoice Value',
      'paytype',
      'Extra Bed Charges',
      'Payment Breakdown',
    ]

    // Add header row
    const headerRow = worksheet.getRow(currentRow)
    headers.forEach((header, index) => {
      const cell = headerRow.getCell(index + 1)
      cell.value = header
      cell.font = { bold: true }
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFD9D9D9' }
      }
      cell.alignment = { vertical: 'middle', horizontal: 'center' }
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      }
    })
    headerRow.height = 20
    headerRow.commit() // Commit the header row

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
      const baseServiceAmount = Number(bill.totalAmount) - Number(bill.taxAmount || 0)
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

      const paymentBreakdown = paymentBreakdownMap.get(bill.bookingId) || { cash: 0, card: 0, upi: 0 }

      // Create multi-line breakdown text
      let breakdownText = ''
      const breakdownParts = []
      if (paymentBreakdown.cash > 0) breakdownParts.push(`Cash: ₹${paymentBreakdown.cash.toFixed(2)}`)
      if (paymentBreakdown.card > 0) breakdownParts.push(`Card: ₹${paymentBreakdown.card.toFixed(2)}`)
      if (paymentBreakdown.upi > 0) breakdownParts.push(`UPI: ₹${paymentBreakdown.upi.toFixed(2)}`)
      breakdownText = breakdownParts.join('\n')

      // Create a new row
      const newRow = worksheet.addRow([
        index + 1, // id
        formattedDate, // Invoice Date
        bill.invoiceId || 'N/A', // invoiceId
        customer.name || 'N/A',
        customerType, // Customer type
        gstType, // GST TYPE
        serviceAmountWithExtraBeds, // orginal taxable value
        taxAmount, // Orginal tax
        totalAmount, // OG Invoice Value
        payType, // paytype
        extraBedCharges, // Extra Bed Charges
        breakdownText // Payment Breakdown
      ])

      // Style the row
      newRow.eachCell((cell, colNumber) => {
        // Right align numeric columns (6,7,8,10)
        if ([7, 8, 9, 11].includes(colNumber)) {
          cell.alignment = { vertical: 'middle', horizontal: 'right', wrapText: false }
          if (typeof cell.value === 'number') {
            cell.numFmt = '#,##0.00'
          }
        } 
        // For Payment Breakdown column (colNumber 12) - enable wrap text
        else if (colNumber === 12) {
          cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
        }
        else {
          cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: false }
        }

        // Add borders
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        }
      })

      newRow.height = 45
      newRow.commit() // Commit the row
    })

    // Add totals row
    const lastDataRow = worksheet.lastRow!.number
    const totalsRow = worksheet.addRow([
      'TOTALS',
      '',
      '',
      '',
      '',
      '',
      { formula: `SUM(G${currentRow + 1}:G${lastDataRow})` },
      { formula: `SUM(H${currentRow + 1}:H${lastDataRow})` },
      { formula: `SUM(I${currentRow + 1}:I${lastDataRow})` },
      '',
      { formula: `SUM(K${currentRow + 1}:K${lastDataRow})` },
      ''
    ])

    // Style totals row
    totalsRow.font = { bold: true }
    totalsRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE6E6E6' }
    }
    totalsRow.eachCell((cell, colNumber) => {
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      }
      if ([7, 8, 9, 11].includes(colNumber)) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' }
      } else {
        cell.alignment = { vertical: 'middle', horizontal: colNumber === 1 ? 'left' : 'center' }
      }
    })

    totalsRow.commit() // Commit the totals row

    const filename = `Monthly_Report_${monthName}_${year}_${taxFilter}.xlsx`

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

    throw error
  }
})
