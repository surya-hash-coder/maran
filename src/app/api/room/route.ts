import { NextResponse } from 'next/server'
import { Prisma, PrismaClient } from '@prisma/client'
import { toZonedTime } from 'date-fns-tz'
import { startOfDay } from 'date-fns'
const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'stdout', level: 'info' },
    { emit: 'stdout', level: 'warn' },
    { emit: 'stdout', level: 'error' }
  ]
})

const TIMEZONE = 'Asia/Kolkata'

export async function GET() {
  try {
    // Get current date in IST timezone
    const todayIST = toZonedTime(new Date(), TIMEZONE)
    const todayDateOnly = startOfDay(todayIST)

    // Fetch only active rooms
    const rooms = await prisma.room.findMany({
      where: {
        status: true
      },
      include: {
        type: true,
        floor: true
      }
    })

    // ✅ Get all active booking rooms (same logic as booking-detail API)
    const activeBookingRooms = await prisma.bookingRoom.findMany({
      where: {
        status: true,
        isCheckedOut: false,
        booking: {
          bookingstatus: 1, // Only confirmed bookings
          status: true
        }
      },
      include: {
        booking: {
          include: { customer: true }
        },
        room: true
      },
      orderBy: { checkIn: 'asc' }
    })

    // Group by roomId
    const bookingsByRoom = activeBookingRooms.reduce(
      (acc, bookingRoom) => {
        const roomId = bookingRoom.roomId
        if (!acc[roomId]) acc[roomId] = []
        acc[roomId].push(bookingRoom)
        return acc
      },
      {} as Record<number, typeof activeBookingRooms>
    )

    const formattedRooms = await Promise.all(
      rooms.map(async room => {
        const roomBookings = bookingsByRoom[room.id] || []

        let actualStatus = 0 // 0 = Available, 1 = Occupied
        let nextAvailableDate: Date | null = todayDateOnly
        let currentBooking = null
        let isExtendedStay = false

        // ✅ Process each booking room for this room (same logic as booking-detail API)
        for (const bookingRoom of roomBookings) {
          // Convert times to IST
          const checkInUTC = new Date(bookingRoom.checkIn)
          const checkOutUTC = new Date(bookingRoom.checkOut)

          const checkInIST = toZonedTime(checkInUTC, TIMEZONE)
          const checkOutIST = toZonedTime(checkOutUTC, TIMEZONE)

          const checkInDate = startOfDay(checkInIST)
          const checkOutDate = startOfDay(checkOutIST)

          // Check if this booking is overstaying
          const isOverstaying = checkOutDate < todayDateOnly

          // Determine effective end date for overstay
          let effectiveEndDate = checkOutDate
          if (isOverstaying) {
            effectiveEndDate = todayDateOnly // Extend until today for overstay
          }

          // Check if room is occupied today
          const isOccupiedToday = checkInDate <= todayDateOnly && effectiveEndDate >= todayDateOnly

          if (isOccupiedToday) {
            actualStatus = 1
            currentBooking = bookingRoom
            isExtendedStay = isOverstaying

            if (isOverstaying) {
              nextAvailableDate = null // Unknown until they check out
            } else {
              nextAvailableDate = checkOutDate
            }
            break // Found current occupancy, no need to check further
          }
        }

        // If not occupied, find next future booking
        if (actualStatus === 0) {
          const futureBookings = roomBookings.filter(br => {
            const checkInIST = toZonedTime(new Date(br.checkIn), TIMEZONE)
            const checkInDate = startOfDay(checkInIST)
            return checkInDate > todayDateOnly
          })

          if (futureBookings.length > 0) {
            const nextBooking = futureBookings[0]
            const nextCheckInIST = toZonedTime(new Date(nextBooking.checkIn), TIMEZONE)
            nextAvailableDate = startOfDay(nextCheckInIST)
          } else {
            nextAvailableDate = null // Available indefinitely
          }
        }

        // ✅ Update DB if status mismatch
        if (room.roomStatus !== actualStatus) {
          await prisma.room.update({
            where: { id: room.id },
            data: { roomStatus: actualStatus }
          })
        }

        return {
          ...room,
          roomName: room.type.name,
          floorName: room.floor.name,
          currentCustomerName: currentBooking?.booking.customer.name || null,
          price: Number(room.isAc ? room.acPrice : room.nonAcPrice).toFixed(2),
          actualStatus,
          nextAvailableDate,
          isExtendedStay,
          upcomingBookings: roomBookings.map(br => {
            const checkInUTC = new Date(br.checkIn)
            const checkOutUTC = new Date(br.checkOut)
            const checkInIST = toZonedTime(checkInUTC, TIMEZONE)
            const checkOutIST = toZonedTime(checkOutUTC, TIMEZONE)
            const checkInDate = startOfDay(checkInIST)
            const checkOutDate = startOfDay(checkOutIST)

            const isCurrentlyOccupying =
              checkInDate <= todayDateOnly &&
              (checkOutDate >= todayDateOnly || (checkOutDate < todayDateOnly && !br.isCheckedOut))
            const isExtended = checkOutDate < todayDateOnly && !br.isCheckedOut

            return {
              id: br.booking.id,
              checkIn: br.checkIn,
              checkOut: br.checkOut,
              customerName: br.booking.customer.name,
              adults: br.adults,
              children: br.children,
              isCheckedOut: br.isCheckedOut,
              isCurrentlyOccupying,
              isExtended,
              status: isCurrentlyOccupying ? (isExtended ? 'extended' : 'current') : 'future'
            }
          })
        }
      })
    )

    return NextResponse.json(formattedRooms, { status: 200 })
  } catch (error) {
    console.error('Error fetching rooms:', error)
    return NextResponse.json(
      {
        message: 'Server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
// ✅ POST - Create new room
export async function POST(request: Request) {
  try {
    const roomData = await request.json()

    if (!roomData || typeof roomData !== 'object' || Array.isArray(roomData)) {
      return NextResponse.json({ message: 'Invalid request body' }, { status: 400 })
    }

    const requiredFields = [
      'roomNumber',
      'typeId',
      'floorId',
      'acPrice',
      'nonAcPrice',
      'online_acPrice',
      'online_nonAcPrice'
    ]
    const missing = requiredFields.filter(field => !(field in roomData))
    if (missing.length > 0) {
      return NextResponse.json({ message: `Missing fields: ${missing.join(', ')}` }, { status: 400 })
    }

    const newRoom = await prisma.room.create({
      data: {
        roomNumber: roomData.roomNumber,
        typeId: Number(roomData.typeId),
        floorId: Number(roomData.floorId),
        acPrice: new Prisma.Decimal(roomData.acPrice),
        nonAcPrice: new Prisma.Decimal(roomData.nonAcPrice),
        isAc: roomData.isAc === true,
        occupancy: roomData.occupancy || 2,
        online_acPrice: roomData.online_acPrice,
        online_nonAcPrice: roomData.online_nonAcPrice,
        updatedAt: new Date()
      }
    })

    return NextResponse.json({ data: newRoom }, { status: 201 })
  } catch (error) {
    console.error('Error creating room:', error)
    return NextResponse.json(
      { message: 'Failed to create room', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

// ✅ PUT - Update existing room
export async function PUT(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const roomId = parseInt(searchParams.get('id') || '0')
    if (isNaN(roomId) || roomId <= 0) {
      return NextResponse.json({ message: 'Invalid room ID' }, { status: 400 })
    }

    const roomData = await request.json()
    console.log('roomData', roomData)

    const updatedRoom = await prisma.room.update({
      where: { id: roomId },
      data: {
        roomNumber: roomData.roomNumber,
        typeId: Number(roomData.typeId),
        floorId: Number(roomData.floorId),
        acPrice: new Prisma.Decimal(roomData.acPrice),
        nonAcPrice: new Prisma.Decimal(roomData.nonAcPrice),
        online_acPrice: roomData.online_acPrice,
        online_nonAcPrice: roomData.online_nonAcPrice,
        isAc: roomData.isAc === true,
        occupancy: roomData.occupancy || 2,
        roomStatus: roomData.status || 0
      }
    })

    return NextResponse.json(updatedRoom, { status: 200 })
  } catch (error) {
    console.error('Error updating room:', error)
    return NextResponse.json(
      { message: 'Failed to update room', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

// ✅ DELETE - Delete room by ID
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const roomId = parseInt(searchParams.get('id') || '0')

    if (isNaN(roomId)) {
      return NextResponse.json({ message: 'Invalid room ID' }, { status: 400 })
    }

    // Check if room exists first
    const existingRoom = await prisma.room.findUnique({
      where: { id: roomId }
    })

    if (!existingRoom) {
      return NextResponse.json({ message: 'Room not found' }, { status: 404 })
    }

    // Soft delete by updating status to false
    const updatedRoom = await prisma.room.update({
      where: { id: roomId },
      data: { status: false }
    })

    return NextResponse.json(
      {
        message: 'Room deactivated successfully',
        room: updatedRoom
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('Error deactivating room:', error)
    return NextResponse.json(
      {
        message: 'Failed to deactivate room',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
