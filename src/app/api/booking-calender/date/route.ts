// import { prisma } from '@/libs/prisma'
// import { fromZonedTime } from 'date-fns-tz'
// import { startOfDay, endOfDay } from 'date-fns'
// import { NextRequest, NextResponse } from 'next/server'
// const INDIA_TIMEZONE = 'Asia/Kolkata'

// export async function GET(request: NextRequest) {
//   try {
//     const searchParams = request.nextUrl.searchParams
//     const dateParam = searchParams.get('date')

//     if (!dateParam) {
//       return NextResponse.json({ message: 'Date parameter is required' }, { status: 400 })
//     }

//     console.log('date params', dateParam)
//     const date = fromZonedTime(dateParam, INDIA_TIMEZONE)
//     console.log('after convert ', date)

//     if (isNaN(date.getTime())) {
//       return NextResponse.json({ message: 'Invalid date format' }, { status: 400 })
//     }

//     const requestedMoment = date
//     console.log('request moment', requestedMoment)

//     // Get start and end of the requested day in IST
//     const requestedDateIST = fromZonedTime(dateParam, INDIA_TIMEZONE)
//     const startOfRequestedDayIST = startOfDay(requestedDateIST)
//     const endOfRequestedDayIST = endOfDay(requestedDateIST)

//     // Convert IST day boundaries to UTC for database queries
//     const startOfRequestedDay = fromZonedTime(startOfRequestedDayIST, INDIA_TIMEZONE)
//     const endOfRequestedDay = fromZonedTime(endOfRequestedDayIST, INDIA_TIMEZONE)

//     // Fetch all rooms with relations
//     const allRooms = await prisma.room.findMany({
//       where: { status: true },
//       include: { type: true, floor: true }
//     })

//     // 1. Fetch currently occupied rooms
//     // A room is occupied if: checkIn <= requestedMoment < checkOut
//     const occupiedBookings = await prisma.booking.findMany({
//       where: {
//         bookedRooms: {
//           some: {
//             checkIn: { lte: requestedMoment },
//             checkOut: { gt: requestedMoment },
//             isCheckedOut: false
//           }
//         }
//       },
//       select: {
//         id: true,
//         bookingstatus: true,
//         bookedRooms: {
//           where: {
//             checkIn: { lte: requestedMoment },
//             checkOut: { gt: requestedMoment },
//             isCheckedOut: false
//           },
//           select: {
//             roomId: true,
//             checkIn: true,
//             checkOut: true,
//             isCheckedOut: true
//           }
//         }
//       }
//     })

//     // 2. Fetch blocked rooms (checking in TODAY - same day as requested date)
//     const blockedBookings = await prisma.booking.findMany({
//       where: {
//         bookedRooms: {
//           some: {
//             checkIn: {
//               gte: startOfRequestedDay,
//               lte: endOfRequestedDay
//             },
//             checkOut: { gt: requestedMoment }, // Not yet checked out
//             isCheckedOut: false
//           }
//         }
//       },
//       select: {
//         id: true,
//         isadvance: true,
//         bookedRooms: {
//           where: {
//             checkIn: {
//               gte: startOfRequestedDay,
//               lte: endOfRequestedDay
//             },
//             checkOut: { gt: requestedMoment },
//             isCheckedOut: false
//           },
//           select: {
//             roomId: true,
//             checkIn: true,
//             checkOut: true,
//             isCheckedOut: true
//           }
//         }
//       }
//     })

//     // 3. Fetch advance bookings (checking in tomorrow - within 24 hours from end of today)
//     const twentyFourHoursFromEndOfDay = new Date(endOfRequestedDay.getTime() + 24 * 60 * 60 * 1000)
//     const advanceBookings = await prisma.booking.findMany({
//       where: {
//         isadvance: true, // Only advance bookings
//         bookedRooms: {
//           some: {
//             checkIn: {
//               gt: endOfRequestedDay,
//               lte: twentyFourHoursFromEndOfDay
//             },
//             isCheckedOut: false
//           }
//         }
//       },
//       select: {
//         id: true,
//         isadvance: true,
//         bookedRooms: {
//           where: {
//             checkIn: {
//               gt: endOfRequestedDay,
//               lte: twentyFourHoursFromEndOfDay
//             },
//             isCheckedOut: false
//           },
//           select: {
//             roomId: true,
//             checkIn: true,
//             checkOut: true,
//             isCheckedOut: true
//           }
//         }
//       }
//     })

