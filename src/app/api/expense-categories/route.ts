// import { prisma } from '@/libs/prisma'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'

export const GET = withLogger(async () => {
  try {
    const categories = await prisma.expenseCategory.findMany({
      orderBy: { name: 'asc' }
    })
    return NextResponse.json(categories)
  } catch (error) {
    throw error
  }
})

export const POST = withLogger(async (request: NextRequest) => {
  try {
    const { name, description } = await request.json()

    const newCategory = await prisma.expenseCategory.create({
      data: {
        name,
        description,
        status: 1 // Default to active
      }
    })

    return NextResponse.json(newCategory, { status: 201 })
  } catch (error) {
    throw error
  }
})

export const PUT = withLogger(async (request: NextRequest) => {
  try {
    const { id, ...updateData } = await request.json()

    const updatedCategory = await prisma.expenseCategory.update({
      where: { id },
      data: updateData
    })

    return NextResponse.json(updatedCategory)
  } catch (error) {
    throw error
  }
})

export const DELETE = withLogger(async (request: NextRequest) => {
  try {
    const { id } = await request.json()

    // Soft delete (set status to 0)
    const deletedCategory = await prisma.expenseCategory.update({
      where: { id },
      data: { status: 0 }
    })

    return NextResponse.json({
      message: 'Category deactivated successfully',
      category: deletedCategory
    })
  } catch (error) {
    throw error
  }
})
