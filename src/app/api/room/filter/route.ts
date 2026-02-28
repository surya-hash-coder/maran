// // api/room/filter/route.ts
// import { prisma } from '@/libs/prisma'
// import { withLogger } from '@/libs/withlogger'
// import { NextResponse } from 'next/server'

// export const GET = withLogger(async (request: Request) => {
//   const log = (label: string, data?: any) => {
//     const time = new Date().toISOString()
//     console.log(`[DEBUG ${time}] ${label}`, data ?? '')
//   }

//   try {
//     log('API START: Fetch rooms availability')

//     const { searchParams } = new URL(request.url)
//     const checkInDateTimeStr = searchParams.get('checkInDateTime')
//     log('Received checkInDateTime param:', checkInDateTimeStr)

//     if (!checkInDateTimeStr) {
//       log('ERROR: Missing checkInDateTime')
//       return NextResponse.json({ message: 'checkInDateTime is required' }, { status: 400 })
//     }

//     const checkInDateTime = new Date(checkInDateTimeStr)
//     if (isNaN(checkInDateTime.getTime())) {
//       log('ERROR: Invalid datetime format', checkInDateTimeStr)
//       return NextResponse.json({ message: 'Invalid datetime format' }, { status: 400 })
//     }
//     const requestedMoment = new Date(
//       Date.UTC(
//         checkInDateTime.getUTCFullYear(),
//         checkInDateTime.getUTCMonth(),
//         checkInDateTime.getUTCDate(),
//         checkInDateTime.getUTCHours() || 0,
//         checkInDateTime.getUTCMinutes() || 0,
//         checkInDateTime.getUTCSeconds() || 0
//       )
//     )
//     log('Normalized requestedMoment:', requestedMoment)

//     // Fetch all active rooms
//     log('Fetching all active rooms...')
//     const allRooms = await prisma.room.findMany({
//       where: { status: true },
//       include: { type: true, floor: true }
//     })
//     log(`Fetched ${allRooms.length} active rooms`)

//     // ----------------------------
//     // SAFEGUARD 1: Get valid booking IDs (must exist in booking table)
//     // ----------------------------
//     log('Fetching valid booking IDs from database...')
//     const validBookings = await prisma.booking.findMany({
//       where: {
//         bookingstatus: { in: [1, 2] },
//         status: true
//       },
//       select: { id: true }
//     })
//     const validBookingIds = new Set(validBookings.map(b => b.id))
//     log(`Found ${validBookingIds.size} valid bookings`)

//     // ----------------------------
//     // FETCH ACTIVE + OVERSTAYING BOOKINGS
//     // ----------------------------
//     log('Fetching overlapping + overstaying bookings...')
//     const overlappingBookings = await prisma.booking.findMany({
//       where: {
//         bookingstatus: { in: [1, 2] },
//         status: true,
//         bookedRooms: {
//           some: {
//             OR: [
//               // Normal active stay
//               {
//                 checkIn: { lte: requestedMoment },
//                 checkOut: { gte: requestedMoment }
//               },
//               // Overstay: guest not checked out
//               {
//                 checkOut: { lt: requestedMoment },
//                 isCheckedOut: false
//               }
//             ]
//           }
//         }
//       },
//       select: {
//         id: true,
//         bookingref: true,
//         bookingstatus: true,
//         customer: {
//           select: {
//             name: true,
//             phoneNumber: true,
//             idNumber: true,
//             address: true,
//             companyName: true
//           }
//         },
//         bookedRooms: {
//           select: {
//             roomId: true,
//             checkIn: true,
//             checkOut: true,
//             isCheckedOut: true,
//             adults: true,
//             children: true,
//             extraBeds: true,
//             bookedPrice: true,
//             isAc: true
//           }
//         }
//       }
//     })

//     log(`Fetched ${overlappingBookings.length} overlapping/overstaying bookings`)

