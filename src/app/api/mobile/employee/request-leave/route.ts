import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { employeeAuthMiddleware } from '@/libs/employeauth'

export async function POST(request: NextRequest) {
  try {
    const auth = await employeeAuthMiddleware(request)
    if (auth instanceof NextResponse) return auth

    const { employeeId } = auth

    const body = await request.json()
    const { startDate, numberOfDays, reason } = body

    if (!startDate || !numberOfDays || !reason) {
      return NextResponse.json(
        { success: false, message: 'start date, end date and reason is required' },
        { status: 400 }
      )
    }
    if (numberOfDays <= 0 || numberOfDays > 30) {
      return NextResponse.json({ success: false, message: 'Invalid number of days' }, { status: 400 })
    }

    const start = new Date(startDate)

    if (isNaN(start.getTime())) {
      return NextResponse.json({ success: false, message: 'Invalid date format' }, { status: 400 })
    }

    const end = new Date(start)
    end.setDate(start.getDate() + (numberOfDays - 1))

    // prevent overlapping leave
    const existingLeave = await prisma.request_leave.findFirst({
      where: {
        employeeId,
        requestStatus: {
          in: [0, 1] // pending or approved
        },
        OR: [
          {
            startDate: { lte: end }
          }
        ]
      }
    })

    if (existingLeave) {
      return NextResponse.json({ success: false, message: 'Leave already requested for these dates' }, { status: 400 })
    }

    const leave_req = await prisma.request_leave.create({
      data: {
        employeeId,
        startDate: start,
        numberOfDays: Number(numberOfDays),
        reason,
        requestStatus: 0 // 0 = pending
      }
    })

    return NextResponse.json({
      success: true,
      message: 'Leave request submitted',
      data: leave_req
    })
  } catch (error) {
    console.error('Leave request error:', error)

    return NextResponse.json({ success: false, message: 'Something went wrong' }, { status: 500 })
  }
}
