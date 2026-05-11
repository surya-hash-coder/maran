// app/api/attendance/manual-leave/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const { employeeId, date, leaveType } = body

    if (!employeeId || !date || !leaveType) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const existing = await prisma.request_leave.findFirst({
      where: {
        employeeId,
        startDate: new Date(date),
        requestStatus: {
          in: [0, 1]
        }
      }
    })

    if (existing) {
      return NextResponse.json({ error: 'Leave already exists for this date' }, { status: 400 })
    }

    const leave = await prisma.request_leave.create({
      data: {
        employeeId,
        startDate: new Date(date),
        numberOfDays: 1,
        requestStatus: 1,
        leaveType: leaveType === 'paid-leave' ? 1 : 0,
        reason: 'Manually marked by admin',
        status: true
      }
    })

    return NextResponse.json({
      success: true,
      data: leave
    })
  } catch (error) {
    console.error(error)

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
