// app/api/reports/bookings/route.ts
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const customerId = searchParams.get('customerId')
    const roomId = searchParams.get('roomId')
    const bookedById = searchParams.get('bookedById')
    function toISTStart(d: string) {
      return new Date(`${d}T00:00:00.000+05:30`)
    }
    function toISTEnd(d: string) {
      return new Date(`${d}T23:59:59.999+05:30`)
    }
    console.log(
      'Bookings report filters:',
      toISTStart(startDate || ''),
      toISTStart(endDate || ''),
      customerId,
      roomId,
      bookedById
    )

    const whereClause: any = {
      bookingstatus: { not: 3 },
      status: true
    }

    if (startDate && endDate) {
      whereClause.date = {
        gte: toISTStart(startDate),
        lte: toISTEnd(endDate)
      }
    }

    if (customerId) {
      whereClause.customerId = parseInt(customerId)
    }

    if (bookedById) {
      whereClause.bookedById = parseInt(bookedById)
    }

    if (roomId) {
      whereClause.bookedRooms = {
        some: {
          roomId: parseInt(roomId)
        }
      }
    }

    const bookings = await prisma.booking.findMany({
      where: whereClause,
      include: {
        customer: { select: { id: true, name: true, phoneNumber: true } },
        bookedBy: { select: { id: true, name: true } },
        bill: { select: { totalAmount: true } },
        bookedRooms: {
          select: {
            room: {
              select: {
                id: true,
                roomNumber: true,
                type: { select: { name: true } }
              }
            }
          }
        },
        payments: {
          where: { status: true },
          select: { amount: true, date: true, isadvance: true, method: true }
        }
      },
      orderBy: {
        date: 'desc'
      }
    })

    const result = bookings.map(booking => {
      const paidAmount = booking.payments.reduce((sum, p) => sum + Number(p.amount), 0)
      const paymentDates = booking.payments.map(p => p.date)

      return {
        bookingId: booking.id,
        bookingRef: booking.bookingref,
        customerId: booking.customer.id,
        customerName: booking.customer.name,
        customerPhone: booking.customer.phoneNumber,
        bookedById: booking.bookedById,
        bookedByName: booking.bookedBy?.name || 'N/A',
        bookingDate: booking.date,
        roomNumbers: booking.bookedRooms.map(r => r.room.roomNumber),
        roomIds: booking.bookedRooms.map(r => r.room.id),
        roomTypes: booking.bookedRooms.map(r => r.room.type?.name || 'N/A'),
        totalAmount: booking.bill?.totalAmount ? Number(booking.bill.totalAmount) : null,
        paidAmount,
        paymentDates,
        paymentMethods: booking.payments.map(p => ({
          method: p.method,
          amount: Number(p.amount),
          isAdvance: p.isadvance
        }))
      }
    })

    const totalBookings = bookings.length

    const advanceBookings = bookings.filter(b => b.type === false).length
    const adjustedBookings = totalBookings - advanceBookings

    let totalPaidAmount = 0
    let totalRevenue = 0
    let totalDueAmount = 0
    let totalRooms = 0

    const paymentMethods = {
      cash: 0,
      card: 0,
      online: 0
    }

    let totalAdvancePayments = 0

    for (const booking of bookings) {
      const paidAmount = booking.payments.reduce((sum, p) => sum + Number(p.amount), 0)
      const totalAmount = booking.bill?.totalAmount ? Number(booking.bill.totalAmount) : null

      totalPaidAmount += paidAmount
      totalRevenue += paidAmount

      totalRooms += booking.bookedRooms.length

      if (totalAmount !== null) {
        totalDueAmount += Math.max(totalAmount - paidAmount, 0)
      }

      booking.payments.forEach(payment => {
        const amount = Number(payment.amount)

        if (payment.isadvance) {
          totalAdvancePayments += amount
        }

        switch (payment.method) {
          case 0:
            paymentMethods.cash += amount
            break
          case 1:
            paymentMethods.card += amount
            break
          case 2:
            paymentMethods.online += amount
            break
        }
      })
    }

    const summary = {
      // ✅ BOOKING LEVEL (NEW)
      totalBookings,
      advanceBookings,
      adjustedBookings,

      // ✅ PAYMENT LEVEL
      totalRevenue,
      totalPaidAmount,
      totalDueAmount,
      totalAdvancePayments,

      // ✅ EXTRA
      totalRooms,
      averageBookingValue: totalBookings > 0 ? totalRevenue / totalBookings : 0,

      paymentMethods
    }

    return NextResponse.json({
      bookings: result,
      summary,
      filters: {
        startDate,
        endDate,
        customerId: customerId ? parseInt(customerId) : null,
        roomId: roomId ? parseInt(roomId) : null,
        bookedById: bookedById ? parseInt(bookedById) : null
      }
    })
  } catch (error) {
    console.error('Error fetching booking reports:', error)
    throw error
  }
})
