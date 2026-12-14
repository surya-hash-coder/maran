import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { format } from 'date-fns'
import { toZonedTime } from 'date-fns-tz'
import path from 'path'
import fs from 'fs'
import { parseISO } from 'date-fns'
import { withLogger } from '@/libs/withlogger'
const isVercel = !!process.env.VERCEL

const loadPdfDependencies = async () => {
  if (isVercel) {
    const [puppeteerModule, chromiumModule] = await Promise.all([
      import('puppeteer-core'),
      import('@sparticuz/chromium')
    ])

    return {
      isVercel: true as const,
      puppeteer: puppeteerModule.default,
      chromium: chromiumModule.default
    }
  }

  const puppeteerModule = await import('puppeteer')
  return { isVercel: false as const, puppeteer: puppeteerModule.default }
}

// You can use your existing types/interfaces (HotelInfo, CustomerInfo, InvoiceData, etc.)
interface HotelInfo {
  name: string
  address: string
  contact: string
  gst: string
  logo?: string // Optional logo path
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
  serviceShare?: number
  priceWithService?: number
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
          services: true, // Services already have room column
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

    // Create a map to track service charges per room from the service table
    const serviceChargesPerRoom = new Map<number, number>() // key: room number, value: total service charges
    const serviceDetailsPerRoom = new Map<number, Array<{ name: string; price: number; description?: string | null }>>()

    // Process services and map them to specific rooms using the 'room' column
    booking.services.forEach(service => {
      const roomNumber = service.room // This is the room number from service table
      const servicePrice = parseFloat(service.price.toString())

      if (roomNumber) {
        // Accumulate service charges for this room
        const currentTotal = serviceChargesPerRoom.get(roomNumber) || 0
        serviceChargesPerRoom.set(roomNumber, currentTotal + servicePrice)

        // Store service details per room
        const currentServices = serviceDetailsPerRoom.get(roomNumber) || []
        currentServices.push({
          name: service.name,
          price: servicePrice
        })
        serviceDetailsPerRoom.set(roomNumber, currentServices)
      }
    })

    // Calculate total service charges
    let totalServiceCharges = 0
    const allServiceDetails: Array<{ name: string; price: number; roomNumber?: number }> = []

    serviceDetailsPerRoom.forEach((services, roomNumber) => {
      services.forEach(service => {
        totalServiceCharges += service.price
        allServiceDetails.push({
          name: service.name,
          price: service.price,
          roomNumber: roomNumber
        })
      })
    })

