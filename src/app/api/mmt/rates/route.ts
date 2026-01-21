// app/api/mmt/rates/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

// UpdateRates: Push price per room per night
export const POST = withLogger(async (request: NextRequest) => {
  try {
    const { hotelId, rates, dateRange } = await request.json()

    if (!hotelId || !rates || !dateRange) {
      return NextResponse.json({ error: 'Missing required fields: hotelId, rates, dateRange' }, { status: 400 })
    }

    const rateUpdates = []

    for (const rateData of rates) {
      const { roomTypeId, dates } = rateData

      // Get room type details
      const roomType = await prisma.roomtype.findUnique({
        where: { id: roomTypeId },
        include: {
          rooms: {
            where: { status: true },
            select: {
              id: true,
              acPrice: true,
              nonAcPrice: true,
              online_acPrice: true,
              online_nonAcPrice: true,
              isAc: true
            }
          }
        }
      })

      if (!roomType) {
        continue
      }

      for (const dateInfo of dates) {
        const { date, acPrice, nonAcPrice, onlineAcPrice, onlineNonAcPrice } = dateInfo

        // Calculate average prices for the room type
        const avgRoom = roomType.rooms[0] // Get base pricing from first room

        rateUpdates.push({
          date,
          roomTypeId,
          roomTypeName: roomType.name,
          rates: {
            acPrice: onlineAcPrice || avgRoom?.online_acPrice || avgRoom?.acPrice,
            nonAcPrice: onlineNonAcPrice || avgRoom?.online_nonAcPrice || avgRoom?.nonAcPrice,
            standardAcPrice: avgRoom?.acPrice,
            standardNonAcPrice: avgRoom?.nonAcPrice
          },
          currency: 'INR'
        })
      }
    }

    return NextResponse.json({
      success: true,
      hotelId,
      rates: rateUpdates,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Rate update error:', error)
    throw error
  }
})
