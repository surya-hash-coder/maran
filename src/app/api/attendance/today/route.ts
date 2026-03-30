import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'

export const GET = withLogger(async (request: NextRequest) => {
  try {
    // Get today's date range
    const today = new Date()
    const todayStart = new Date(today.setHours(0, 0, 0, 0))
    const todayEnd = new Date(today.setHours(23, 59, 59, 999))

    const attendances = await prisma.attendance.findMany({
      where: {
        date: {
          gte: todayStart,
          lte: todayEnd
        }
      },
      include: {
        employee: {
          select: { name: true }
        }
      }
    })

    const attendanceData = attendances.map(att => ({
      id: att.id,
      employeeName: att.employee.name,
      checkinTime: att.checkInTime,
      checkoutTime: att.checkOutTime
    }))

    return NextResponse.json({ attendanceData })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch attendance' }, { status: 500 })
  }
})
