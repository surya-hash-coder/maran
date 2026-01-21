// app/api/checkout/active-bookings/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async (request: NextRequest) => {
  try {
    // Get active bookings with their rooms
    const activeBookings = await prisma.booking.findMany({
      where: {
        bookingstatus: 1,
        status: true,
        bookedRooms: {
          some: {
            checkIn: {
              lte: new Date() // only include bookings that have at least one room already checked in
            }
          }
        }
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phoneNumber: true
          }
        },
        bookedRooms: {
          where: {
            checkIn: {
              lte: new Date() // ensure only already checked-in rooms are included
            }
          },
          include: {
            room: {
              select: {
                id: true,
                roomNumber: true,
                isAc: true,
                type: {
                  select: {
                    name: true
                  }
                }
              }
            }
          }
        },
        services: true
      }
    })

    return NextResponse.json({
      success: true,
      data: activeBookings
    })
  } catch (error) {
    console.error('Error fetching active bookings:', error)
    throw error
  }
})
