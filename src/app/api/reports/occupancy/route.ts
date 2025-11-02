// =================================================================
// FILE 2: app/api/reports/occupancy/route.ts
// =================================================================
import { PrismaClient } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'

const prisma2 = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'stdout', level: 'info' },
    { emit: 'stdout', level: 'warn' },
    { emit: 'stdout', level: 'error' }
  ]
})

export async function GET_OCCUPANCY(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const customerId = searchParams.get('customerId')
    const roomId = searchParams.get('roomId')
    const bookedById = searchParams.get('bookedById')

    console.log('Occupancy report filters:', { startDate, endDate, customerId, roomId, bookedById })

    const whereClause: any = {}

    // Date filter
    if (startDate && endDate) {
      whereClause.checkIn = {
        gte: new Date(startDate),
        lte: new Date(endDate)
      }
    }

    // Room filter
    if (roomId) {
      whereClause.roomId = parseInt(roomId)
    }

    // Customer and bookedBy filters need to be applied through booking relation
    const bookingWhere: any = {}

    if (customerId) {
      bookingWhere.customerId = parseInt(customerId)
    }

    if (bookedById) {
      bookingWhere.bookedById = parseInt(bookedById)
    }

    // If we have booking-related filters, add them to the where clause
    if (customerId || bookedById) {
      whereClause.booking = bookingWhere
    }

    // Check for orphaned data before the main query
    try {
      // Get all booking room booking IDs
      const bookingRoomBookingIds = await prisma2.bookingRoom.findMany({
        where: whereClause,
        select: { bookingId: true },
        distinct: ['bookingId']
      })

      const bookingIds = bookingRoomBookingIds.map(br => br.bookingId)

      if (bookingIds.length === 0) {
        // No bookings found, return empty response
        const totalRoomsWhere: any = {}
        if (roomId) {
          totalRoomsWhere.id = parseInt(roomId)
        }
        const totalRooms = await prisma2.room.count({ where: totalRoomsWhere })

        return NextResponse.json({
          occupancyData: [],
          bookingRooms: [],
          summary: {
            averageOccupancyRate: 0,
            totalRoomsBooked: 0,
            totalRevenue: 0,
            averageRoomRate: 0,
            uniqueCustomers: 0,
            totalRoomsAvailable: totalRooms,
            roomTypeBreakdown: {}
          },
          filters: {
            startDate,
            endDate,
            customerId: customerId ? parseInt(customerId) : null,
            roomId: roomId ? parseInt(roomId) : null,
            bookedById: bookedById ? parseInt(bookedById) : null
          }
        })
      }

      // Check for valid bookings with all required relations
      const validBookings = await prisma2.booking.findMany({
        where: {
          id: { in: bookingIds }
        },
        select: {
          id: true,
          bookingTypeId: true,
          customerId: true
        }
      })

      // Check which bookingTypes exist
      const bookingTypeIds = [...new Set(validBookings.map(b => b.bookingTypeId))]
      const existingBookingTypes = await prisma2.bookingType.findMany({
        where: { id: { in: bookingTypeIds } },
        select: { id: true }
      })
      const validBookingTypeIds = new Set(existingBookingTypes.map(bt => bt.id))

      // Check which customers exist
      const customerIds = [...new Set(validBookings.map(b => b.customerId))]
      const existingCustomers = await prisma2.customer.findMany({
        where: { id: { in: customerIds } },
        select: { id: true }
      })
      const validCustomerIds = new Set(existingCustomers.map(c => c.id))

      // Filter out bookings with missing relations
      const validBookingIds = validBookings
        .filter(b => validBookingTypeIds.has(b.bookingTypeId) && validCustomerIds.has(b.customerId))
        .map(b => b.id)

      const orphanedCount = bookingIds.length - validBookingIds.length
      if (orphanedCount > 0) {
        console.warn(`⚠️ Excluding ${orphanedCount} booking rooms with orphaned booking relations`)
      }

      // Update where clause to only include valid bookings
      whereClause.bookingId = {
        in: validBookingIds
      }

      if (validBookingIds.length === 0) {
        const totalRoomsWhere: any = {}
        if (roomId) {
          totalRoomsWhere.id = parseInt(roomId)
        }
        const totalRooms = await prisma2.room.count({ where: totalRoomsWhere })

        return NextResponse.json({
          occupancyData: [],
          bookingRooms: [],
          summary: {
            averageOccupancyRate: 0,
            totalRoomsBooked: 0,
            totalRevenue: 0,
            averageRoomRate: 0,
            uniqueCustomers: 0,
            totalRoomsAvailable: totalRooms,
            roomTypeBreakdown: {}
          },
          filters: {
            startDate,
            endDate,
            customerId: customerId ? parseInt(customerId) : null,
            roomId: roomId ? parseInt(roomId) : null,
            bookedById: bookedById ? parseInt(bookedById) : null
          }
        })
      }
    } catch (validationError: any) {
      // safeLogError('Error validating booking relations for occupancy', validationError)
      throw validationError
    }

    let bookingRooms
    try {
      bookingRooms = await prisma2.bookingRoom.findMany({
        where: whereClause,
        include: {
          room: {
            include: {
              type: { select: { name: true } },
              floor: { select: { name: true } }
            }
          },
          booking: {
            include: {
              customer: { select: { id: true, name: true, phoneNumber: true } },
              bookedBy: { select: { id: true, name: true } },
              bookingType: { select: { name: true } }
            }
          }
        },
        orderBy: {
          checkIn: 'desc'
        }
      })
    } catch (bookingRoomError: any) {
      // safeLogError('Error fetching booking rooms', bookingRoomError)
      throw bookingRoomError
    }

    // Enhanced booking rooms data
    const enhancedBookingRooms = bookingRooms.map(br => ({
      id: br.id,
      roomId: br.room?.id || null,
      roomNumber: br.room?.roomNumber || 'N/A',
      roomType: br.room?.type?.name || 'N/A',
      floor: br.room?.floor?.name || 'N/A',
      checkIn: br.checkIn,
      checkOut: br.checkOut,
      bookedPrice: Number(br.bookedPrice || 0),
      adults: br.adults || 0,
      children: br.children || 0,
      extraBeds: br.extraBeds || 0,
      isAc: br.isAc || false,
      bookingInfo: {
        bookingId: br.booking.id,
        bookingRef: br.booking.bookingref,
        customerId: br.booking.customer?.id || null,
        customerName: br.booking.customer?.name || 'N/A',
        customerPhone: br.booking.customer?.phoneNumber || 'N/A',
        bookedById: br.booking.bookedById || null,
        bookedByName: br.booking.bookedBy?.name || 'N/A',
        bookingType: br.booking.bookingType?.name || 'N/A',
        bookingDate: br.booking.date
      }
    }))

    // Get total available rooms for occupancy calculation
    const totalRoomsWhere: any = {}
    if (roomId) {
      totalRoomsWhere.id = parseInt(roomId)
    }

    const totalRooms = await prisma2.room.count({
      where: totalRoomsWhere
    })

    // Calculate occupancy metrics by date
    const occupancyData = bookingRooms.reduce((acc: any, bookingRoom) => {
      const checkInDate = new Date(bookingRoom.checkIn).toISOString().split('T')[0]
      const checkOutDate = new Date(bookingRoom.checkOut).toISOString().split('T')[0]

      // Create entries for each day the room is occupied
      const startDate = new Date(bookingRoom.checkIn)
      const endDate = new Date(bookingRoom.checkOut)

      for (
        let currentDate = new Date(startDate);
        currentDate < endDate;
        currentDate.setDate(currentDate.getDate() + 1)
      ) {
        const dateKey = currentDate.toISOString().split('T')[0]

        if (!acc[dateKey]) {
          acc[dateKey] = {
            date: dateKey,
            occupiedRooms: new Set(),
            totalRooms,
            occupancyRate: 0,
            revenue: 0,
            bookings: []
          }
        }

        if (bookingRoom.room?.id) {
          acc[dateKey].occupiedRooms.add(bookingRoom.room.id)
        }
        acc[dateKey].revenue +=
          Number(bookingRoom.bookedPrice) / Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
        acc[dateKey].bookings.push({
          bookingId: bookingRoom.booking.id,
          roomNumber: bookingRoom.room?.roomNumber || 'N/A',
          customerName: bookingRoom.booking.customer?.name || 'N/A'
        })
      }

      return acc
    }, {})

    // Convert occupancy data and calculate rates
    const occupancyReport = Object.values(occupancyData).map((day: any) => ({
      date: day.date,
      occupiedRooms: day.occupiedRooms.size,
      totalRooms: day.totalRooms,
      occupancyRate: day.totalRooms > 0 ? (day.occupiedRooms.size / day.totalRooms) * 100 : 0,
      revenue: day.revenue,
      bookings: day.bookings
    }))

    // Calculate summary statistics
    const summary = {
      averageOccupancyRate:
        occupancyReport.length > 0
          ? occupancyReport.reduce((sum: number, day: any) => sum + day.occupancyRate, 0) / occupancyReport.length
          : 0,
      totalRoomsBooked: bookingRooms.length,
      totalRevenue: bookingRooms.reduce((sum, room) => sum + Number(room.bookedPrice || 0), 0),
      averageRoomRate:
        bookingRooms.length > 0
          ? bookingRooms.reduce((sum, room) => sum + Number(room.bookedPrice || 0), 0) / bookingRooms.length
          : 0,
      uniqueCustomers: new Set(bookingRooms.map(br => br.booking.customerId).filter(id => id !== null)).size,
      totalRoomsAvailable: totalRooms,
      roomTypeBreakdown: bookingRooms.reduce((acc: any, br) => {
        const roomType = br.room?.type?.name || 'N/A'
        if (!acc[roomType]) {
          acc[roomType] = {
            count: 0,
            revenue: 0
          }
        }
        acc[roomType].count += 1
        acc[roomType].revenue += Number(br.bookedPrice || 0)
        return acc
      }, {})
    }

    return NextResponse.json({
      occupancyData: occupancyReport,
      bookingRooms: enhancedBookingRooms,
      summary,
      filters: {
        startDate,
        endDate,
        customerId: customerId ? parseInt(customerId) : null,
        roomId: roomId ? parseInt(roomId) : null,
        bookedById: bookedById ? parseInt(bookedById) : null
      }
    })
  } catch (error: any) {
    // safeLogError('Error fetching occupancy reports', error)
    return NextResponse.json(
      {
        error: 'Failed to fetch occupancy reports',
        details: error?.message
      },
      { status: 500 }
    )
  }
}
