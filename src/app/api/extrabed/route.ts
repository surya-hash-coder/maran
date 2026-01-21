// app/api/extrabeds/price/route.ts
import { NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async () => {
  try {
    const extraBeds = await prisma.extraBed.findMany({
      select: {
        id: true,
        price: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    if (!extraBeds || extraBeds.length === 0) {
      return NextResponse.json({ message: 'No extra bed prices found' }, { status: 404 })
    }

    // Convert Decimal to string for safe serialization
    const formattedExtraBeds = extraBeds.map(bed => ({
      ...bed,
      price: bed.price.toString()
    }))

    return NextResponse.json(formattedExtraBeds)
  } catch (error) {
    console.error('Error fetching extra bed prices:', error)
    throw error
  }
})
