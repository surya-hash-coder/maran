import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { format } from 'date-fns'
import { toZonedTime } from 'date-fns-tz'
import path from 'path'
import fs from 'fs'
import { parseISO } from 'date-fns'
import { withLogger } from '@/libs/withlogger'

// Types
interface HotelInfo {
  name: string
  address: string
  contact: string
  gst: string
  logo?: string
}

interface CustomerInfo {
  name: string
  phone: string
  company: string
  gst: string
  address: string
}

interface RoomCharge {
  roomNumber: string
  type: string
  extrabed: number
  extrabedPrice: number
  nights: number
  price: number
}

interface ServiceCharge {
  name: string
  price: number
}

interface InvoiceData {
  hotelInfo: HotelInfo
  customer: CustomerInfo
  invoideate: Date
  bookingDetails: {
    checkIn: string
    checkOut: string
    totalNights: number
    rooms: RoomCharge[]
    roomsSummary?: {
      total: number
      checkedOut: number
      active: number
    }
  }
  charges: {
    services: ServiceCharge[]
    extraBeds: string
    tax: string
    roomCharge?: string
    tax_percentage: string
    total: string
    totalPaid: number
    balance: string
    is_igst?: boolean | null
    serviceCharges?: number
  }
  invoiceid: string
}

// Fetch Invoice Data Function
const fetchInvoiceData = async (bookingId: string): Promise<InvoiceData | null> => {
  try {
    const parsedBookingId = parseInt(bookingId)
    const timeZone = 'Asia/Kolkata'

    const [booking, hotelInfo] = await Promise.all([
      prisma.booking.findUnique({
        where: { id: parsedBookingId },
        include: {
          bookedRooms: {
            include: {
              room: {
                include: {
                  type: true,
                  floor: true
                }
              }
            }
          },
          customer: true,
          user: true,
          services: true,
          payments: true,
          bill: {
            include: {
              payments: true
            }
          }
        }
      }),
      prisma.hotel_info.findFirst()
    ])

    if (!booking || !hotelInfo) {
      return null
    }

    // Separate checked-out and active rooms
    const checkedOutRooms = booking.bookedRooms.filter(room => room.isCheckedOut)
    const activeRooms = booking.bookedRooms.filter(room => !room.isCheckedOut)

    // Calculate earliest check-in and latest check-out from ALL rooms
    let earliestCheckIn = new Date()
    let latestCheckOut = new Date()

    if (booking.bookedRooms.length > 0) {
      earliestCheckIn = new Date(Math.min(...booking.bookedRooms.map(r => new Date(r.checkIn).getTime())))

      // For latest checkout, use actual checkout for checked-out rooms, planned checkout for active rooms
      const allCheckouts = booking.bookedRooms.map(r => {
        if (r.isCheckedOut && r.checkOut) {
          return new Date(r.checkOut).getTime()
        }
        return new Date(r.checkOut).getTime()
      })
      latestCheckOut = new Date(Math.max(...allCheckouts))
    }

    let roomCharge = 0
    let totalTax = 0
    let extraBedCharge = 0
    let taxPercentageUsed = 0

    const roomDetails: Array<{
      roomNumber: string
      type: string
      nights: number
      price: number
      extrabed: number
      extrabedPrice: number
      isCheckedOut?: boolean
      checkInDate?: string
      checkOutDate?: string
    }> = []

    // Process CHECKED-OUT rooms first (use their actual stayed days and stored values)
    checkedOutRooms.forEach(bookedRoom => {
      const roomPrice = parseFloat(bookedRoom.bookedPrice.toString())
      const roomTaxAmount = parseFloat(bookedRoom.tax?.toString() || '0')
      const roomNights = bookedRoom.stayed || 1

      if (bookedRoom.tax_percentage) {
        taxPercentageUsed = parseFloat(bookedRoom.tax_percentage.toString())
      }

      const roomTotal = roomPrice * roomNights
      const extraBedsTotal =
        (bookedRoom.extraBeds || 0) * parseFloat((bookedRoom.extraBedPrice || 0).toString()) * roomNights
      const roomTotalTax = roomTaxAmount * roomNights

      roomCharge += roomTotal
      totalTax += roomTotalTax
      extraBedCharge += extraBedsTotal

      roomDetails.push({
        roomNumber: bookedRoom.room.roomNumber,
        type: bookedRoom.room.type.name,
        extrabed: bookedRoom.extraBeds,
        extrabedPrice: extraBedsTotal,
        nights: roomNights,
        price: roomTotal,
        isCheckedOut: true,
        checkInDate: format(toZonedTime(new Date(bookedRoom.checkIn), timeZone), 'dd MMM yyyy'),
        checkOutDate: format(toZonedTime(new Date(bookedRoom.checkOut), timeZone), 'dd MMM yyyy')
      })
    })

    // Process ACTIVE rooms (calculate projected charges)
    activeRooms.forEach(bookedRoom => {
      const roomPrice = parseFloat(bookedRoom.bookedPrice.toString())

      const checkInDate = new Date(bookedRoom.checkIn)
      const plannedCheckOut = new Date(bookedRoom.checkOut)
      const roomNights = Math.max(
        1,
        Math.ceil((plannedCheckOut.getTime() - checkInDate.getTime()) / (1000 * 3600 * 24))
      )

      if (bookedRoom.tax_percentage) {
        taxPercentageUsed = parseFloat(bookedRoom.tax_percentage.toString())
      }

      const roomTotal = roomPrice * roomNights
      const extraBedsTotal =
        (bookedRoom.extraBeds || 0) * parseFloat((bookedRoom.extraBedPrice || 0).toString()) * roomNights
      const roomTaxPerNight = parseFloat(bookedRoom.tax?.toString() || '0')
      const roomTotalTax = roomTaxPerNight * roomNights

      roomCharge += roomTotal
      totalTax += roomTotalTax
      extraBedCharge += extraBedsTotal

      roomDetails.push({
        roomNumber: bookedRoom.room.roomNumber,
        type: bookedRoom.room.type.name,
        nights: roomNights,
        price: roomTotal,
        extrabed: bookedRoom.extraBeds,
        extrabedPrice: extraBedsTotal,
        isCheckedOut: false,
        checkInDate: format(toZonedTime(checkInDate, timeZone), 'dd MMM yyyy'),
        checkOutDate: format(toZonedTime(plannedCheckOut, timeZone), 'dd MMM yyyy')
      })
    })

    // Service charges
    const serviceDetails = booking.services.map(service => ({
      name: service.name,
      price: parseFloat(service.price.toString())
    }))
    const billTaxAmount = booking.bill?.taxAmount ? Number(booking.bill.taxAmount) : totalTax
    const serviceCharges = Number(booking.bill?.serviceAmount ?? 0)
    const totalAmount = Number(booking.bill?.totalAmount ?? 0)

    // Calculate total paid from all payments
    const totalPaid = booking.payments.reduce((sum, payment) => {
      return sum + parseFloat(payment.amount.toString())
    }, 0)

    // Calculate total nights
    const totalNights = Math.ceil((latestCheckOut.getTime() - earliestCheckIn.getTime()) / (1000 * 3600 * 24))

    const invoiceData: InvoiceData = {
      invoiceid: booking.bill?.invoiceId || `INV-${booking.id}`,
      invoideate: booking.bill?.createdAt || new Date(),
      hotelInfo: {
        name: hotelInfo.name,
        address: hotelInfo.address,
        contact: hotelInfo.contact,
        logo: hotelInfo.logo || '',
        gst: hotelInfo.gst
      },
      customer: {
        name: booking.customer.name,
        company: booking.customer.companyName || '',
        phone: booking.customer.phoneNumber || '',
        gst: booking.customer.gst_no || '',
        address: booking.customer.address || ''
      },
      bookingDetails: {
        checkIn: format(toZonedTime(earliestCheckIn, timeZone), 'yyyy-MM-dd HH:mm a'),
        checkOut: format(toZonedTime(latestCheckOut, timeZone), 'yyyy-MM-dd HH:mm a'),
        rooms: roomDetails,
        totalNights: totalNights,
        roomsSummary: {
          total: booking.bookedRooms.length,
          checkedOut: checkedOutRooms.length,
          active: activeRooms.length
        }
      },
      charges: {
        services: serviceDetails,
        extraBeds: extraBedCharge.toFixed(2),
        tax: billTaxAmount.toFixed(2),
        tax_percentage: taxPercentageUsed?.toString() || '0',
        roomCharge: roomCharge.toFixed(2),
        total: totalAmount.toFixed(2),
        serviceCharges,
        totalPaid: totalPaid,
        balance: (totalAmount - totalPaid).toFixed(2),
        is_igst: booking.bill?.is_igst
      }
    }

    return invoiceData
  } catch (error) {
    console.error('Error fetching invoice data:', error)
    return null
  }
}

