import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { employeeAuthMiddleware } from '@/libs/employeauth'
import { withLogger } from '@/libs/withlogger'

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_URL
const HALF_DAY_PRESENT_HOURS: any = process.env.HALF_DAY_PRESENT_HOURS || 4.5

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const auth = await employeeAuthMiddleware(request)
    if (auth instanceof NextResponse) return auth

    const { employeeId } = auth

    /* ---------------- QUERY PARAMS ---------------- */

    const searchParams = request.nextUrl.searchParams
    const month = searchParams.get('month')
    const year = searchParams.get('year')

    console.log('month', month, year)
    if (!month || !year) {
      return NextResponse.json({ error: 'Month and year required' }, { status: 400 })
    }

    const yearNum = parseInt(year)
    const monthNum = parseInt(month)

    const startDate = new Date(Date.UTC(yearNum, monthNum - 1, 1))
    const endDate = new Date(Date.UTC(yearNum, monthNum, 0, 23, 59, 59))

    /* ---------------- FETCH SINGLE EMPLOYEE ---------------- */

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        id: true,
        createdAt: true,
        attendances: {
          where: {
            date: {
              gte: startDate,
              lte: endDate
            }
          },
          select: {
            date: true,
            checkInTime: true,
            checkOutTime: true,
            checkInPhoto: true,
            checkOutPhoto: true
          }
        }
      }
    })

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 })
    }

    /* ---------------- CALCULATE ---------------- */

    const daysInMonth = new Date(yearNum, monthNum, 0).getDate()

    const dailyStatus: Record<string, string> = {}
    const dailyDetails: Record<string, any> = {}

    const attendanceMap = new Map()

    employee.attendances.forEach(att => {
      const day = new Date(att.date).getUTCDate().toString()
      attendanceMap.set(day, att)
    })

    const today = new Date()
    const todayUTC = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
    const created = new Date(employee.createdAt)
    const joinDateUTC = new Date(Date.UTC(created.getUTCFullYear(), created.getUTCMonth(), created.getUTCDate()))
    for (let day = 1; day <= daysInMonth; day++) {
      const attendance = attendanceMap.get(day.toString())

      const currentDate = new Date(Date.UTC(yearNum, monthNum - 1, day))

      const isFutureDate = currentDate > todayUTC
      const isToday = currentDate.getTime() === todayUTC.getTime()
      const isBeforeJoin = currentDate < joinDateUTC
      // ✅ future date → no color
      if (isFutureDate || isToday || isBeforeJoin) {
        dailyStatus[day] = 'none'
        dailyDetails[day] = null
        continue
      }

      if (!attendance) {
        dailyStatus[day] = 'absent'
        dailyDetails[day] = null
        continue
      }

      const hasCheckIn = !!attendance.checkInTime
      const hasCheckOut = !!attendance.checkOutTime

      let workingHours = 0

      if (hasCheckIn && hasCheckOut) {
        const checkIn = new Date(attendance.checkInTime)
        const checkOut = new Date(attendance.checkOutTime)

        workingHours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60)
      }

      dailyDetails[day] = {
        checkInTime: attendance.checkInTime ? attendance.checkInTime.toISOString() : null,
        checkOutTime: attendance.checkOutTime ? attendance.checkOutTime.toISOString() : null,
        checkInPhoto: attendance.checkInPhoto ? `${BASE_URL}/${attendance.checkInPhoto}` : null,
        checkOutPhoto: attendance.checkOutPhoto ? `${BASE_URL}/${attendance.checkOutPhoto}` : null
      }

      if (hasCheckIn && !hasCheckOut) {
        dailyStatus[day] = 'present'
      } else if (workingHours >= HALF_DAY_PRESENT_HOURS) {
        dailyStatus[day] = 'present'
      } else if (workingHours > 0) {
        dailyStatus[day] = 'half-day'
      } else {
        dailyStatus[day] = 'absent'
      }
    }

    /* ---------------- COUNTS ---------------- */

    let present = 0
    let absent = 0
    let half = 0

    Object.values(dailyStatus).forEach(status => {
      if (status === 'present') present++
      else if (status === 'absent') absent++
      else if (status === 'half-day') half++
    })

    return NextResponse.json({
      present,
      absent,
      half,
      dailyStatus,
      dailyDetails
    })
  } catch (error) {
    console.error(error)

    return NextResponse.json({ error: 'Failed to fetch attendance' }, { status: 500 })
  }
})