//     const futureLimit = new Date(requestedMoment.getTime() + 24 * 60 * 60 * 1000)
//     log('Fetching future bookings within 24h window', { start: requestedMoment, end: futureLimit })

//     const futureBookingsSoon = await prisma.booking.findMany({
//       where: {
//         bookingstatus: { in: [1, 2] },
//         status: true,
//         bookedRooms: {
//           some: {
//             checkIn: { gt: requestedMoment, lte: futureLimit }
//           }
//         }
//       },
//       select: {
//         id: true,
//         bookingref: true,
//         bookingstatus: true,
//         customer: {
//           select: {
//             name: true,
//             phoneNumber: true,
//             idNumber: true,
//             address: true,
//             companyName: true
//           }
//         },
//         bookedRooms: {
//           select: {
//             roomId: true,
//             checkIn: true,
//             checkOut: true,
//             isCheckedOut: true,
//             adults: true,
//             children: true,
//             extraBeds: true,
//             bookedPrice: true,
//             isAc: true
//           }
//         }
//       }
//     })

//     log(`Fetched ${futureBookingsSoon.length} upcoming bookings`)

//     // ----------------------------
//     // BUILD OCCUPIED MAP WITH SAFEGUARDS
//     // ----------------------------
//     const occupiedMap = new Map<
//       number,
//       {
//         checkIn: Date
//         checkOut: Date
//         bookingRef: string
//         customerName: string
//         phoneNumber: string | null
//         idNumber: string | null
//         address: string | null
//         companyName: string | null
//         bookingStatus: number
//         adults: number | null
//         children: number | null
//         extraBeds: number
//         bookedPrice: any
//         isAc: boolean
//         isCheckedOut: boolean
//       }
//     >()

//     if (overlappingBookings.length === 0 && futureBookingsSoon.length === 0) {
//       log('No active, overstaying, or future bookings found for this date')
//     }

//     // SAFEGUARD 2: Filter and validate each booking
//     for (const booking of overlappingBookings) {
//       // Skip if booking ID is not in valid bookings (orphaned booking)
//       if (!validBookingIds.has(booking.id)) {
//         log(`SKIPPED: Orphaned booking ID ${booking.id} (not found in booking table)`)
//         continue
//       }

//       // Skip if booking status is canceled
//       if (booking.bookingstatus === 3) {
//         log(`SKIPPED: Canceled booking ${booking.id}`)
//         continue
//       }

//       for (const br of booking.bookedRooms) {
//         // SAFEGUARD 3: Skip if already checked out
//         if (br.isCheckedOut) {
//           log(`SKIPPED: Room ${br.roomId} already checked out for booking ${booking.id}`)
//           continue
//         }

//         occupiedMap.set(br.roomId, {
//           checkIn: br.checkIn,
//           checkOut: br.checkOut,
//           bookingRef: booking.bookingref,
//           customerName: booking.customer.name,
//           phoneNumber: booking.customer.phoneNumber,
//           idNumber: booking.customer.idNumber,
//           address: booking.customer.address,
//           companyName: booking.customer.companyName,
//           bookingStatus: booking.bookingstatus,
//           adults: br.adults,
//           children: br.children,
//           extraBeds: br.extraBeds,
//           bookedPrice: br.bookedPrice,
//           isAc: br.isAc,
//           isCheckedOut: br.isCheckedOut
//         })
//       }
//     }

//     for (const booking of futureBookingsSoon) {
//       // SAFEGUARD 2: Filter and validate each booking
//       if (!validBookingIds.has(booking.id)) {
//         log(`SKIPPED: Orphaned booking ID ${booking.id} (not found in booking table)`)
//         continue
//       }

//       if (booking.bookingstatus === 3) {
//         log(`SKIPPED: Canceled booking ${booking.id}`)
//         continue
//       }

//       for (const br of booking.bookedRooms) {
//         if (br.isCheckedOut) {
//           log(`SKIPPED: Room ${br.roomId} already checked out for booking ${booking.id}`)
//           continue
//         }