//     // 4. Fetch regular future bookings (checking in more than 24 hours away)
//     // These should only show for informational purposes, not affect availability today
//     const regularFutureBookings = await prisma.booking.findMany({
//       where: {
//         bookedRooms: {
//           some: {
//             checkIn: {
//               gt: twentyFourHoursFromEndOfDay
//             },
//             isCheckedOut: false
//           }
//         }
//       },
//       select: {
//         id: true,
//         isadvance: true,
//         bookedRooms: {
//           where: {
//             checkIn: {
//               gt: twentyFourHoursFromEndOfDay
//             },
//             isCheckedOut: false
//           },
//           select: {
//             roomId: true,
//             checkIn: true,
//             checkOut: true,
//             isCheckedOut: true
//           }
//         }
//       }
//     })

//     // Create maps for different statuses
//     const occupiedMap = new Map<number, { checkOut: Date; status: 'occupied' }>()
//     const blockedMap = new Map<number, { checkIn: Date; checkOut: Date; status: 'blocked' }>()
//     const bookedMap = new Map<number, { checkIn: Date; checkOut: Date; status: 'booked' }>()

//     // Populate occupied rooms (highest priority)
//     for (const booking of occupiedBookings) {
//       for (const br of booking.bookedRooms) {
//         occupiedMap.set(br.roomId, { checkOut: br.checkOut, status: 'occupied' })
//       }
//     }

//     // Populate blocked rooms (checking in today)
//     for (const booking of blockedBookings) {
//       for (const br of booking.bookedRooms) {
//         if (!occupiedMap.has(br.roomId)) {
//           blockedMap.set(br.roomId, {
//             checkIn: br.checkIn,
//             checkOut: br.checkOut,
//             status: 'blocked'
//           })
//         }
//       }
//     }

//     // Populate advance blocked rooms (advance bookings checking in tomorrow)
//     for (const booking of advanceBookings) {
//       for (const br of booking.bookedRooms) {
//         if (!occupiedMap.has(br.roomId) && !blockedMap.has(br.roomId)) {
//           blockedMap.set(br.roomId, {
//             checkIn: br.checkIn,
//             checkOut: br.checkOut,
//             status: 'blocked'
//           })
//         }
//       }
//     }

//     // DON'T add future bookings to any status map
//     // They should only appear in nextCheckin field for available rooms

//     // Build availableRooms array with status information
//     const availableRooms = allRooms.map(room => {
//       let status: 'available' | 'occupied' | 'blocked' | 'booked' = 'available'
//       let expectedCheckout: Date | null = null
//       let nextCheckin: Date | null = null

//       if (occupiedMap.has(room.id)) {
//         status = 'occupied'
//         expectedCheckout = occupiedMap.get(room.id)!.checkOut
//       } else if (blockedMap.has(room.id)) {
//         status = 'blocked'
//         nextCheckin = blockedMap.get(room.id)!.checkIn
//         expectedCheckout = blockedMap.get(room.id)!.checkOut
//       } else {
//         // Room is available - check if there's a future booking
//         for (const booking of regularFutureBookings) {
//           const roomBooking = booking.bookedRooms.find(br => br.roomId === room.id)
//           if (roomBooking) {
//             // Don't change status, just set nextCheckin for information
//             nextCheckin = roomBooking.checkIn
//             break
//           }
//         }
//       }

//       return {
//         id: room.id,
//         roomNumber: room.roomNumber,
//         type: room.type.name,
//         floor: room.floor.name,
//         acPrice: room.acPrice,
//         nonAcPrice: room.nonAcPrice,
//         online_ac: room.online_acPrice,
//         online_nonac: room.online_nonAcPrice,
//         occupancy: room.occupancy,
//         status,
//         expectedCheckout,
//         nextCheckin
//       }
//     })

//     // Count stats
//     const totalRooms = allRooms.length
//     const occupiedCount = occupiedMap.size
//     const blockedCount = blockedMap.size
//     const bookedCount = 0 // We don't mark rooms as "booked" status anymore
//     const availableCount = totalRooms - (occupiedCount + blockedCount)

//     console.log('response ', totalRooms, occupiedCount, availableCount, bookedCount, blockedCount)

//     return NextResponse.json({
//       date: requestedMoment.toISOString(),
//       requestedDay: {
//         start: startOfRequestedDay.toISOString(),
//         end: endOfRequestedDay.toISOString()
//       },
//       totalRooms,
//       occupied: occupiedCount,
//       blocked: blockedCount,
//       booked: bookedCount,
//       available: availableCount,
//       availableRooms
//     })
//   } catch (error: any) {
//     console.error('Availability check error:', error)
//     return NextResponse.json({ message: 'Internal server error', error: error.message }, { status: 500 })
//   } finally {
//     await prisma.$disconnect()
//   }
// }