    // Extended room details to include service share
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
      serviceShare?: number
      priceWithService?: number
      services?: Array<{ name: string; price: number; description?: string | null }>
    }> = []

    // Process CHECKED-OUT rooms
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

      const roomNumber = parseInt(bookedRoom.room.roomNumber)
      const serviceShare = serviceChargesPerRoom.get(roomNumber) || 0
      const roomServices = serviceDetailsPerRoom.get(roomNumber) || []

      roomDetails.push({
        roomNumber: bookedRoom.room.roomNumber,
        type: bookedRoom.room.type.name,
        extrabed: bookedRoom.extraBeds,
        extrabedPrice: extraBedsTotal,
        nights: roomNights,
        price: roomTotal,
        isCheckedOut: true,
        checkInDate: format(toZonedTime(new Date(bookedRoom.checkIn), timeZone), 'dd MMM yyyy'),
        checkOutDate: format(toZonedTime(new Date(bookedRoom.checkOut), timeZone), 'dd MMM yyyy'),
        serviceShare: serviceShare,
        priceWithService: roomTotal + extraBedsTotal + serviceShare,
        services: roomServices
      })
    })

    // Process ACTIVE rooms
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

      const roomNumber = parseInt(bookedRoom.room.roomNumber)
      const serviceShare = serviceChargesPerRoom.get(roomNumber) || 0
      const roomServices = serviceDetailsPerRoom.get(roomNumber) || []

      roomDetails.push({
        roomNumber: bookedRoom.room.roomNumber,
        type: bookedRoom.room.type.name,
        nights: roomNights,
        price: roomTotal,
        extrabed: bookedRoom.extraBeds,
        extrabedPrice: extraBedsTotal,
        isCheckedOut: false,
        checkInDate: format(toZonedTime(checkInDate, timeZone), 'dd MMM yyyy'),
        checkOutDate: format(toZonedTime(plannedCheckOut, timeZone), 'dd MMM yyyy'),
        serviceShare: serviceShare,
        priceWithService: roomTotal + extraBedsTotal + serviceShare,
        services: roomServices
      })
    })

    const billTaxAmount = booking.bill?.taxAmount ? Number(booking.bill.taxAmount) : totalTax
    let totalAmount = Number(booking.bill?.totalAmount ?? 0)

    // Calculate total room charge including extra beds and services
    const totalRoomWithExtraBeds = roomCharge + extraBedCharge
    const totalWithServices = totalRoomWithExtraBeds + totalServiceCharges

    // Recalculate totalAmount if not already set correctly
    if (totalAmount === 0 || Math.abs(totalAmount - (totalWithServices + totalTax)) > 0.01) {
      totalAmount = totalWithServices + totalTax
    }

    // Calculate total paid from all payments
    const totalPaid = booking.payments.reduce((sum, payment) => {
      return sum + parseFloat(payment.amount.toString())
    }, 0)

    // Calculate total nights for display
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
        services: allServiceDetails.map(s => ({ name: s.name, price: s.price })),
        extraBeds: extraBedCharge.toFixed(2),
        tax: billTaxAmount.toFixed(2),
        tax_percentage: taxPercentageUsed?.toString() || '0',
        roomCharge: roomCharge.toFixed(2),
        total: totalAmount.toFixed(2),
        serviceCharges: totalServiceCharges,
        totalPaid: totalPaid,
        balance: (totalAmount - totalPaid).toFixed(2),
        is_igst: booking.bill?.is_igst
      }
    }

    console.log('Fetched Invoice Data:', invoiceData)
    console.log('Service Charges Total:', totalServiceCharges)
    console.log('Service Charges Per Room:', Object.fromEntries(serviceChargesPerRoom))
    console.log(
      'Room Details with Service Shares:',
      roomDetails.map(r => ({
        room: r.roomNumber,
        price: r.price,
        extraBeds: r.extrabedPrice,
        serviceShare: r.serviceShare,
        totalWithService: r.priceWithService,
        services: r.services
      }))
    )

    return invoiceData
  } catch (error) {
    console.error('Error fetching invoice data:', error)
    return null
  }
}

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

