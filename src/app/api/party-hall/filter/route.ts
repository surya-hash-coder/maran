import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextResponse } from 'next/server'

export const GET = withLogger(async (request: Request) => {
  try {
    const { searchParams } = new URL(request.url)

    const startStr = searchParams.get('startDateTime')
    const endStr = searchParams.get('endDateTime')

    if (!startStr || !endStr) {
      return NextResponse.json({ message: 'startDateTime and endDateTime required' }, { status: 400 })
    }

    const start = new Date(startStr)
    const end = new Date(endStr)

    if (start >= end) {
      return NextResponse.json({ message: 'Invalid time range' }, { status: 400 })
    }

    const [halls, overlappingBookings, tax] = await Promise.all([
      prisma.party_hall.findMany({
        where: { status: true }
      }),

      prisma.party_hall_booking.findMany({
        where: {
          status: true,
          booking_status: { in: [0, 1] },
          AND: [{ startDateTime: { lt: end } }, { endDateTime: { gt: start } }]
        }
      }),

      prisma.tax.findFirst({
        where: { name: 'hall' }, // or 'room' based on your DB
        select: { percentage: true }
      })
    ])

    // ── Map occupied halls ────────────────
    const occupiedMap = new Map<number, any>()

    for (const booking of overlappingBookings) {
      const hallId = booking.hallId

      const hallStatus =
        booking.booking_status === 1 ? 'BOOKED' : booking.booking_status === 2 ? 'BLOCKED' : 'AVAILABLE'

      const existing = occupiedMap.get(hallId)

      // BOOKED > BLOCKED
      if (existing?.status === 'BOOKED' && hallStatus === 'BLOCKED') continue

      occupiedMap.set(hallId, {
        id: booking.id,
        name: booking.name,
        mobile: booking.mobile,
        functionName: booking.function_name,
        start: booking.startDateTime.toISOString(),
        end: booking.endDateTime.toISOString(),
        status: hallStatus
      })
    }

    // ── Final Response ────────────────────
    const result = halls.map(hall => {
      const info = occupiedMap.get(hall.id)

      const base = {
        id: hall.id,
        hallNumber: hall.hallNumber,
        pricePerHour: hall.nonAcPrice,
        acPrice: hall.acPrice,
        nonAcPrice: hall.nonAcPrice,
        isAc: hall.isAc
      }

      if (!info) {
        return {
          ...base,
          status: 'AVAILABLE',
          bookingDetails: null
        }
      }

      return {
        ...base,
        status: info.status,
        bookingDetails: info
      }
    })

    return NextResponse.json({
      halls: result,
      taxPercent: tax?.percentage ?? 0
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ message: 'Server error' }, { status: 500 })
  }
})
