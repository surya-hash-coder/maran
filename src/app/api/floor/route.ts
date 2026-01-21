import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async () => {
  try {
    const floors = await prisma.floornumber.findMany({
      orderBy: {
        id: 'asc' // Sort by ID in ascending order
      }
    })

    return NextResponse.json({ data: floors }, { status: 200 })
  } catch (error) {
    throw error
  }
})

export const POST = withLogger(async (request: NextRequest) => {
  try {
    const { name } = await request.json()
    const newRoomType = await prisma.roomtype.create({
      data: { name }
    })
    return NextResponse.json({ message: 'Room Type Added', newRoomType }, { status: 201 })
  } catch (error) {
    throw error
  }
})

export const DELETE = withLogger(async (request: NextRequest) => {
  try {
    const { id } = await request.json()
    await prisma.roomtype.delete({
      where: { id: Number(id) }
    })
    return NextResponse.json({ message: 'Room Type Deleted' }, { status: 200 })
  } catch (error) {
    throw error
  }
})
