import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async (req: NextRequest) => {
  const { searchParams } = new URL(req.url)
  const customerId = parseInt(searchParams.get('id') || '')
  if (isNaN(customerId)) {
    return NextResponse.json({ message: 'Invalid customer ID' }, { status: 400 })
  }

  try {
    const bookings = await prisma.booking.findMany({
      where: {
        customerId,
        bookingstatus: 1
      },
      include: {
        bookedRooms: {
          include: {
            room: {
              include: { type: true }
            }
          }
        }
      }
    })
    console.log('active booking', bookings)
    return NextResponse.json(bookings)
  } catch (error) {
    console.error('Error fetching active bookings:', error)
    throw error
  }
})
