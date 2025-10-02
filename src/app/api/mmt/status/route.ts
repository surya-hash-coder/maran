// app/api/mmt/status/route.ts - Bonus: Check booking status
import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const mmtBookingId = searchParams.get('mmtBookingId')
    const bookingRef = searchParams.get('bookingRef')

    if (!mmtBookingId && !bookingRef) {
      return NextResponse.json({ error: 'Either mmtBookingId or bookingRef is required' }, { status: 400 })
    }

    const booking = await prisma.booking.findFirst({
      where: {
        OR: [
          { bookingref: bookingRef || '' },
          {
            payments: {
              some: {
                transactionid: mmtBookingId
              }
            }
          }
        ]
      },
      include: {
        customer: true,
        bookedRooms: {
          include: {
            room: {
              include: {
                type: true,
                floor: true
              }
            },
            occupancies: true
          }
        },
        payments: true,
        bill: true
      }
    })

    if (!booking) {
      return NextResponse.json(
        {
          success: false,
          error: 'Booking not found'
        },
        { status: 404 }
      )
    }

    // Map booking status
    const statusMap: any = {
      0: 'pending',
      1: 'confirmed',
      2: 'checked_in',
      3: 'cancelled',
      4: 'completed'
    }

    return NextResponse.json({
      success: true,
      booking: {
        id: booking.id,
        bookingRef: booking.bookingref,
        status: statusMap[booking.bookingstatus] || 'unknown',
        customer: {
          name: booking.customer.name,
          phone: booking.customer.phoneNumber,
          address: booking.customer.address
        },
        rooms: booking.bookedRooms.map(br => ({
          roomNumber: br.room.roomNumber,
          roomType: br.room.type.name,
          floor: br.room.floor.name,
          checkIn: br.checkIn,
          checkOut: br.checkOut,
          price: br.bookedPrice,
          isAc: br.isAc,
          guests: br.occupancies.length
        })),
        totalAmount: booking.bill?.totalAmount,
        paymentStatus: booking.payments.length > 0 ? 'paid' : 'pending'
      }
    })
  } catch (error) {
    console.error('Status check error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to check booking status'
      },
      { status: 500 }
    )
  }
}
