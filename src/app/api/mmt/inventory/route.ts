// app/api/mmt/inventory/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// UpdateInventory: Push available room count per date
export async function POST(request: NextRequest) {
  try {
    const { hotelId, rooms, dateRange } = await request.json()

    // Validate required fields
    if (!hotelId || !rooms || !dateRange) {
      return NextResponse.json({ error: 'Missing required fields: hotelId, rooms, dateRange' }, { status: 400 })
    }

    const inventoryUpdates = []

    for (const roomData of rooms) {
      const { roomTypeId, dates } = roomData

      // Get rooms of this type
      const availableRooms = await prisma.room.findMany({
        where: {
          typeId: roomTypeId,
          status: true,
          roomstatus: 0 // Available status
        }
      })

      for (const dateInfo of dates) {
        const { date, availableCount } = dateInfo

        // Check existing bookings for this date and room type
        const bookedRooms = await prisma.bookingRoom.count({
          where: {
            room: {
              typeId: roomTypeId
            },
            checkIn: {
              lte: new Date(date)
            },
            checkOut: {
              gt: new Date(date)
            },
            status: true,
            isCheckedOut: false
          }
        })

        const actualAvailable = Math.max(0, availableRooms.length - bookedRooms)

        inventoryUpdates.push({
          date,
          roomTypeId,
          totalRooms: availableRooms.length,
          bookedRooms,
          availableRooms: actualAvailable,
          requestedCount: availableCount,
          status: actualAvailable >= availableCount ? 'available' : 'limited'
        })
      }
    }

    return NextResponse.json({
      success: true,
      hotelId,
      inventory: inventoryUpdates,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Inventory update error:', error)
    return NextResponse.json({ error: 'Failed to update inventory' }, { status: 500 })
  }
}
