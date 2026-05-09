import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { employeeAuthMiddleware } from '@/libs/employeauth'
import { withLogger } from '@/libs/withlogger'

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_URL

const HALF_DAY_PRESENT_HOURS = Number(process.env.HALF_DAY_PRESENT_HOURS || 5)

const MIN_HALF_DAY_HOURS = 3

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const auth = await employeeAuthMiddleware(request)

    if (auth instanceof NextResponse) {
      return auth
    }

    const { employeeId } = auth

    /* ---------------- QUERY PARAMS ---------------- */

    const searchParams = request.nextUrl.searchParams

    const month = searchParams.get('month')
    const year = searchParams.get('year')

    if (!month || !year) {
      return NextResponse.json(
        {
          success: false,
          message: 'Month and year required'
        },
        { status: 400 }
      )
    }

    const monthNum = parseInt(month)
    const yearNum = parseInt(year)

    if (isNaN(monthNum) || isNaN(yearNum) || monthNum < 1 || monthNum > 12) {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid month or year'
        },
        { status: 400 }
      )
    }

    const startDate = new Date(Date.UTC(yearNum, monthNum - 1, 1))

    const endDate = new Date(Date.UTC(yearNum, monthNum, 0, 23, 59, 59))

    /* ---------------- FETCH EMPLOYEE ---------------- */

    const employee = await prisma.employee.findUnique({
      where: {
        id: employeeId
      },
      select: {
        id: true,
        type: true, // 0 = regular, 1 = shift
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
      return NextResponse.json(
        {
          success: false,
          message: 'Employee not found'
        },
        { status: 404 }
      )
    }

    /* ---------------- PREPARE ---------------- */

    const daysInMonth = new Date(yearNum, monthNum, 0).getDate()

    const dailyStatus: Record<string, string> = {}

    const dailyDetails: Record<string, any> = {}

    const attendanceMap = new Map()

    employee.attendances.forEach(att => {
      const utcDay = new Date(att.date).getUTCDate().toString()

      attendanceMap.set(utcDay, att)
    })

    const now = new Date()

    const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))

    const joinDate = new Date(employee.createdAt)

    const joinDateUTC = new Date(Date.UTC(joinDate.getUTCFullYear(), joinDate.getUTCMonth(), joinDate.getUTCDate()))

    /* ---------------- COUNTERS ---------------- */

    let dayShift = 0
    let nightShift = 0
    let halfDay = 0
    let permission = 0
    let absent = 0

    /* ---------------- PROCESS DAYS ---------------- */

    for (let day = 1; day <= daysInMonth; day++) {
      const currentDate = new Date(Date.UTC(yearNum, monthNum - 1, day))

      const attendance = attendanceMap.get(day.toString())

      const isFutureDate = currentDate > todayUTC

      const isToday = currentDate.getTime() === todayUTC.getTime()

      const isBeforeJoin = currentDate < joinDateUTC

      // Future date / today / before joining
      if (isFutureDate || isToday || isBeforeJoin) {
        dailyStatus[day] = 'none'
        dailyDetails[day] = null
        continue
      }

      // No attendance
      if (!attendance) {
        dailyStatus[day] = 'absent'
        dailyDetails[day] = null
        absent++
        continue
      }

      const hasCheckIn = !!attendance.checkInTime
      const hasCheckOut = !!attendance.checkOutTime

      let workingHours = 0

      if (hasCheckIn && hasCheckOut) {
        const checkIn = new Date(attendance.checkInTime)

        const checkOut = new Date(attendance.checkOutTime)

        workingHours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60)

        // Prevent negative duration edge case
        if (workingHours < 0) {
          workingHours = 0
        }
      }

      /* ---------------- SHIFT TYPE ---------------- */

      let shiftType: string | null = null

      if (attendance.checkInTime) {
        const checkIn = new Date(attendance.checkInTime)

        const hour = checkIn.getHours()

        // Shift employee
        if (employee.type === 1) {
          shiftType = hour >= 18 || hour < 6 ? 'night-shift' : 'day-shift'
        } else {
          // Regular employee
          shiftType = 'day-shift'
        }
      }

      /* ---------------- STATUS LOGIC ---------------- */

      let status = 'absent'

      // Permission:
      // checked in but no checkout
      if (hasCheckIn && !hasCheckOut) {
        status = 'permission'
        permission++
      }

      // Full shift
      else if (hasCheckIn && hasCheckOut && workingHours >= HALF_DAY_PRESENT_HOURS) {
        status = shiftType || 'day-shift'

        if (status === 'night-shift') {
          nightShift++
        } else {
          dayShift++
        }
      }

      // Half day
      else if (
        hasCheckIn &&
        hasCheckOut &&
        workingHours >= MIN_HALF_DAY_HOURS &&
        workingHours < HALF_DAY_PRESENT_HOURS
      ) {
        status = 'half-day'
        halfDay++
      }

      // Less than 3 hours
      else if (hasCheckIn && hasCheckOut && workingHours < MIN_HALF_DAY_HOURS) {
        status = 'permission'
        permission++
      } else {
        status = 'absent'
        absent++
      }

      dailyStatus[day] = status

      dailyDetails[day] = {
        checkInTime: attendance.checkInTime ? attendance.checkInTime.toISOString() : null,

        checkOutTime: attendance.checkOutTime ? attendance.checkOutTime.toISOString() : null,

        checkInPhoto: attendance.checkInPhoto ? `${BASE_URL}/${attendance.checkInPhoto}` : null,

        checkOutPhoto: attendance.checkOutPhoto ? `${BASE_URL}/${attendance.checkOutPhoto}` : null,

        workingHours: Number(workingHours.toFixed(2)),

        employeeType: employee.type === 1 ? 'shift' : 'regular',

        shift: status === 'day-shift' || status === 'night-shift' ? status : null
      }
    }

    const approvedLeaves = await prisma.request_leave.findMany({
      where: {
        employeeId,
        requestStatus: 1,
        startDate: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        numberOfDays: true,
        leaveType: true,
        paidDays: true
      }
    })

    let paidLeaves = 0
    let unpaidLeaves = 0

    approvedLeaves.forEach(leave => {
      if (leave.leaveType === 1) {
        paidLeaves += leave.paidDays || leave.numberOfDays
      }

      if (leave.leaveType === 0) {
        unpaidLeaves += leave.numberOfDays
      }

      // mixed leave
      if (leave.leaveType === 1 && leave.paidDays && leave.paidDays < leave.numberOfDays) {
        unpaidLeaves += leave.numberOfDays - leave.paidDays
      }
    })

    return NextResponse.json({
      success: true,

      employeeType: employee.type,

      stats: {
        dayShift,
        nightShift,
        halfDay,
        permission,
        absent
      },

      leaveStatus: {
        paidLeaves,
        unpaidLeaves
      },

      dailyStatus,
      dailyDetails
    })
  } catch (error) {
    console.error('Attendance fetch error:', error)

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch attendance'
      },
      { status: 500 }
    )
  }
})