//         if (!occupiedMap.has(br.roomId)) {
//           occupiedMap.set(br.roomId, {
//             checkIn: br.checkIn,
//             checkOut: br.checkOut,
//             bookingRef: booking.bookingref,
//             customerName: booking.customer.name,
//             phoneNumber: booking.customer.phoneNumber,
//             idNumber: booking.customer.idNumber,
//             address: booking.customer.address,
//             companyName: booking.customer.companyName,
//             bookingStatus: booking.bookingstatus,
//             adults: br.adults,
//             children: br.children,
//             extraBeds: br.extraBeds,
//             bookedPrice: br.bookedPrice,
//             isAc: br.isAc,
//             isCheckedOut: br.isCheckedOut
//           })
//         }
//       }
//     }

//     log(`Built occupiedMap with ${occupiedMap.size} entries`)

//     // ----------------------------
//     // EXTRA BED CONFIG
//     // ----------------------------
//     log('Fetching extra bed configuration...')
//     const extraBed = await prisma.extraBed.findFirst()
//     const extraBedPrice = extraBed ? Number(extraBed.price).toFixed(2) : '0.00'
//     log('Extra bed price set to:', extraBedPrice)

//     // ----------------------------
//     // BUILD FINAL ROOM RESPONSE
//     // ----------------------------
//     const now = new Date()

//     const formattedRooms = allRooms.map(room => {
//       const bookingInfo = occupiedMap.get(room.id)
//  console.log(room.roomNumber)
//       if (bookingInfo) {
//         console.log(bookingInfo.checkIn > requestedMoment)
//         const isBlocked = bookingInfo.checkIn > requestedMoment
//         const status = isBlocked ? 'BLOCKED' : 'BOOKED'
//         const isOverstaying = !bookingInfo.isCheckedOut && bookingInfo.checkOut < now

//         return {
//           id: room.id,
//           roomNumber: room.roomNumber,
//           roomName: room.type.name,
//           floorName: room.floor.name,
//           online_acPrice: room.online_acPrice,
//           online_nonAcPrice: room.online_nonAcPrice,
//           acPrice: Number(room.acPrice).toFixed(2),
//           nonAcPrice: Number(room.nonAcPrice).toFixed(2),
//           extraBedPrice,
//           occupancy: room.occupancy,
//           status,
//           bookingDetails: {
//             bookingRef: bookingInfo.bookingRef,
//             customerName: bookingInfo.customerName,
//             phoneNumber: bookingInfo.phoneNumber,
//             idNumber: bookingInfo.idNumber,
//             address: bookingInfo.address,
//             companyName: bookingInfo.companyName,
//             checkIn: bookingInfo.checkIn,
//             checkOut: bookingInfo.checkOut,
//             bookingStatus: bookingInfo.bookingStatus,
//             adults: bookingInfo.adults,
//             children: bookingInfo.children,
//             extraBeds: bookingInfo.extraBeds,
//             bookedPrice: Number(bookingInfo.bookedPrice).toFixed(2),
//             isAc: bookingInfo.isAc,
//             isCheckedOut: bookingInfo.isCheckedOut,
//             isOverstaying
//           },
//           expectedCheckIn: bookingInfo.checkIn,
//           expectedCheckout: bookingInfo.checkOut
//         }
//       }

//       // Room available
//       return {
//         id: room.id,
//         roomNumber: room.roomNumber,
//         roomName: room.type.name,
//         floorName: room.floor.name,
//         online_acPrice: room.online_acPrice,
//         online_nonAcPrice: room.online_nonAcPrice,
//         acPrice: Number(room.acPrice).toFixed(2),
//         nonAcPrice: Number(room.nonAcPrice).toFixed(2),
//         extraBedPrice,
//         occupancy: room.occupancy,
//         status: 'AVAILABLE',
//         bookingDetails: null,
//         expectedCheckIn: null,
//         expectedCheckout: null
//       }
//     })

//     log(`Final room count: ${formattedRooms.length}`)
//     log('API SUCCESS: Returning room data')

