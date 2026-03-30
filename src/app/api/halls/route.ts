import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

const TIMEZONE = 'Asia/Kolkata'

export const GET = withLogger(async () => {
  try {
    // const todayIST = toZonedTime(new Date(), TIMEZONE);
    // const todayDateOnly = startOfDay(todayIST)

    const halls = await prisma.party_hall.findMany({
      where: {
        status: true
      },
      orderBy: {
        id: 'asc'
      }
    })

    // console.log('Halls data',halls);
    // const formattedHalls = halls.map(hall => {
    //     id: hall.id,
    //     hallNumber: hall.hallNumber,
    //     isAc: hall.isAc,
    //     acPrice: Number(hall.acPrice).toFixed(2),
    // })
    return NextResponse.json(halls, { status: 200 })
  } catch (error) {
    console.error('Error fetching halls', error)
    throw error
  }
})

// POST - create new Hall
export const POST = withLogger(async (request: NextRequest) => {
  try {
    const hallData = await request.json()
    if (!hallData || typeof hallData !== 'object' || Array.isArray(hallData)) {
      return NextResponse.json({ message: 'Invalid request body' }, { status: 400 })
    }

    const requiredFields = ['hallNumber', 'acPrice', 'nonAcPrice', 'isAc']

    const missing = requiredFields.filter(field => !(field in hallData))
    if (missing.length > 0) {
      return NextResponse.json({ message: `Missing fields: ${missing.join(', ')}` }, { status: 400 })
    }

    const newHall = await prisma.party_hall.create({
      data: {
        hallNumber: hallData.hallNumber,
        acPrice: Number(hallData.acPrice),
        nonAcPrice: Number(hallData.nonAcPrice),
        isAc: hallData.isAc === true,
        updatedAt: new Date()
      }
    })
    return NextResponse.json({ data: newHall }, { status: 201 })
  } catch (error) {
    console.error('Error creating hall:', error)
    throw error
  }
})

// PUT - Update existing hall
export const PUT = withLogger(async (request: NextRequest) => {
  try {
    const { searchParams } = new URL(request.url)
    const hallId = parseInt(searchParams.get('id') || '0')
    if (isNaN(hallId) || hallId <= 0) {
      return NextResponse.json({ message: 'Invalid hall ID' }, { status: 400 })
    }

    const hallData = await request.json()
    console.log('Hall Data', hallData)

    const updatedHall = await prisma.party_hall.update({
      where: { id: hallId },
      data: {
        hallNumber: hallData.hallNumber,
        acPrice: Number(hallData.acPrice),
        nonAcPrice: Number(hallData.nonAcPrice),
        isAc: hallData.isAc === true,
        updatedAt: new Date()
      }
    })

    return NextResponse.json(updatedHall, { status: 200 })
  } catch (error) {
    console.error('Error updating hall:', error)
    throw error
  }
})

// DELETE - Delete hall by ID
export const DELETE = withLogger(async (request: NextRequest) => {
  try {
    const { searchParams } = new URL(request.url)
    const hallId = parseInt(searchParams.get('id') || '0')

    if (isNaN(hallId)) {
      return NextResponse.json({ message: 'Invalid hall ID' }, { status: 400 })
    }

    const existingHall = await prisma.party_hall.findUnique({
      where: { id: hallId }
    })

    if (!existingHall) {
      return NextResponse.json({ message: 'Hall not found' }, { status: 404 })
    }

    const updatedHall = await prisma.party_hall.update({
      where: { id: hallId },
      data: { status: false }
    })

    return NextResponse.json(
      {
        message: 'Hall deactivated successfully',
        hall: updatedHall
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('Error deactivating hall', error)
    throw error
  }
})