// Amount to Words Function
function amountToWords(amount: any): string {
  if (isNaN(amount)) return 'Zero Rupees Only'
  if (amount === 0) return 'Zero Rupees Only'

  const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
  const teens = [
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen'
  ]
  const tens = ['', 'Ten', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

  function convertLessThanOneThousand(num: number): string {
    if (num === 0) return ''
    let result = ''

    if (num >= 100) {
      result += units[Math.floor(num / 100)] + ' Hundred '
      num %= 100
    }

    if (num >= 20) {
      result += tens[Math.floor(num / 10)] + ' '
      num %= 10
    } else if (num >= 10) {
      result += teens[num - 10] + ' '
      num = 0
    }

    if (num > 0) {
      result += units[num] + ' '
    }

    return result.trim()
  }

  function convert(num: number): string {
    if (num === 0) return 'Zero'

    let result = ''
    const crore = Math.floor(num / 10000000)
    num %= 10000000
    const lakh = Math.floor(num / 100000)
    num %= 100000
    const thousand = Math.floor(num / 1000)
    num %= 1000
    const hundred = Math.floor(num / 100)
    num %= 100

    if (crore > 0) {
      result += convertLessThanOneThousand(crore) + ' Crore '
    }
    if (lakh > 0) {
      result += convertLessThanOneThousand(lakh) + ' Lakh '
    }
    if (thousand > 0) {
      result += convertLessThanOneThousand(thousand) + ' Thousand '
    }
    if (hundred > 0) {
      result += convertLessThanOneThousand(hundred) + ' Hundred '
    }
    if (num > 0) {
      result += convertLessThanOneThousand(num)
    }

    return result.trim()
  }

  const rupees = Math.floor(amount)
  const paise = Math.round((amount - rupees) * 100)

  let words = convert(rupees)
  if (words === '') words = 'Zero'
  words += ' Rupee' + (rupees === 1 ? '' : 's')

  if (paise > 0) {
    words += ' and ' + convert(paise) + ' Paise' + (paise === 1 ? '' : 's')
  }

  return words + ' Only'
}

// Generate HTML Function
function generateHTML(invoice: InvoiceData): string {
  // Parse check-in and check-out dates
  const parseDateTime = (datetimeStr: any) => {
    const [datePart, timePart] = datetimeStr.split(' ')
    const date = parseISO(datePart)
    const [hours, minutes] = timePart.split(':')
    const hourNum = parseInt(hours, 10)
    const period = hourNum >= 12 ? 'PM' : 'AM'
    const hour12 = hourNum % 12 || 12

    return {
      date: format(date, 'dd-MM-yyyy'),
      time: `${hour12}:${minutes} ${period}`
    }
  }

  const checkIn = parseDateTime(invoice.bookingDetails.checkIn)
  const checkOut = parseDateTime(invoice.bookingDetails.checkOut)

  const formatInvoiceDate = (dateString: string | number | Date) => {
    try {
      if (typeof window !== 'undefined') {
        const date = new Date(dateString)
        return date.toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        })
      }
      return format(new Date(dateString), 'dd MMM yyyy')
    } catch (error) {
      console.error('Date formatting error:', error)
      return dateString
    }
  }

  const roomRows = invoice.bookingDetails.rooms
    .map(room => {
      const extrabedTotalPrice = room.extrabed > 0 ? room.extrabedPrice * room.nights : 0

      return `
      <tr>
        <td class="bold_text" style="padding: 10px 0 0 0;" align="center">
          ${room.roomNumber}
        </td>
        <td class="bold_text" align="center" style="padding: 10px 0 0 0;">
          996311
        </td>
        <td align="center" style="padding: 10px 0 0 0;">
          ${room.type} (${room.nights} night${room.nights > 1 ? 's' : ''})
          ${room.extrabed > 0 ? `<br/>Extra Bed (${room.extrabed}) x ${room.nights} night${room.nights > 1 ? 's' : ''}` : ''}
        </td>
        <td class="bold_text" align="right" style="padding: 10px 2px 0 0;">
          ₹${room.price.toFixed(2)}
          ${room.extrabed > 0 ? `<br/>₹${extrabedTotalPrice.toFixed(2)}` : ''}
        </td>
      </tr>
    `
    })
    .join('')

  // Load logo
  const logoPath = path.join(process.cwd(), 'public', 'images', 'maran_logo_invoice.png')
  let logoSrc = ''
  try {
    const logoBase64 = fs.readFileSync(logoPath, { encoding: 'base64' })
    logoSrc = `data:image/png;base64,${logoBase64}`
  } catch (error) {
    console.error('Logo not found:', error)
    logoSrc = ''
  }

  // Calculate totals
  const totalTax = parseFloat(invoice.charges.tax)
  const cgstAmount = (totalTax / 2).toFixed(2)
  const sgstAmount = (totalTax / 2).toFixed(2)

  const serviceTotal = invoice.charges.serviceCharges ?? 0
  const grandTotal = parseFloat(invoice.charges.total) - serviceTotal

  const isIGST = invoice.customer?.gst && !invoice.customer.gst.startsWith('33')
  const taxRows = isIGST
    ? `
  <tr>
    <td class="bold_text" style="padding: 10px 0 0 0;" align="center"></td>
    <td class="bold_text" align="center" style="padding: 10px 0 0 0;"></td>
    <td align="center" style="padding: 10px 0 0 0;">${parseInt(invoice.charges.tax) > 0 ? `IGST (${invoice.charges.tax_percentage}%)` : ''}</td>
    <td class="bold_text" align="right" style="padding: 10px 2px 0 0;">${parseInt(invoice.charges.tax) > 0 ? `₹${totalTax.toFixed(2)}` : ''}</td>
  </tr>
`
    : `
  <tr>
    <td class="bold_text" style="padding: 10px 0 0 0;" align="center"></td>
    <td class="bold_text" align="center" style="padding: 10px 0 0 0;"></td>
    <td align="center" style="padding: 10px 0 0 0;">${parseInt(invoice.charges.tax) > 0 ? `CGST (${parseInt(invoice.charges.tax_percentage) / 2}%)` : ''}</td>
    <td class="bold_text" align="right" style="padding: 10px 2px 0 0;">${parseInt(invoice.charges.tax) > 0 ? `₹${cgstAmount}` : ''}</td>
  </tr>
  <tr>
    <td class="bold_text" style="padding: 10px 0 0 0;" align="center"></td>
    <td class="bold_text" align="center" style="padding: 10px 0 0 0;"></td>
    <td align="center" style="padding: 10px 0 0 0;">${parseInt(invoice.charges.tax) > 0 ? `SGST (${parseInt(invoice.charges.tax_percentage) / 2}%)` : ''}</td>
    <td class="bold_text" align="right" style="padding: 10px 2px 0 0;">${parseInt(invoice.charges.tax) > 0 ? `₹${sgstAmount}` : ''}</td>
  </tr>
`

  return `
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
    <title>Invoice - ${invoice.invoiceid}</title>
    <meta name="author" content="Intelixent" />
    <style type="text/css">
        @page {
            size: 21cm 29.7cm;
            margin: 0mm;
        }
        * {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 11px;
        }
        body {
            color: #000;
            width: 750px;
            margin: 0 auto;
        }
        .invoice-container {
            border: 2px solid #000;
            margin: 10px;
            padding: 0;
            width: 726px;
        }
        .header-section {
            margin-bottom: 15px;
        }
        .logo-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
        }
        .logo-table td {
            padding: 10px;
            border: none;
            vertical-align: middle;
        }
        .company-name {
            font-size: 20px;
            font-weight: bold;
            text-align: center;
            margin-bottom: 5px;
        }
        .company-address {
            font-size: 12px;
            text-align: center;
            line-height: 1.4;
        }
        .customer-details {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            border: 1px solid #000;
            border-bottom: 0;
            padding: 12px;
            font-size: 14px;
            line-height: 1.8;
        }
        .detail-row {
            display: flex;
            white-space: pre;
        }
        .detail-label {
            width: 120px;
            text-align: left;
            padding-right: 5px;
        }
        .colon {
            width: 10px;
            text-align: center;
        }
        .detail-value {
            padding-left: 8px;
        }
        .item_table {
            width: 100%;
            border-collapse: collapse;
        }
        .item_table th {
            border: 1px solid #000;
            background-color: #F0F0F0;
            font-weight: bold;
            padding: 4px;
            font-size: 14px;
        }
        .item_table td {
            padding: 6px 4px;
            border: 1px solid #000;
            font-size: 13px;
        }
        .item_table th:nth-child(1),
        .item_table td:nth-child(1) {
            width: 15%;
            text-align: center;
        }
        .item_table th:nth-child(2),
        .item_table td:nth-child(2) {
            width: 15%;
            text-align: center;
        }
        .item_table th:nth-child(3),
        .item_table td:nth-child(3) {
            width: 40%;
            text-align: center;
        }
        .item_table th:nth-child(4),
        .item_table td:nth-child(4) {
            width: 30%;
            text-align: right;
        }
        .total_table td {
            font-size: 14px;
            font-weight: bold;
            padding: 8px;
        }
        .bold_text {
            font-weight: bold;
        }
        .text-right {
            text-align: right;
        }
        .computer-generated {
            text-align: center;
            margin-top: 5px;
            font-size: 12px;
        }
        .amount-row {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
        }
        .amount-words {
            font-weight: bold;
            margin-top: 5px;
            margin-bottom: 10px;
        }
        .eoe {
            font-weight: bold;
            text-align: right;
        }
        @media print {
            body { width: 100%; }
            .invoice-container { width: 100%; }
        }
    </style>
</head>
<body>
    <div class="invoice-container">
        <div class="content-wrapper">
            <!-- Header -->
            <div class="header-section">
                <table class="logo-table" style="width: 100%; table-layout: fixed; border-collapse: collapse;">
                    <tr>
                        <td width="20%" style="text-align: left; vertical-align: top; padding-right: 10px;">
                            ${logoSrc ? `<img src="${logoSrc}" style="max-height: 85px; max-width: 100%; display: block;">` : ''}
                        </td>
                        <td width="60%" style="text-align: center; vertical-align: middle; word-wrap: break-word;">
                            <div class="company-name">${invoice.hotelInfo.name}</div>
                            <div class="company-address">
                                ${invoice.hotelInfo.address}<br/>
                                ${parseInt(invoice.charges.tax) > 0 ? `GSTIN: ${invoice.hotelInfo.gst}<br/>` : ''}
                                Contact: +91 ${invoice.hotelInfo.contact}
                            </div>
                        </td>
                        <td width="20%" style="text-align: right; vertical-align: top;"></td>
                    </tr>
                </table>
            </div>

            <!-- Customer Details -->
            <div class="customer-details">
                <div class="detail-column">
                    <div class="detail-row">
                        <span class="detail-label">Name</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${invoice.customer?.name?.toUpperCase()}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Company</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${invoice.customer?.company || 'N/A'}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">GST No</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${invoice.customer?.gst || '-'}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Arrival Date</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${checkIn.date}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Departure Date</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${checkOut.date}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Nights</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${invoice.bookingDetails?.totalNights}</span>
                    </div>
                </div>
                <div class="detail-column">
                    <div class="detail-row">
                        <span class="detail-label">Invoice Date</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${formatInvoiceDate(invoice.invoideate)}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Bill No</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${invoice.invoiceid}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Phone</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${invoice.customer?.phone}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Arrival Time</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${checkIn.time}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Departure Time</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${checkOut.time}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Rooms</span>
                        <span class="colon">:</span>
                        <span class="detail-value">${invoice.bookingDetails?.rooms?.map(room => room.roomNumber).join(', ')}</span>
                    </div>
                </div>
            </div>

            <!-- Items Table -->
            <div style="padding: 0 4px;">
                <table class="item_table" border="1">
                    <thead>
                        <tr>
                            <th style="font-size: 14px;">Room</th>
                            <th style="font-size: 14px;">HSN/SAC</th>
                            <th style="font-size: 14px;">Particulars</th>
                            <th style="font-size: 14px;">Taxable Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${roomRows}
                        ${taxRows}
                    </tbody>
                    <tfoot>
                        <tr class="total-row">
                            <td colspan="3" align="right"><b>Total (Including Tax)</b></td>
                            <td align="right" class="bold_text" style="font-size:18px; padding: 8px 4px;">₹${grandTotal}</td>
                        </tr>
                    </tfoot>
                </table>

                <!-- Amount in Words -->
                <table class="table total_table" border="1" style="font-size: 14px; width: 100%; margin-top: 2px;">
                    <tr>
                        <td width="100%" align="left" style="padding: 8px;">
                            <div class="amount-row">
                                <div class="amount-words" style="font-size: 14px;">
                                    Amount Chargeable (in Words)
                                </div>
                                <div class="eoe" style="font-size: 14px;">
                                    ${amountToWords(grandTotal)}
                                </div>
                            </div>
                        </td>
                    </tr>
                </table>

                <!-- Payment Details -->
                <div style="padding: 12px;">
                    <div style="display: flex; gap: 20px;">
                        <div>
                            <span style="font-weight: 500; font-size: 14px;">Amount Paid:</span>
                            <span style="font-size: 14px;">₹${Math.min(invoice.charges.totalPaid, grandTotal)}</span>
                        </div>
                        <div>
                            <span style="font-weight: 700; font-size: 14px;">Balance Due:</span>
                            <span style="color: #ef4444; font-size: 14px;">₹${Math.max(0, grandTotal - invoice.charges.totalPaid)}</span>
                        </div>
                    </div>
                </div>

                <!-- Terms & Conditions -->
                <div style="padding: 12px; margin-bottom: 0.5rem;">
                    <h4 style="font-weight: bold; margin-bottom: 0.5rem; font-size: 16px;">Terms & Conditions</h4>
                    <ul style="list-style-type: disc; list-style-position: inside; padding: 0; margin: 0; font-size: 14px;">
                        <li>Check-out time 24 hours</li>
                        <li>GST as applicable</li>
                        <li>Tariff subject to change without prior notice</li>
                        <li>Please return room keys at the time of checkout</li>
                    </ul>
                </div>

                <!-- Signatures -->
                <div style="display: flex; justify-content: space-between; margin-top: 1rem; padding: 0 12px 12px 12px;">
                    <div style="text-align: center;">
                        <div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div>
                        <p style="font-size: 14px; margin-top: 8px;">Guest Signature</p>
                    </div>
                    <div style="text-align: center;">
                        <div style="border-top: 1px solid #000; width: 150px; margin: 0 auto;"></div>
                        <p style="font-size: 14px; margin-top: 8px;">Authorized Signature</p>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Footer -->
    <div style="text-align: center; margin-top: 10px;">
        <p style="font-weight: bold; font-size: 15px;">"Thank You, Visit Again"</p>
        <div class="computer-generated">This is a computer generated invoice.</div>
    </div>
</body>
</html>
  `
}

// POST Handler
export const POST = withLogger(async (req: NextRequest) => {
  try {
    const { bookingId } = await req.json()

    if (!bookingId) {
      return NextResponse.json({ error: 'Booking ID is required' }, { status: 400 })
    }

    const invoice = await fetchInvoiceData(bookingId)
    if (!invoice) {
      return NextResponse.json({ error: 'Invoice data not found' }, { status: 404 })
    }

    const htmlContent = generateHTML(invoice)

    // Return HTML instead of PDF
    return new NextResponse(htmlContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `inline; filename="${invoice.invoiceid}.html"`
      }
    })
  } catch (err) {
    console.error('Error generating invoice HTML:', err)
    return NextResponse.json(
      { error: 'Failed to generate invoice HTML' },
      { status: 500 }
    )
  }
})
