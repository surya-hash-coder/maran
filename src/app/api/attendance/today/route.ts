import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'

export const GET = withLogger(async (request: NextRequest) => {
  try {
    // Get today's date range
    const today = new Date()
    const todayStart = new Date(today.setHours(0, 0, 0, 0))
    const todayEnd = new Date(today.setHours(23, 59, 59, 999))

    const employees = await prisma.employee.findMany({
      where: { status: true },
      select: {
        id: true,
        name: true
      }
    })

    const attendances = await prisma.attendance.findMany({
      where: {
        date: {
          gte: todayStart,
          lte: todayEnd
        },
        status: true
      }
    })

    const attendanceData = employees.map(emp => {
      const record = attendances.find(a => a.employeeId === emp.id)
      return {
        id: record?.id ?? `emd-${emp.id}`,
        employeeId: emp.id,
        employeeName: emp.name,
        checkinTime: record?.checkInTime ?? null,
        checkoutTime: record?.checkOutTime ?? null,
        checkinPhoto: record?.checkInPhoto ?? null,
        checkoutPhoto: record?.checkOutPhoto ?? null
      }
    })

    return NextResponse.json({ attendanceData })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch attendance' }, { status: 500 })
  }
})
