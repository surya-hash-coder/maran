// app/api/checkout/active-bookings/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const activeBookings = await prisma.booking.findMany({
      where: {
        bookingstatus: 1,
        status: true,
        bookedRooms: {
          some: {
            isCheckedOut: false,
            status: true
          }
        }
      },
      include: {
        customer: {
          select: { id: true, name: true, phoneNumber: true }
        },
        bookedRooms: {
          where: {
            isCheckedOut: false,
            status: true,
            checkIn: { lte: new Date() }
          },
          include: {
            room: {
              select: {
                id: true,
                roomNumber: true,
                isAc: true,
                type: { select: { name: true } }
              }
            },
            occupancies: { where: { status: true } }
          }
        },
        services: { where: { status: true } },
        payments: {
          where: { status: true },
          select: { id: true, amount: true, createdAt: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    const filteredBookings = activeBookings.filter(b => b.bookedRooms.length > 0)
    console.log(`Fetched ${filteredBookings.length} active bookings with checked-in rooms.`)
    return NextResponse.json({
      success: true,
      data: filteredBookings,
      count: filteredBookings.length
    })
  } catch (error) {
    console.error('Error fetching active bookings:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch active bookings',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
})