import { prisma } from '@/libs/prisma'
import { fromZonedTime } from 'date-fns-tz'
import { startOfDay, endOfDay } from 'date-fns'
import { NextRequest, NextResponse } from 'next/server'
const INDIA_TIMEZONE = 'Asia/Kolkata'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const dateParam = searchParams.get('date')

    if (!dateParam) {
      return NextResponse.json({ message: 'Date parameter is required' }, { status: 400 })
    }

    console.log('date params', dateParam)
    const date = fromZonedTime(dateParam, INDIA_TIMEZONE)
    console.log('after convert ', date)

    if (isNaN(date.getTime())) {
      return NextResponse.json({ message: 'Invalid date format' }, { status: 400 })
    }

    const requestedMoment = date
    console.log('request moment', requestedMoment)

    // Get start and end of the requested day in IST
    const requestedDateIST = fromZonedTime(dateParam, INDIA_TIMEZONE)
    const startOfRequestedDayIST = startOfDay(requestedDateIST)
    const endOfRequestedDayIST = endOfDay(requestedDateIST)

    // Convert IST day boundaries to UTC for database queries
    const startOfRequestedDay = fromZonedTime(startOfRequestedDayIST, INDIA_TIMEZONE)
    const endOfRequestedDay = fromZonedTime(endOfRequestedDayIST, INDIA_TIMEZONE)

    // Fetch all rooms with relations
    const allRooms = await prisma.room.findMany({
      where: { status: true },
      include: { type: true, floor: true }
    })

    // Common booking filter: only active bookings (status = true AND bookingstatus != 3)
    const activeBookingFilter = {
      status: true,
      bookingstatus: { not: 3 } // Exclude cancelled bookings
    }

    // 1. Fetch currently occupied rooms
    // A room is occupied if: checkIn <= requestedMoment < checkOut
    const occupiedBookings = await prisma.booking.findMany({
      where: {
        ...activeBookingFilter,
        bookedRooms: {
          some: {
            checkIn: { lte: requestedMoment },
            checkOut: { gt: requestedMoment },
            isCheckedOut: false,
            status: true // Only active bookingRooms
          }
        }
      },
      select: {
        id: true,
        bookingstatus: true,
        bookedRooms: {
          where: {
            checkIn: { lte: requestedMoment },
            checkOut: { gt: requestedMoment },
            isCheckedOut: false,
            status: true
          },
          select: {
            roomId: true,
            checkIn: true,
            checkOut: true,
            isCheckedOut: true
          }
        }
      }
    })

    // 2. Fetch blocked rooms (checking in TODAY - same day as requested date)
    const blockedBookings = await prisma.booking.findMany({
      where: {
        ...activeBookingFilter,
        bookedRooms: {
          some: {
            checkIn: {
              gte: startOfRequestedDay,
              lte: endOfRequestedDay
            },
            checkOut: { gt: requestedMoment }, // Not yet checked out
            isCheckedOut: false,
            status: true
          }
        }
      },
      select: {
        id: true,
        isadvance: true,
        bookedRooms: {
          where: {
            checkIn: {
              gte: startOfRequestedDay,
              lte: endOfRequestedDay
            },
            checkOut: { gt: requestedMoment },
            isCheckedOut: false,
            status: true
          },
          select: {
            roomId: true,
            checkIn: true,
            checkOut: true,
            isCheckedOut: true
          }
        }
      }
    })

    // 3. Fetch advance bookings (checking in tomorrow - within 24 hours from end of today)
    const twentyFourHoursFromEndOfDay = new Date(endOfRequestedDay.getTime() + 24 * 60 * 60 * 1000)
    const advanceBookings = await prisma.booking.findMany({
      where: {
        ...activeBookingFilter,
        isadvance: true, // Only advance bookings
        bookedRooms: {
          some: {
            checkIn: {
              gt: endOfRequestedDay,
              lte: twentyFourHoursFromEndOfDay
            },
            isCheckedOut: false,
            status: true
          }
        }
      },
      select: {
        id: true,
        isadvance: true,
        bookedRooms: {
          where: {
            checkIn: {
              gt: endOfRequestedDay,
              lte: twentyFourHoursFromEndOfDay
            },
            isCheckedOut: false,
            status: true
          },
          select: {
            roomId: true,
            checkIn: true,
            checkOut: true,
            isCheckedOut: true
          }
        }
      }
    })

    // 4. Fetch regular future bookings (checking in more than 24 hours away)
    // These should only show for informational purposes, not affect availability today
    const regularFutureBookings = await prisma.booking.findMany({
      where: {
        ...activeBookingFilter,
        bookedRooms: {
          some: {
            checkIn: {
              gt: twentyFourHoursFromEndOfDay
            },
            isCheckedOut: false,
            status: true
          }
        }
      },
      select: {
        id: true,
        isadvance: true,
        bookedRooms: {
          where: {
            checkIn: {
              gt: twentyFourHoursFromEndOfDay
            },
            isCheckedOut: false,
            status: true
          },
          select: {
            roomId: true,
            checkIn: true,
            checkOut: true,
            isCheckedOut: true
          }
        }
      }
    })

    // Create maps for different statuses
    const occupiedMap = new Map<number, { checkOut: Date; status: 'occupied' }>()
    const blockedMap = new Map<number, { checkIn: Date; checkOut: Date; status: 'blocked' }>()
    const bookedMap = new Map<number, { checkIn: Date; checkOut: Date; status: 'booked' }>()

    // Populate occupied rooms (highest priority)
    for (const booking of occupiedBookings) {
      for (const br of booking.bookedRooms) {
        occupiedMap.set(br.roomId, { checkOut: br.checkOut, status: 'occupied' })
      }
    }

    // Populate blocked rooms (checking in today)
    for (const booking of blockedBookings) {
      for (const br of booking.bookedRooms) {
        if (!occupiedMap.has(br.roomId)) {
          blockedMap.set(br.roomId, {
            checkIn: br.checkIn,
            checkOut: br.checkOut,
            status: 'blocked'
          })
        }
      }
    }

    // Populate advance blocked rooms (advance bookings checking in tomorrow)
    for (const booking of advanceBookings) {
      for (const br of booking.bookedRooms) {
        if (!occupiedMap.has(br.roomId) && !blockedMap.has(br.roomId)) {
          blockedMap.set(br.roomId, {
            checkIn: br.checkIn,
            checkOut: br.checkOut,
            status: 'blocked'
          })
        }
      }
    }

    // DON'T add future bookings to any status map
    // They should only appear in nextCheckin field for available rooms

    // Build availableRooms array with status information
    const availableRooms = allRooms.map(room => {
      let status: 'available' | 'occupied' | 'blocked' | 'booked' = 'available'
      let expectedCheckout: Date | null = null
      let nextCheckin: Date | null = null

      if (occupiedMap.has(room.id)) {
        status = 'occupied'
        expectedCheckout = occupiedMap.get(room.id)!.checkOut
      } else if (blockedMap.has(room.id)) {
        status = 'blocked'
        nextCheckin = blockedMap.get(room.id)!.checkIn
        expectedCheckout = blockedMap.get(room.id)!.checkOut
      } else {
        // Room is available - check if there's a future booking
        for (const booking of regularFutureBookings) {
          const roomBooking = booking.bookedRooms.find(br => br.roomId === room.id)
          if (roomBooking) {
            // Don't change status, just set nextCheckin for information
            nextCheckin = roomBooking.checkIn
            break
          }
        }
      }

      return {
        id: room.id,
        roomNumber: room.roomNumber,
        type: room.type.name,
        floor: room.floor.name,
        acPrice: room.acPrice,
        nonAcPrice: room.nonAcPrice,
        online_ac: room.online_acPrice,
        online_nonac: room.online_nonAcPrice,
        occupancy: room.occupancy,
        status,
        expectedCheckout,
        nextCheckin
      }
    })

    // Count stats
    const totalRooms = allRooms.length
    const occupiedCount = occupiedMap.size
    const blockedCount = blockedMap.size
    const bookedCount = 0 // We don't mark rooms as "booked" status anymore
    const availableCount = totalRooms - (occupiedCount + blockedCount)

    console.log('response ', totalRooms, occupiedCount, availableCount, bookedCount, blockedCount)

    return NextResponse.json({
      date: requestedMoment.toISOString(),
      requestedDay: {
        start: startOfRequestedDay.toISOString(),
        end: endOfRequestedDay.toISOString()
      },
      totalRooms,
      occupied: occupiedCount,
      blocked: blockedCount,
      booked: bookedCount,
      available: availableCount,
      availableRooms
    })
  } catch (error: any) {
    console.error('Availability check error:', error)
    return NextResponse.json({ message: 'Internal server error', error: error.message }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}
