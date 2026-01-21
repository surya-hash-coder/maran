import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'

export const GET = withLogger(async (request: NextRequest) => {
  try {
    // Get active bookings with required relations
    const activeBookings = await prisma.booking.findMany({
      where: {
        bookingstatus: 1
      },
      include: {
        customer: {
          select: {
            name: true
          }
        },
        bookedRooms: {
          include: {
            room: {
              select: {
                roomNumber: true
              }
            }
          }
        },
        bookingType: {
          select: {
            name: true
          }
        }
      }
    })

    // Transform the response structure
    const transformedResponse = activeBookings.flatMap(booking =>
      booking.bookedRooms.map(room => ({
        bookingId: booking.id,
        roomNumber: room.room.roomNumber,
        customerName: booking.customer.name,
        checkIn: room.checkIn.toISOString(),
        checkOut: room.checkOut.toISOString(),
        bookingType: booking.bookingType.name
      }))
    )

    return NextResponse.json({
      success: true,
      data: transformedResponse
    })
  } catch (error) {
    console.error('Error fetching active bookings:', error)
    throw error
  }
})
