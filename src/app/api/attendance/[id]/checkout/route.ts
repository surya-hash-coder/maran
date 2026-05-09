import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'

// PUT /api/attendance/[id]/checkout
// export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
//   try {
//     const { id } = await params
//     const { checkoutTime } = await request.json()

//     const attendanceId = parseInt(id) // ✅ FIX

//     if (isNaN(attendanceId)) {
//       return NextResponse.json({ error: 'Invalid attendance ID' }, { status: 400 })
//     }

//     const updated = await prisma.attendance.update({
//       where: { id: attendanceId },
//       data: {
//         checkOutTime: new Date(checkoutTime)
//       }
//     })

//     return NextResponse.json({ success: true, data: updated })
//   } catch (error) {
//     return NextResponse.json({ error: 'Failed to update checkout time' }, { status: 500 })
//   }
// }

// DELETE /api/attendance/[id]/checkout
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params

    const attendanceId = parseInt(id)

    if (isNaN(attendanceId)) {
      return NextResponse.json({ error: 'Invalid attendance ID' }, { status: 400 })
    }

    const existing = await prisma.attendance.findFirst({
      where: {
        id: attendanceId,
        status: true
      }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Attendance not found' }, { status: 404 })
    }

    const updated = await prisma.attendance.update({
      where: {
        id: attendanceId
      },
      data: {
        checkOutTime: null,
        checkOutPhoto: null,
        checkOutLat: null,
        checkOutLng: null
      }
    })

    return NextResponse.json({
      success: true,
      data: updated
    })
  } catch (error) {
    console.error(error)

    return NextResponse.json(
      {
        error: 'Failed to delete checkout time'
      },
      { status: 500 }
    )
  }
}
