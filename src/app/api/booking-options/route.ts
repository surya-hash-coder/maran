// app/api/booking-options/route.ts
import { NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async () => {
  try {
    // Fetch both lists in parallel
    const [purposes, bookingTypes] = await Promise.all([
      prisma.purposeOfVisit.findMany({
        select: {
          id: true,
          name: true
        },
        orderBy: {
          name: 'asc'
        }
      }),
      prisma.bookingType.findMany({
        select: {
          id: true,
          name: true
        },
        orderBy: {
          name: 'asc'
        }
      })
    ])

    return NextResponse.json(
      {
        purposes,
        bookingTypes
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('Error fetching booking options:', error)
    throw error
  }
})
