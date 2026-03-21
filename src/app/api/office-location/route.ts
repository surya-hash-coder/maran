// app/api/office-location/route.ts
import { NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'

// GET /api/office-location — returns the single office location (or null)
export async function GET() {
  try {
    const location = await prisma.officeLocation.findFirst({
      orderBy: { createdAt: 'asc' }
    })
    return NextResponse.json(location)
  } catch (error) {
    console.error('[GET /api/office-location]', error)
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/office-location — creates a new office location (only if none exists)
export async function POST(request: Request) {
  try {
    const existing = await prisma.officeLocation.findFirst()
    if (existing) {
      return NextResponse.json(
        { message: 'An office location already exists. Please edit it instead.' },
        { status: 409 }
      )
    }

    const body = await request.json()
    const { name, latitude, longitude, radius, address } = body

    if (!name || latitude === undefined || longitude === undefined) {
      return NextResponse.json({ message: 'name, latitude and longitude are required.' }, { status: 400 })
    }

    const location = await prisma.officeLocation.create({
      data: {
        name,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        radius: radius ? parseFloat(radius) : 100,
        address: address || null
      }
    })

    return NextResponse.json(location, { status: 201 })
  } catch (error) {
    console.error('[POST /api/office-location]', error)
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
  }
}
