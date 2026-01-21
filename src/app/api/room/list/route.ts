// File: app/api/rooms/active/route.ts
import { NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async () => {
  try {
    const activeRooms = await prisma.room.findMany({
      where: {
        status: true
      },
      select: {
        id: true,
        roomNumber: true,
        type: true
      },
      orderBy: {
        roomNumber: 'asc'
      }
    })

    return NextResponse.json(activeRooms)
  } catch (error) {
    console.error('Error fetching active rooms:', error)
    throw error
  }
})