//     return NextResponse.json(formattedRooms, { status: 200 })
//   } catch (error) {
//     console.error('[ERROR FETCHING ROOMS]', error)
//     throw error
//   }
// })

import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextResponse } from 'next/server'

export const GET = withLogger(async (request: Request) => {
  const log = (label: string, data?: any) => {
    const time = new Date().toISOString()
    console.log(`[DEBUG ${time}] ${label}`, data ?? '')
  }

  try {
    log('API START: Fetch rooms availability')

    const { searchParams } = new URL(request.url)
    const checkInDateTimeStr = searchParams.get('checkInDateTime')
    log('Received checkInDateTime param:', checkInDateTimeStr)

    if (!checkInDateTimeStr) {
      log('ERROR: Missing checkInDateTime')
      return NextResponse.json({ message: 'checkInDateTime is required' }, { status: 400 })
    }

    const checkInDateTime = new Date(checkInDateTimeStr)
    if (isNaN(checkInDateTime.getTime())) {
      log('ERROR: Invalid datetime format', checkInDateTimeStr)
      return NextResponse.json({ message: 'Invalid datetime format' }, { status: 400 })
    }

    const requestedMoment = new Date(
      Date.UTC(
        checkInDateTime.getUTCFullYear(),
        checkInDateTime.getUTCMonth(),
        checkInDateTime.getUTCDate(),
        checkInDateTime.getUTCHours() || 0,
        checkInDateTime.getUTCMinutes() || 0,
        checkInDateTime.getUTCSeconds() || 0
      )
    )
    log('Normalized requestedMoment:', requestedMoment)

    // Fetch all active rooms
    log('Fetching all active rooms...')
    const allRooms = await prisma.room.findMany({
      where: { status: true },
      include: { type: true, floor: true }
    })
    log(`Fetched ${allRooms.length} active rooms`)

    // ----------------------------
    // SAFEGUARD 1: Get valid booking IDs (must exist in booking table)
    // ----------------------------
    log('Fetching valid booking IDs from database...')
    const validBookings = await prisma.booking.findMany({
      where: {
        bookingstatus: { in: [1, 2] },
        status: true
      },
      select: { id: true }
    })
    const validBookingIds = new Set(validBookings.map(b => b.id))
    log(`Found ${validBookingIds.size} valid bookings`)

    // ----------------------------
    // FETCH ACTIVE + OVERSTAYING BOOKINGS
    // ----------------------------
    log('Fetching overlapping + overstaying bookings...')
    const overlappingBookings = await prisma.booking.findMany({
      where: {
        OR: [
          { bookingstatus: 2 }, // advance bookings
          {
            AND: [
              { bookingstatus: 1 }, // checked-in
              { is_full_checkin: false } // but not fully checked-in
            ]
          }
        ],
        status: true,
        bookedRooms: {
          some: {
            OR: [
              // Normal active stay
              {
                checkIn: { lte: requestedMoment },
                checkOut: { gte: requestedMoment }
              },
              // Overstay: guest not checked out
              {
                checkOut: { lt: requestedMoment },
                isCheckedOut: false
              }
            ]
          }
        }
      },
      select: {
        id: true,
        bookingref: true,
        bookingstatus: true,
        customer: {
          select: {
            name: true,
            phoneNumber: true,
            idNumber: true,
            address: true,
            companyName: true
          }
        },
        bookedRooms: {
          select: {
            roomId: true,
            checkIn: true,
            checkOut: true,
            isCheckedOut: true,
            adults: true,
            children: true,
            extraBeds: true,
            bookedPrice: true,
            isAc: true
          }
        }
      }
    })

    log(`Fetched ${overlappingBookings.length} overlapping/overstaying bookings`)

    const futureLimit = new Date(requestedMoment.getTime() + 24 * 60 * 60 * 1000)
    log('Fetching future bookings within 24h window', { start: requestedMoment, end: futureLimit })

    // Fetch future bookings within 24 hours only
    const futureBookingsSoon = await prisma.booking.findMany({
      where: {
        OR: [
          { bookingstatus: 2 }, // advance bookings
          {
            AND: [
              { bookingstatus: 1 }, // checked-in
              { is_full_checkin: false } // but not fully checked-in
            ]
          }
        ],
        status: true,
        bookedRooms: {
          some: {
            checkIn: {
              gt: requestedMoment,
              lte: futureLimit
            },
            isCheckedOut: false
          }
        }
      },
      select: {
        id: true,
        bookingref: true,
        bookingstatus: true,
        customer: {
          select: {
            name: true,
            phoneNumber: true,
            idNumber: true,
            address: true,
            companyName: true
          }
        },
        bookedRooms: {
          select: {
            roomId: true,
            checkIn: true,
            checkOut: true,
            isCheckedOut: true,
            adults: true,
            children: true,
            extraBeds: true,
            bookedPrice: true,
            isAc: true
          }
        }
      }
    })

    log(`Fetched ${futureBookingsSoon.length} upcoming bookings within 24h window`)

    // ----------------------------
    // BUILD OCCUPIED MAP WITH SAFEGUARDS
    // ----------------------------
    const occupiedMap = new Map<
      number,
      {
        checkIn: Date
        checkOut: Date
        bookingRef: string
        customerName: string
        phoneNumber: string | null
        idNumber: string | null
        address: string | null
        companyName: string | null
        bookingStatus: number
        adults: number | null
        children: number | null
        extraBeds: number
        bookedPrice: any
        isAc: boolean
        isCheckedOut: boolean
      }
    >()

    if (overlappingBookings.length === 0 && futureBookingsSoon.length === 0) {
      log('No active, overstaying, or future bookings found for this date')
    }

    // Process overlapping/current bookings
    for (const booking of overlappingBookings) {
      if (!validBookingIds.has(booking.id)) {
        log(`SKIPPED: Orphaned booking ID ${booking.id} (not found in booking table)`)
        continue
      }

      if (booking.bookingstatus === 3) {
        log(`SKIPPED: Canceled booking ${booking.id}`)
        continue
      }

      for (const br of booking.bookedRooms) {
        if (br.isCheckedOut) {
          log(`SKIPPED: Room ${br.roomId} already checked out for booking ${booking.id}`)
          continue
        }

        occupiedMap.set(br.roomId, {
          checkIn: br.checkIn,
          checkOut: br.checkOut,
          bookingRef: booking.bookingref,
          customerName: booking.customer.name,
          phoneNumber: booking.customer.phoneNumber,
          idNumber: booking.customer.idNumber,
          address: booking.customer.address,
          companyName: booking.customer.companyName,
          bookingStatus: booking.bookingstatus,
          adults: br.adults,
          children: br.children,
          extraBeds: br.extraBeds,
          bookedPrice: br.bookedPrice,
          isAc: br.isAc,
          isCheckedOut: br.isCheckedOut
        })
      }
    }

    // Process future bookings within 24h window
    for (const booking of futureBookingsSoon) {
      if (!validBookingIds.has(booking.id)) {
        log(`SKIPPED: Orphaned booking ID ${booking.id} (not found in booking table)`)
        continue
      }

      if (booking.bookingstatus === 3) {
        log(`SKIPPED: Canceled booking ${booking.id}`)
        continue
      }

      for (const br of booking.bookedRooms) {
        if (br.isCheckedOut) {
          log(`SKIPPED: Room ${br.roomId} already checked out for booking ${booking.id}`)
          continue
        }

        // Only add if not already in map (prioritize current stays over future bookings)
        if (!occupiedMap.has(br.roomId)) {
          occupiedMap.set(br.roomId, {
            checkIn: br.checkIn,
            checkOut: br.checkOut,
            bookingRef: booking.bookingref,
            customerName: booking.customer.name,
            phoneNumber: booking.customer.phoneNumber,
            idNumber: booking.customer.idNumber,
            address: booking.customer.address,
            companyName: booking.customer.companyName,
            bookingStatus: booking.bookingstatus,
            adults: br.adults,
            children: br.children,
            extraBeds: br.extraBeds,
            bookedPrice: br.bookedPrice,
            isAc: br.isAc,
            isCheckedOut: br.isCheckedOut
          })
        }
      }
    }

    log(`Built occupiedMap with ${occupiedMap.size} entries`)

    // ----------------------------
    // EXTRA BED CONFIG
    // ----------------------------
    log('Fetching extra bed configuration...')
    const extraBed = await prisma.extraBed.findFirst()
    const extraBedPrice = extraBed ? Number(extraBed.price).toFixed(2) : '0.00'
    log('Extra bed price set to:', extraBedPrice)

    // ----------------------------
    // BUILD FINAL ROOM RESPONSE
    // ----------------------------
    const now = new Date()

    const formattedRooms = allRooms.map(room => {
      const bookingInfo = occupiedMap.get(room.id)
      console.log(room.roomNumber)

      if (bookingInfo) {
        console.log('checkIn > requestedMoment:', bookingInfo.checkIn > requestedMoment)

        const isFutureBooking = bookingInfo.checkIn > requestedMoment
        const isWithin24hWindow = isFutureBooking && bookingInfo.checkIn <= futureLimit

        // Determine status
        let status
        if (isFutureBooking) {
          // Only block if within 24h window
          status = isWithin24hWindow ? 'BLOCKED' : 'AVAILABLE'
        } else {
          status = 'BOOKED'
        }

        const isOverstaying = !bookingInfo.isCheckedOut && bookingInfo.checkOut < now

        return {
          id: room.id,
          roomNumber: room.roomNumber,
          roomName: room.type.name,
          floorName: room.floor.name,
          online_acPrice: room.online_acPrice,
          online_nonAcPrice: room.online_nonAcPrice,
          acPrice: Number(room.acPrice).toFixed(2),
          nonAcPrice: Number(room.nonAcPrice).toFixed(2),
          extraBedPrice,
          occupancy: room.occupancy,
          status,
          bookingDetails: {
            bookingRef: bookingInfo.bookingRef,
            customerName: bookingInfo.customerName,
            phoneNumber: bookingInfo.phoneNumber,
            idNumber: bookingInfo.idNumber,
            address: bookingInfo.address,
            companyName: bookingInfo.companyName,
            checkIn: bookingInfo.checkIn,
            checkOut: bookingInfo.checkOut,
            bookingStatus: bookingInfo.bookingStatus,
            adults: bookingInfo.adults,
            children: bookingInfo.children,
            extraBeds: bookingInfo.extraBeds,
            bookedPrice: Number(bookingInfo.bookedPrice).toFixed(2),
            isAc: bookingInfo.isAc,
            isCheckedOut: bookingInfo.isCheckedOut,
            isOverstaying
          },
          expectedCheckIn: bookingInfo.checkIn,
          expectedCheckout: bookingInfo.checkOut
        }
      }

      // Room available
      return {
        id: room.id,
        roomNumber: room.roomNumber,
        roomName: room.type.name,
        floorName: room.floor.name,
        online_acPrice: room.online_acPrice,
        online_nonAcPrice: room.online_nonAcPrice,
        acPrice: Number(room.acPrice).toFixed(2),
        nonAcPrice: Number(room.nonAcPrice).toFixed(2),
        extraBedPrice,
        occupancy: room.occupancy,
        status: 'AVAILABLE',
        bookingDetails: null,
        expectedCheckIn: null,
        expectedCheckout: null
      }
    })

    log(`Final room count: ${formattedRooms.length}`)
    log('API SUCCESS: Returning room data')

    return NextResponse.json(formattedRooms, { status: 200 })
  } catch (error) {
    console.error('[ERROR FETCHING ROOMS]', error)
    throw error
  }
})
