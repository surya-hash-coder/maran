// api/room/filter/route.ts
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextResponse } from 'next/server'

export const GET = withLogger(async (request: Request) => {
  const log = (label: string, data?: any) => console.log(`[DEBUG ${new Date().toISOString()}] ${label}`, data ?? '')

  try {
    const { searchParams } = new URL(request.url)
    const checkInDateTimeStr = searchParams.get('checkInDateTime')

    if (!checkInDateTimeStr) {
      return NextResponse.json({ message: 'checkInDateTime is required' }, { status: 400 })
    }

    const parsed = new Date(checkInDateTimeStr)
    if (isNaN(parsed.getTime())) {
      return NextResponse.json({ message: 'Invalid datetime format' }, { status: 400 })
    }

    const requestedMoment = new Date(
      Date.UTC(
        parsed.getUTCFullYear(),
        parsed.getUTCMonth(),
        parsed.getUTCDate(),
        parsed.getUTCHours(),
        parsed.getUTCMinutes(),
        parsed.getUTCSeconds()
      )
    )
    log('requestedMoment:', requestedMoment.toISOString())

    const futureLimit = new Date(requestedMoment.getTime() + 24 * 60 * 60 * 1000)
    log('futureLimit:', futureLimit.toISOString())

    // ── All active rooms ─────────────────────────────────────────────
    const allRooms = await prisma.room.findMany({
      where: { status: true },
      include: { type: true, floor: true }
    })

    const sharedSelect = {
      id: true,
      bookingref: true,
      bookingstatus: true,
      customer: { select: { name: true, phoneNumber: true, idNumber: true, address: true, companyName: true } },
      bookedRooms: {
        where: { status: true },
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
    } as const

    // ── Query 1: bookingstatus=1 bookings that MIGHT have active/overstay rooms ─
    // Fetch broadly — we filter per-room in JS below
    const status1Bookings = await prisma.booking.findMany({
      where: {
        bookingstatus: 1,
        status: true,
        bookedRooms: {
          some: {
            status: true,
            isCheckedOut: false,
            OR: [
              // active window
              { checkIn: { lte: requestedMoment }, checkOut: { gte: requestedMoment } },
              // overstay
              { checkOut: { lt: requestedMoment } },
              // upcoming within 24h
              { checkIn: { gt: requestedMoment, lte: futureLimit } }
            ]
          }
        }
      },
      select: sharedSelect
    })
    log(`status=1 bookings fetched: ${status1Bookings.length}`)

    // ── Query 2: bookingstatus=2 (advance) with checkIn within 24h → BLOCKED only ─
    const status2Bookings = await prisma.booking.findMany({
      where: {
        bookingstatus: 2, // ← advance bookings only
        status: true,
        bookedRooms: {
          some: {
            status: true,
            isCheckedOut: false,
            checkIn: { gt: requestedMoment, lte: futureLimit }
          }
        }
      },
      select: sharedSelect
    })
    log(`status=2 advance bookings (BLOCKED): ${status2Bookings.length}`)

    // ── Build occupied map with per-room window checks ───────────────
    type RoomStatus = 'BOOKED' | 'BLOCKED'
    type OccupancyInfo = {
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
      roomStatus: RoomStatus
    }

    const occupiedMap = new Map<number, OccupancyInfo>()

    // Pass 1 — status=1 rooms: determine BOOKED or BLOCKED per room individually
    for (const booking of status1Bookings) {
      for (const br of booking.bookedRooms) {
        if (br.isCheckedOut) continue

        // ── Per-room window check (this was the missing piece) ──────
        const isCurrentlyActive = br.checkIn <= requestedMoment && br.checkOut >= requestedMoment

        const isOverstaying = br.checkOut < requestedMoment && !br.isCheckedOut

        const isUpcoming = br.checkIn > requestedMoment && br.checkIn <= futureLimit

        // This specific room doesn't match any relevant condition — skip it
        if (!isCurrentlyActive && !isOverstaying && !isUpcoming) continue

        const roomStatus: RoomStatus = isCurrentlyActive || isOverstaying ? 'BOOKED' : 'BLOCKED'

        // BOOKED always beats BLOCKED
        const existing = occupiedMap.get(br.roomId)
        if (existing?.roomStatus === 'BOOKED' && roomStatus === 'BLOCKED') continue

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
          isCheckedOut: br.isCheckedOut,
          roomStatus
        })
      }
    }

    // Pass 2 — status=2 advance rooms → always BLOCKED, never overwrite BOOKED
    for (const booking of status2Bookings) {
      for (const br of booking.bookedRooms) {
        if (br.isCheckedOut) continue

        // Per-room: only add if this room's checkIn is in the future window
        const isUpcoming = br.checkIn > requestedMoment && br.checkIn <= futureLimit
        if (!isUpcoming) continue

        // Don't overwrite a BOOKED room
        if (occupiedMap.has(br.roomId)) continue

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
          isCheckedOut: br.isCheckedOut,
          roomStatus: 'BLOCKED'
        })
      }
    }

    log(`occupiedMap size: ${occupiedMap.size}`)

    // ── Extra bed price ──────────────────────────────────────────────
    const extraBed = await prisma.extraBed.findFirst()
    const extraBedPrice = extraBed ? Number(extraBed.price).toFixed(2) : '0.00'

    const now = new Date()

    const formattedRooms = allRooms.map(room => {
      const info = occupiedMap.get(room.id)
      const base = {
        id: room.id,
        roomNumber: room.roomNumber,
        roomName: room.type.name,
        floorName: room.floor.name,
        online_acPrice: room.online_acPrice,
        online_nonAcPrice: room.online_nonAcPrice,
        acPrice: Number(room.acPrice).toFixed(2),
        nonAcPrice: Number(room.nonAcPrice).toFixed(2),
        extraBedPrice,
        occupancy: room.occupancy
      }

      if (!info) {
        return { ...base, status: 'AVAILABLE', bookingDetails: null, expectedCheckIn: null, expectedCheckout: null }
      }

      return {
        ...base,
        status: info.roomStatus,
        bookingDetails: {
          bookingRef: info.bookingRef,
          customerName: info.customerName,
          phoneNumber: info.phoneNumber,
          idNumber: info.idNumber,
          address: info.address,
          companyName: info.companyName,
          checkIn: info.checkIn,
          checkOut: info.checkOut,
          bookingStatus: info.bookingStatus,
          adults: info.adults,
          children: info.children,
          extraBeds: info.extraBeds,
          bookedPrice: Number(info.bookedPrice).toFixed(2),
          isAc: info.isAc,
          isCheckedOut: info.isCheckedOut,
          isOverstaying: !info.isCheckedOut && info.checkOut < now
        },
        expectedCheckIn: info.checkIn,
        expectedCheckout: info.checkOut
      }
    })

    formattedRooms.forEach(r =>
      log(
        `Room ${r.roomNumber}: ${r.status}` +
          (r.bookingDetails
            ? ` | bStatus:${r.bookingDetails.bookingStatus} | in:${new Date(r.bookingDetails.checkIn).toISOString()} | out:${new Date(r.bookingDetails.checkOut).toISOString()}`
            : '')
      )
    )

    return NextResponse.json(formattedRooms, { status: 200 })
  } catch (error) {
    console.error('[ERROR FETCHING ROOMS]', error)
    throw error
  }
})
