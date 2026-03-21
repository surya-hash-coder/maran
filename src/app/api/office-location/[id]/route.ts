// app/api/office-location/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'

// PUT /api/office-location/[id] — update the office location
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    // Await params if it's a promise (for Next.js 15+)
    const { id: idParam } = await params
    const id = parseInt(idParam, 10)

    if (isNaN(id)) {
      return NextResponse.json({ message: 'Invalid ID' }, { status: 400 })
    }

    const body = await request.json()
    const { name, latitude, longitude, radius, address, isActive } = body

    if (!name || latitude === undefined || longitude === undefined) {
      return NextResponse.json({ message: 'name, latitude and longitude are required.' }, { status: 400 })
    }

    const existing = await prisma.officeLocation.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ message: 'Office location not found.' }, { status: 404 })
    }

    const updated = await prisma.officeLocation.update({
      where: { id },
      data: {
        name,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        radius: radius !== undefined ? parseFloat(radius) : existing.radius,
        address: address || null,
        isActive: isActive !== undefined ? isActive : existing.isActive
      }
    })

    return NextResponse.json({
      success: true,
      data: updated,
      message: 'Office location updated successfully'
    })
  } catch (error) {
    console.error('[PUT /api/office-location/[id]]', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error'
      },
      { status: 500 }
    )
  }
}

// GET /api/office-location/[id] — get single office location
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    // Await params if it's a promise (for Next.js 15+)
    const { id: idParam } = await params
    const id = parseInt(idParam, 10)

    if (isNaN(id)) {
      return NextResponse.json({ message: 'Invalid ID' }, { status: 400 })
    }

    const officeLocation = await prisma.officeLocation.findUnique({
      where: { id }
    })

    if (!officeLocation) {
      return NextResponse.json({ message: 'Office location not found' }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      data: officeLocation
    })
  } catch (error) {
    console.error('[GET /api/office-location/[id]]', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error'
      },
      { status: 500 }
    )
  }
}

// DELETE /api/office-location/[id] — delete office location (soft delete)
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    // Await params if it's a promise (for Next.js 15+)
    const { id: idParam } = await params
    const id = parseInt(idParam, 10)

    if (isNaN(id)) {
      return NextResponse.json({ message: 'Invalid ID' }, { status: 400 })
    }

    const existing = await prisma.officeLocation.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ message: 'Office location not found.' }, { status: 404 })
    }

    // Soft delete - set isActive to false
    const deleted = await prisma.officeLocation.update({
      where: { id },
      data: { isActive: false }
    })

    return NextResponse.json({
      success: true,
      data: deleted,
      message: 'Office location deleted successfully'
    })
  } catch (error) {
    console.error('[DELETE /api/office-location/[id]]', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error'
      },
      { status: 500 }
    )
  }
}

// PATCH /api/office-location/[id] — toggle active status
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    // Await params if it's a promise (for Next.js 15+)
    const { id: idParam } = await params
    const id = parseInt(idParam, 10)

    if (isNaN(id)) {
      return NextResponse.json({ message: 'Invalid ID' }, { status: 400 })
    }

    const body = await request.json()
    const { isActive } = body

    if (isActive === undefined) {
      return NextResponse.json({ message: 'isActive field is required' }, { status: 400 })
    }

    const existing = await prisma.officeLocation.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ message: 'Office location not found.' }, { status: 404 })
    }

    const updated = await prisma.officeLocation.update({
      where: { id },
      data: { isActive }
    })

    return NextResponse.json({
      success: true,
      data: updated,
      message: `Office location ${isActive ? 'activated' : 'deactivated'} successfully`
    })
  } catch (error) {
    console.error('[PATCH /api/office-location/[id]]', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error'
      },
      { status: 500 }
    )
  }
}
