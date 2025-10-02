// lib/scheduled-tasks.ts

import { PrismaClient } from '@prisma/client'
import cron from 'node-cron'
import { pushInventoryToMMT, pushRatesToMMT } from './mmt-helpers'

const prisma = new PrismaClient()
interface MMTInventoryData {
  hotelId: string
  rooms: {
    roomTypeId: number
    dates: {
      date: string
      availableCount: number
    }[]
  }[]
}

interface MMTRateData {
  hotelId: string
  rates: {
    roomTypeId: number
    dates: {
      date: string
      acPrice: number
      nonAcPrice: number
      onlineAcPrice?: number
      onlineNonAcPrice?: number
    }[]
  }[]
}
// Daily inventory sync (runs at 2 AM)
export function scheduleInventorySync() {
  cron.schedule('0 2 * * *', async () => {
    console.log('Starting daily inventory sync...')

    try {
      // Get next 30 days of data
      const today = new Date()
      const next30Days = new Date(today)
      next30Days.setDate(today.getDate() + 30)

      // Get all room types
      const roomTypes = await prisma.roomtype.findMany({
        include: {
          rooms: {
            where: { status: true }
          }
        }
      })

      const inventoryData: MMTInventoryData = {
        hotelId: process.env.MMT_HOTEL_ID!,
        rooms: []
      }

      for (const roomType of roomTypes) {
        const dates = []

        // Generate dates for next 30 days
        for (let d = new Date(today); d <= next30Days; d.setDate(d.getDate() + 1)) {
          const dateStr = d.toISOString().split('T')[0]

          // Calculate available rooms for this date
          const bookedCount = await prisma.bookingRoom.count({
            where: {
              room: { typeId: roomType.id },
              checkIn: { lte: d },
              checkOut: { gt: d },
              status: true,
              isCheckedOut: false
            }
          })

          const availableCount = Math.max(0, roomType.rooms.length - bookedCount)

          dates.push({
            date: dateStr,
            availableCount
          })
        }

        inventoryData.rooms.push({
          roomTypeId: roomType.id,
          dates
        })
      }

      await pushInventoryToMMT(inventoryData)
      console.log('Inventory sync completed successfully')
    } catch (error) {
      console.error('Inventory sync failed:', error)
    }
  })
}

// Daily rate sync (runs at 2:30 AM)
export function scheduleRateSync() {
  cron.schedule('30 2 * * *', async () => {
    console.log('Starting daily rate sync...')

    try {
      const today = new Date()
      const next30Days = new Date(today)
      next30Days.setDate(today.getDate() + 30)

      const roomTypes = await prisma.roomtype.findMany({
        include: {
          rooms: {
            where: { status: true },
            take: 1 // Get one room for pricing reference
          }
        }
      })

      const rateData: MMTRateData = {
        hotelId: process.env.MMT_HOTEL_ID!,
        rates: []
      }

      for (const roomType of roomTypes) {
        if (roomType.rooms.length === 0) continue

        const room = roomType.rooms[0]
        const dates = []

        for (let d = new Date(today); d <= next30Days; d.setDate(d.getDate() + 1)) {
          const dateStr = d.toISOString().split('T')[0]

          dates.push({
            date: dateStr,
            acPrice: Number(room.acPrice),
            nonAcPrice: Number(room.nonAcPrice),
            onlineAcPrice: Number(room.online_acPrice),
            onlineNonAcPrice: Number(room.online_nonAcPrice)
          })
        }

        rateData.rates.push({
          roomTypeId: roomType.id,
          dates
        })
      }

      await pushRatesToMMT(rateData)
      console.log('Rate sync completed successfully')
    } catch (error) {
      console.error('Rate sync failed:', error)
    }
  })
}