function generateHTML(invoice: InvoiceData): string {
  // Parse check-in and check-out dates
  const parseDateTime = (datetimeStr: any) => {
    const [datePart, timePart] = datetimeStr.split(' ')
    const date = parseISO(datePart)

    // Parse 24-hour time and convert to 12-hour format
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
  // Output: "14 Aug 2025, 11:45 am"
  console.log('Check-in Date:', checkIn.date, 'Time:', checkIn.time)
  console.log('Check-out Date:', checkOut.date, 'Time:', checkOut.time)

  const roomRows = invoice.bookingDetails.rooms
    .map(room => {
      const extrabedTotalPrice = room.extrabed > 0 ? room.extrabedPrice * room.nights : 0

      // Calculate taxable amount (room price + service share)
      const taxableAmount = room.price + (room.serviceShare || 0)

      // Show breakdown if services are included
      const priceBreakdown = room.serviceShare
        ? `₹${room.price.toFixed(2)} + ${room.serviceShare?.toFixed(2)} (Service)`
        : `₹${room.price.toFixed(2)}`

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
          ₹${taxableAmount.toFixed(2)}
          ${room.extrabed > 0 ? `<br/>₹${extrabedTotalPrice.toFixed(2)}` : ''}
        </td>
      </tr>
    `
    })
    .join('')

  // Get room numbers as comma-separated string
  const roomNumbers = invoice.bookingDetails.rooms.map(room => room.roomNumber).join(', ')
  // Determine balance color
  const balanceAmount = parseFloat(invoice.charges.balance)
  const logoPath = path.join(process.cwd(), 'public', 'images', 'maran_logo_invoice.png')
  const logoBase64 = fs.readFileSync(logoPath, { encoding: 'base64' })
  const logoSrc = `data:image/png;base64,${logoBase64}`
  // Calculate tax per night based on total nights
  const serviceTotal = invoice.charges.serviceCharges ?? 0
  const totalTax = parseFloat(invoice.charges.tax) + serviceTotal * (parseFloat(invoice.charges.tax_percentage) / 100)
  const cgstAmount = (totalTax / 2).toFixed(2)
  const sgstAmount = (totalTax / 2).toFixed(2)

  // Safe calculation with fallback values
  const roomCharge = parseFloat(invoice.charges.roomCharge || '0')
  const serviceCharges = parseFloat((invoice.charges.serviceCharges as any) || '0')

  const grandTotal = roomCharge + serviceCharges + totalTax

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
    <title>Intelixent Invoice</title>
    <meta name="author" content="Intelixent" />
    <style type="text/css">
        @font-face {
            font-family: 'OpenSans-Regular';
            font-style: normal;
            font-weight: normal;
            src: url({{ asset('fonts/OpenSans-Regular.ttf')
        }
        }) format('truetype');
        }

        @font-face {
            font-family: 'OpenSans-Bold';
            font-style: normal;
            font-weight: 700;
            src: url({{ asset('fonts/OpenSans-Bold.ttf')
        }
        }) format('truetype');
        }
        @page {
            size: 21cm 29.7cm;
            margin: 0mm;
        }
        * {
            font-family: OpenSans-Regular;
            font-size: 11px;
        }
        body {
            font-family: OpenSans-Bold;
            color: #000;
            width: 750px;
        }
        .invoice-container {
            border: 2px solid #000;
            margin: 10px;
            padding: 0;
            width: 726px;
        }
        /* Header section */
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
        
        .invoice-title {
            text-align: center;
            font-weight: bold;
            font-size: 18px;
            margin-bottom: 5px;
        }
        
        .company-name {
            font-size: 20px;
            font-weight: bold;
            text-align: center;
            margin-bottom: 5px;
        }
        
        .company-address {
            font-size: 14px;
            text-align: center;
            line-height: 1.4;
        }
        .table {
            width: 100%;
            border-collapse: collapse;
        }
        .logo_table tr>td {
            padding: 0px 10px;
        }
          .customer-details {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          border: 1px solid #000;
          border-bottom: 0;
          padding: 12px;
          font-size: 16px;
          line-height: 1.5;
        }
        .detail-row {
          display: flex;
          white-space: pre; /* Preserves spacing */
        }
        .detail-label {
          width: 120px; /* Fixed width for labels */
          text-align: left; /* Right-align labels */
          padding-right: 5px; /* Space before colon */
        }
        .colon {
          width: 10px; /* Fixed width for colon */
          text-align: center; /* Center the colon */
        }
        .detail-value {
          padding-left: 8px; /* Space after colon */
        }
        .table td,
        .table th {
            padding: 4px;
            border: 1px solid #000;
            font-size: 11px;
        }
        .table th {
            background-color: #F0F0F0;
            font-weight: bold;
        }
        .total_table td {
            font-size: 12px;
            font-weight: bold;
        }
        .desc_table td {
            font-size: 10px;
            padding: 2px;
        }
        .company_name {
            font-size: 16px;
            font-weight: bold;
        }
        .cus_title {
            font-size: 14px;
            font-weight: bold;
            text-decoration: underline;
        }
        .cus_name {
            font-size: 12px;
            font-weight: bold;
            color: #000;
        }
        .invno_table td {
            font-size: 11px;
        }
        .invno_table td {
            border: none;
            /* border-left: 1px solid #000;
            border-right: 1px solid #000;   */
        }
        .line_total_table td {
            font-size: 10px;
            font-weight: bold;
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
        .no-border {
            border: none;
        }
        .eoe {
            font-weight: bold;
            text-align: right;
        }

        .computer-generated {
            text-align: center;
            margin-top: 5px;
            font-size: 10px;
        }

        /* Item Design */

        .item_table {
            width: 100%;
            border-collapse: collapse;
            /* border: 1px solid #000; */
        }

        .item_table th {
            border: 1px solid #000;
            background-color: #F0F0F0;
            font-weight: bold;
            padding: 0px;
        }

        .item_table td {
            padding: 0px;
            border: none;
            /* border: 1px solid #000; */
            border-left: 1px solid #000;
            border-right: 1px solid #000;
            font-size: 13px;
        }
        .item_table thead,
        .item_table tfoot {
            display: table;
            width: 100%;
            table-layout: fixed;
        }

        .item_table tbody {
            /* display: block; */
            display: flex;
            flex-direction: column;
            height: 340px !important;
            /* overflow-y: auto; */
            width: 100%;
        }

        .item_table tbody tr {
            display: table;
            width: 100%;
            table-layout: fixed;
        }

        .item_table tbody tr td {
            height: 10px;
        }

        .item_table tfoot {
            border-top: 1px solid #000;
        }
        .item_table .filler-row td {
            /* border: none; */
            /* height: 100% !important; */
        }
        .item_table .filler-row {
            flex-grow: 1;
        }
        .item_table .filler-row td {
            /* border: none; */

        }
        .item_table th:nth-child(1),
        .item_table td:nth-child(1) {
            width: 15%;
        }
        .item_table th:nth-child(2),
        .item_table td:nth-child(2) {
            width: 15%;
        }
        .item_table th:nth-child(3),
        .item_table td:nth-child(3) {
            width: 40%;
        }
        .item_table th:nth-child(4),
        .item_table td:nth-child(4) {
            width: 15%;
        }
        .item_table th:nth-child(5),
        .item_table td:nth-child(5) {
            width: 10%;
        }
        .item_table th:nth-child(6),
        .item_table td:nth-child(6) {
            width: 5%;
        }
        .item_table th:nth-child(7),
        .item_table td:nth-child(7) {
            width: 20%;
        }
        .text-right {
            text-align: right;
        }
        .bold_text {
            font-weight: bold;
        }
        .hsn_table td,
        .hsn_table th {
            padding: 0px 3px;
        }
        @media print {
            /* .item_table {
                page-break-inside: auto;
            }
            .item_table tr {
                page-break-inside: avoid;
                page-break-after: auto;
            } */
        }
        /* .total-row td {
            border-top: 1px solid #000;
            border-bottom: 1px solid #000;
        } */
        .border-margin {
            /* padding: 10px 10px 10px 10px;
            border: 1px solid #000; */
        }

        .company-customer-details td {
            padding: 2px;
        }
    </style>
</head>

<body>
  <div class="invoice-container">
        <div class="content-wrapper">
   <div class="header-section">
  <table class="logo-table" style="width: 100%; table-layout: fixed; border-collapse: collapse;">
    <tr>
      <td width="20%" style="text-align: left; vertical-align: top; padding-right: 10px;">
        <img src="${logoSrc}" style="max-height: 85px; max-width: 100%; display: block;">
      </td>
      <td width="60%" style="text-align: center; vertical-align: middle; word-wrap: break-word;">
        <div class="company-name" style="font-size: 18px; font-weight: bold; margin-bottom: 5px;">
          ${invoice.hotelInfo.name}
        </div>
       <div class="company-address" style="font-size: 12px; line-height: 1.4; max-width: 300px; margin: 0 auto;">
  ${invoice.hotelInfo.address}<br/>
  ${parseInt(invoice.charges.tax) > 0 ? `GSTIN: ${invoice.hotelInfo.gst}<br/>` : ''}
  Contact: +91 ${invoice.hotelInfo.contact}
</div>
      </td>
      <td width="20%" style="text-align: right; vertical-align: top;">
        <!-- Optional right side content -->
      </td>
    </tr>
  </table>
</div>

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
    <div class="border-margin">
        <table class="item_table" border="1">
            <thead>
                <tr>
                  <th style="font-size: 16px; font-weight: bold; padding: 4px 2px 0 0;">Room</th>
                  <th style="font-size: 16px; font-weight: bold; padding: 4px 2px 0 0;">HSN/SAC</th>
                  <th style="font-size: 16px; font-weight: bold; padding: 4px 2px 0 0;">Particulars</th>
                  <th style="font-size: 16px; font-weight: bold; padding: 4px 2px 0 0;">Taxable Amount</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    ${roomRows}
                </tr>
                <tr>
                    ${taxRows}
                </tr>
                <tr>
                    <td colspan="1">&nbsp;</td>
                    <td colspan="1">&nbsp;</td>
                    <td colspan="1">&nbsp;</td>
                    <td colspan="1" style="padding: 0 2px 0 0;">&nbsp;</td>
                </tr>
                <tr class="filler-row">
                    <td>&nbsp;</td>
                    <td>&nbsp;</td>
                    <td>&nbsp;</td>
                    <td style="padding: 0 2px 0 0;">&nbsp;</td>
                </tr>
            </tbody>
            <tfoot>
                <tr class="total-row">
                    <td colspan="1" align="right"></td>
                    <td colspan="1" align="right"></td>
                    <td colspan="1" align="right"><b>Total (Including Tax)</b>&nbsp;</td>
                    <td align="right" class="bold_text" style="font-size:18px ; padding: 0 2px 0 0;">₹${grandTotal}&nbsp;</td>
                </tr>
                <tfoot>
        </table>
       <table class="table total_table" border="1" style="font-size: 14px;">
    <tr>
        <td width="100%" align="left">
            <div class="amount-row" style="font-size: 14px;">
                <div class="amount-words" style="font-size: 14px;">
                    Amount Chargeable (in Words)
                </div>
                <div class="eoe" style="font-size: 14px;">
                    ${amountToWords(grandTotal)}
                </div>
            </div>
            <span class="bold_text"></span><br />
        </td>
    </tr>
</table>
<div style=" padding: 1rem; margin-bottom: 0.5rem; font-size: 14px;">
    <h4 style="font-weight: bold; margin-bottom: 0.5rem; font-size: 16px;">Terms & Conditions</h4>
    <ul style="list-style-type: disc; list-style-position: inside; column-count: 2; column-gap: 1rem; padding: 0; margin: 0; font-size: 14px;">
        <li>Check-out time 24 hours</li>
        <li>GST as applicable</li>
        <li>Tariff subject to change without prior notice</li>
        <li>Please return room keys at the time of checkout</li>
    </ul>
</div>

<!-- Signatures -->
<div style="display: flex; justify-content: space-between; margin-top: 1rem; font-size: 14px;">
    <div style="text-align: center;">
        <div style="border-top: 1px solid #000; width: 10rem; margin-left: auto; margin-right: auto;"></div>
        <p style="font-size: 14px;">Guest Signature</p>
    </div>
    <div style="text-align: center;">
        <div style="border-top: 1px solid #000; width: 10rem; margin-left: auto; margin-right: auto;"></div>
        <p style="font-size: 14px;">Authorized Signature</p>
    </div>
</div>
</div>
  </div>
  </div>
<!-- Footer -->
<div style="text-align: center; margin-top: 0.5rem; font-size: 14px;">
    <p style="margin-top: 0.25rem; font-weight: bold; font-size: 15px;">"Thank You, Visit Again"</p>
</div>

<div class="computer-generated" style="font-size: 13px;">
    This is a computer Generated Invoice.
</div>

</body>
</html>

  `
}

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
    // return NextResponse.json({ data: invoice }, { status: 200 })
    const htmlContent = generateHTML(invoice)
    const pdfDependencies = await loadPdfDependencies()
    let browser
    if (pdfDependencies.isVercel) {
      browser = await pdfDependencies.puppeteer.launch({
        args: [...pdfDependencies.chromium.args, '--no-sandbox', '--disable-setuid-sandbox'],
        executablePath: await pdfDependencies.chromium.executablePath(),
        headless: true
      })
    } else {
      browser = await pdfDependencies.puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      })
    }

    const page = await browser.newPage()
    await page.setContent(htmlContent, { waitUntil: 'load' })

    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '40px', bottom: '60px', left: '40px', right: '40px' }
    })

    const formattedInvoiceId = invoice.invoiceid.replace(/[\\/:*?"<>|/]/g, '-')
    const pdfArrayBuffer = new ArrayBuffer(pdfBuffer.byteLength)
    new Uint8Array(pdfArrayBuffer).set(pdfBuffer)

    await browser.close()

    return new NextResponse(pdfArrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${formattedInvoiceId}.pdf"`
      }
    })
  } catch (err) {
    console.error('Error generating invoice PDF:', err)
    throw err
  }
})
