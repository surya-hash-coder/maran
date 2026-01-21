// app/api/dashboard/room-types/route.ts
import { NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async () => {
  try {
    // Get all room types with their counts
    const roomTypes = await prisma.roomtype.findMany({
      include: {
        _count: {
          select: { rooms: true }
        }
      }
    })

    // Format data for chart
    const labels = roomTypes.map(type => type.name)
    const counts = roomTypes.map(type => type._count.rooms)

    return NextResponse.json({ labels, counts })
  } catch (error) {
    console.error('Failed to fetch room type data:', error)
    throw error
  }
})
