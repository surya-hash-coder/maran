// app/api/reports/monthly/route.ts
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

    const bookingIds = bills.map(bill => bill.bookingId)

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

    const bookingRoomMap = new Map()
    bookingRooms.forEach(room => {
      if (!bookingRoomMap.has(room.bookingId)) {
        bookingRoomMap.set(room.bookingId, [])
      }
      bookingRoomMap.get(room.bookingId).push(room)
    })

    // Transform data according to requirements
    const reportData = bills.map((bill, index) => {
      const customer = bill.booking.customer
      const payment = bill.booking.payments[0] // Get first payment
      const rooms = bookingRoomMap.get(bill.bookingId) || []

      // Calculate extra bed charges
      let totalExtraBedCharges = 0
      rooms.forEach((room: any) => {
        if (room.extraBeds > 0 && room.extraBedPrice && room.stayed) {
          totalExtraBedCharges += room.extraBeds * Number(room.extraBedPrice) * room.stayed
        }
      })
      const customerType = customer.gst_no && customer.gst_no.trim() !== '' ? 'company' : 'normal'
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
      const serviceAmount = baseServiceAmount + totalExtraBedCharges
      const taxAmount = Number(bill.taxAmount || 0)
      const totalAmount = Number(bill.totalAmount || 0) + totalExtraBedCharges

      return {
        id: index + 1,
        invoiceDate: bill.createdAt.toISOString(),
        invoiceId: bill.invoiceId || 'N/A',
        customerType,
        gstType,
        originalTaxableValue: serviceAmount,
        originalTax: taxAmount,
        ogInvoiceValue: totalAmount,
        payType,
        _debug: {
          billServiceAmount: baseServiceAmount,
          extraBedCharges: totalExtraBedCharges,
          totalRooms: rooms.length
        }
      }
    })

    return NextResponse.json(reportData, {
      headers: {
        'Cache-Control': 'no-store, max-age=0'
      }
    })
  } catch (error) {
    console.error('Error fetching monthly report:', error)

    if (error instanceof Error) {
      console.error('Error details:', {
        message: error.message,
        stack: error.stack
      })
    }

    throw error
  }
})
