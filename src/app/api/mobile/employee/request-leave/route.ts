import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { employeeAuthMiddleware } from '@/libs/employeauth'
import { withLogger } from '@/libs/withlogger'

export const POST = withLogger(async (request: NextRequest) => {
  try {
    const auth = await employeeAuthMiddleware(request)
    if (auth instanceof NextResponse) return auth

    const { employeeId } = auth

    console.log('id', employeeId)
    const body = await request.json()
    const { startDate, numberOfDays, reason } = body

    console.log('All data', startDate, numberOfDays, reason)
    if (!startDate || !numberOfDays || !reason) {
      return NextResponse.json(
        { success: false, message: 'start date, no of days and reason is required' },
        { status: 400 }
      )
    }
    if (numberOfDays <= 0 || numberOfDays > 30) {
      return NextResponse.json({ success: false, message: 'Invalid number of days' }, { status: 400 })
    }

    const start = new Date(startDate + 'T00:00:00.000Z')

    const end = new Date(start)
    end.setUTCDate(start.getUTCDate() + (numberOfDays - 1))

    const existingLeave = (await prisma.$queryRaw`
    SELECT id
    FROM request_leave
    WHERE employee_id = ${employeeId}
    AND request_status IN (0,1)
    AND DATE_ADD(start_date, INTERVAL number_of_days - 1 DAY) >= ${start}
    AND start_date <= ${end}
    LIMIT 1
    `) as { id: number }[]

    if (existingLeave.length > 0) {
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
})

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const auth = await employeeAuthMiddleware(request)
    if (auth instanceof NextResponse) return auth

    const { employeeId } = auth

    const { searchParams } = new URL(request.url)
    const month = Number(searchParams.get('month'))
    const year = Number(searchParams.get('year'))

    if (!employeeId || employeeId <= 0) {
      return NextResponse.json({ success: false, message: 'Invalid employee Id' }, { status: 400 })
    }

    const start = new Date(Date.UTC(year, month - 1, 1))
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59))

    const now = new Date()

    const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))

    await prisma.request_leave.updateMany({
      where: {
        employeeId, // important: only update this user's leaves
        requestStatus: 0, // pending
        startDate: {
          lt: todayUTC
        }
      },
      data: {
        requestStatus: 2,
        userId: null
      }
    })

    const res = await prisma.request_leave.findMany({
      where: {
        employeeId,
        status: true,
        startDate: {
          gte: start,
          lte: end
        }
      },
      select: {
        id: true,
        startDate: true,
        numberOfDays: true,
        requestStatus: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    const formatted = res.map(leave => ({
      id: leave.id,
      startDate: leave.startDate,
      numberOfDays: leave.numberOfDays,
      status: leave.requestStatus
    }))

    return NextResponse.json({
      success: true,
      data: formatted
    })
  } catch (error) {
    console.error(error)

    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 })
  }
})
