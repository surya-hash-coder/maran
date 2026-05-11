// import { NextRequest, NextResponse } from 'next/server'
// import { prisma } from '@/libs/prisma'

// export async function GET(request: NextRequest) {
//   try {
//     const searchParams = request.nextUrl.searchParams
//     const month = searchParams.get('month')
//     const year = searchParams.get('year')

//     if (!month || !year) {
//       return NextResponse.json({ error: 'Month and year are required' }, { status: 400 })
//     }

//     // Parse month and year
//     const yearNum = parseInt(year)
//     const monthNum = parseInt(month)

//     // Get start and end dates for the month (using UTC)
//     const startDate = new Date(Date.UTC(yearNum, monthNum - 1, 1, 0, 0, 0))
//     const endDate = new Date(Date.UTC(yearNum, monthNum, 0, 23, 59, 59))

//     const today = new Date()
//     const currentUTCDay = today.getUTCDate()
//     const currentUTCMonth = today.getUTCMonth() + 1
//     const currentUTCYear = today.getUTCFullYear()
//     const todayStart = new Date(Date.UTC(currentUTCYear, currentUTCMonth - 1, currentUTCDay, 0, 0, 0))
//     const todayEnd = new Date(Date.UTC(currentUTCYear, currentUTCMonth - 1, currentUTCDay, 23, 59, 59))
//     // Get all employees
//     const employees = await prisma.employee.findMany({
//       where: {
//         status: true,
//         isActive: true,
//         createdAt: {
//           lte: endDate
//         }
//       },
//       select: {
//         id: true,
//         name: true,
//         phone: true,
//         createdAt: true,
//         attendances: {
//           where: {
//             date: {
//               gte: startDate,
//               lte: endDate
//             }
//           },
//           select: {
//             id: true,
//             checkInTime: true,
//             checkOutTime: true,
//             date: true
//           }
//         }
//       }
//     })

//     // Get days in month
//     const daysInMonth = new Date(yearNum, monthNum, 0).getDate()
//     let presentEmployees: string[] = []
//     let absentEmployees: string[] = []

//     // Process attendance data
//     const reportData = employees.map(employee => {
//       const createdDate = new Date(employee.createdAt)
//       const createdUTCYear = createdDate.getUTCFullYear()
//       const createdUTCMonth = createdDate.getUTCMonth() + 1
//       const createdUTCDay = createdDate.getUTCDate()

//       const createdDateUTC = new Date(
//         Date.UTC(createdDate.getUTCFullYear(), createdDate.getUTCMonth(), createdDate.getUTCDate())
//       )
//       const dailyStatus: { [key: string]: 'present' | 'absent' | 'half-day' | 'none' } = {}
//       let presentDays = 0
//       let halfDays = 0
//       let totalWorkingHours = 0
//       let absentDays = 0

//       // Create a map of attendance by day number
//       const attendanceByDay = new Map()
//       employee.attendances.forEach(attendance => {
//         const day = new Date(attendance.date).getUTCDate().toString()
//         attendanceByDay.set(day, attendance)
//       })

//       const todayAttendance = employee.attendances.find(att => {
//         const d = new Date(att.date)
//         return d >= todayStart && d <= todayEnd
//       })

//       const isJoinedTodayOrBefore = createdDateUTC <= todayEnd

//       // ✅ TODAY STATUS CALCULATION
//       if (isJoinedTodayOrBefore) {
//         if (todayAttendance) {
//           const hasCheckIn = todayAttendance.checkInTime != null
//           const hasCheckOut = todayAttendance.checkOutTime != null

//           let workingHours = 0

//           if (todayAttendance.checkInTime && todayAttendance.checkOutTime) {
//             const checkIn = new Date(todayAttendance.checkInTime)
//             const checkOut = new Date(todayAttendance.checkOutTime)

//             workingHours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60)
//           }

//           if (hasCheckIn && !hasCheckOut) {
//             presentEmployees.push(employee.name)
//           } else if (hasCheckIn && hasCheckOut) {
//             if (workingHours >= 4) {
//               presentEmployees.push(employee.name)
//             } else {
//               presentEmployees.push(employee.name) // half-day treated as present
//             }
//           } else {
//             absentEmployees.push(employee.name)
//           }
//         } else {
//           absentEmployees.push(employee.name)
//         }
//       }

//       // Calculate attendance for each day of the month
//       for (let day = 1; day <= daysInMonth; day++) {
//         const dayStr = day.toString()
//         const attendance = attendanceByDay.get(dayStr)

//         const currentDateUTC = new Date(Date.UTC(yearNum, monthNum - 1, day))

//         const isFutureDate =
//           yearNum > currentUTCYear ||
//           (yearNum === currentUTCYear && monthNum > currentUTCMonth) ||
//           (yearNum === currentUTCYear && monthNum === currentUTCMonth && day > currentUTCDay)

//         const isBeforeCreated = currentDateUTC < createdDateUTC

//         if (isFutureDate || isBeforeCreated) {
//           dailyStatus[dayStr] = 'none'
//           continue
//         }
//         if (attendance) {
//           // Calculate working hours
//           const hasCheckIn = !!attendance.checkInTime
//           const hasCheckOut = !!attendance.checkOutTime

//           let workingHours = 0

//           if (hasCheckIn && hasCheckOut) {
//             const checkIn = new Date(attendance.checkInTime)
//             const checkOut = new Date(attendance.checkOutTime)

//             workingHours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60)
//             if (workingHours < 0) workingHours = 0
//           }

//           if (!workingHours && attendance.checkInTime && attendance.checkOutTime) {
//             const checkIn = new Date(attendance.checkInTime)
//             const checkOut = new Date(attendance.checkOutTime)
//             workingHours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60)
//           }

//           if (hasCheckIn && !hasCheckOut) {
//             // ✅ Only check-in → Present
//             dailyStatus[dayStr] = 'present'
//             presentDays++
//           } else if (hasCheckIn && hasCheckOut) {
//             // ✅ Full record → decide based on hours
//             if (workingHours >= 4) {
//               dailyStatus[dayStr] = 'present'
//               presentDays++
//               totalWorkingHours += Math.min(workingHours, 12)
//             } else {
//               dailyStatus[dayStr] = 'half-day'
//               halfDays++
//               totalWorkingHours += workingHours
//             }
//           } else {
//             // ❌ No valid check-in
//             dailyStatus[dayStr] = 'absent'
//             absentDays++
//           }
//         } else {
//           // ❌ No attendance record
//           dailyStatus[dayStr] = 'absent'
//           absentDays++
//         }
//         dailyDetails[key] = {
//           checkInTime: rec.checkInTime ? rec.checkInTime.toISOString() : null,
//           checkOutTime: rec.checkOutTime ? rec.checkOutTime.toISOString() : null,
//           checkInPhoto: rec.checkInPhoto ?? null, // stored path from DB
//           checkOutPhoto: rec.checkOutPhoto ?? null, // stored path from DB
//           checkInLat: rec.checkInLat ?? null,
//           checkInLng: rec.checkInLng ?? null,
//           checkOutLat: rec.checkOutLat ?? null,
//           checkOutLng: rec.checkOutLng ?? null
//         }
//       }

//       const isCurrentMonth = yearNum === currentUTCYear && monthNum === currentUTCMonth
//       const joiningDay = yearNum === createdUTCYear && monthNum === createdUTCMonth ? createdUTCDay : 1

//       const totalWorkingDays = isCurrentMonth ? currentUTCDay - joiningDay + 1 : daysInMonth - joiningDay + 1
//       const attendanceRate = totalWorkingDays > 0 ? ((presentDays + halfDays * 0.5) / totalWorkingDays) * 100 : 0

//       return {
//         employeeId: employee.id,
//         employeeName: employee.name,
//         employeePhone: employee.phone,
//         presentDays,
//         absentDays: totalWorkingDays - presentDays - halfDays,
//         halfDays,
//         totalWorkingHours: totalWorkingHours.toFixed(2),
//         attendanceRate: attendanceRate.toFixed(2),
//         dailyStatus,
//         dailyDetails
//       }
//     })

//     return NextResponse.json(reportData)
//   } catch (error) {
//     console.error('Error generating attendance report:', error)
//     return NextResponse.json({ error: 'Failed to generate attendance report' }, { status: 500 })
//   }
// }

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'

import { startOfMonth, endOfMonth, format, differenceInMinutes } from 'date-fns'

import { fromZonedTime, toZonedTime } from 'date-fns-tz'

const TIME_ZONE = 'Asia/Kolkata'

const HALF_DAY_PRESENT_HOURS = Number(process.env.HALF_DAY_PRESENT_HOURS || 4.5)

type AttendanceStatus =
  | 'day-shift'
  | 'absent'
  | 'half-day'
  | 'night-shift'
  | 'permission'
  | 'leave-pending'
  | 'leave-rejected'
  | 'paid-leave'
  | 'none'

type AttendanceMapValue = {
  attendance: any
}

function toIST(date: Date) {
  return toZonedTime(date, TIME_ZONE)
}

function getISTDateKey(date: Date) {
  return format(toIST(date), 'yyyy-MM-dd')
}

function getISTDay(date: Date) {
  return format(toIST(date), 'd')
}

function calculateWorkingHours(checkIn: Date | null, checkOut: Date | null) {
  if (!checkIn || !checkOut) return 0

  const minutes = differenceInMinutes(checkOut, checkIn)

  if (minutes <= 0) return 0

  return minutes / 60
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams

    const month = searchParams.get('month')
    const year = searchParams.get('year')

    if (!month || !year) {
      return NextResponse.json({ error: 'Month and year are required' }, { status: 400 })
    }

    const yearNum = parseInt(year)
    const monthNum = parseInt(month)

    // IST month boundaries
    const monthStartIST = startOfMonth(new Date(yearNum, monthNum - 1))

    const monthEndIST = endOfMonth(monthStartIST)

    // Convert IST boundaries -> UTC for DB query
    const startDateUTC = fromZonedTime(monthStartIST, TIME_ZONE)

    const endDateUTC = fromZonedTime(monthEndIST, TIME_ZONE)

    // Current IST date
    const nowIST = toIST(new Date())

    const todayKey = format(nowIST, 'yyyy-MM-dd')

    const currentISTMonth = Number(format(nowIST, 'MM'))
    const currentISTYear = Number(format(nowIST, 'yyyy'))

    const daysInMonth = new Date(yearNum, monthNum, 0).getDate()

    const employees = await prisma.employee.findMany({
      where: {
        status: true,
        isActive: true,
        createdAt: {
          lte: endDateUTC
        }
      },

      select: {
        id: true,
        name: true,
        phone: true,
        monthlySalary: true,
        createdAt: true,
        type: true,

        requestLeaves: {
          where: {
            status: true,
            startDate: {
              lte: endDateUTC
            }
          },
          select: {
            id: true,
            startDate: true,
            numberOfDays: true,
            requestStatus: true,
            leaveType: true,
            paidDays: true,
            reason: true
          }
        },

        attendances: {
          where: {
            status: true,
            date: {
              gte: startDateUTC,
              lte: endDateUTC
            }
          },

          select: {
            id: true,
            date: true,

            checkInTime: true,
            checkOutTime: true,

            checkInPhoto: true,
            checkOutPhoto: true,

            checkInLat: true,
            checkInLng: true,

            checkOutLat: true,
            checkOutLng: true
          },

          orderBy: {
            checkInTime: 'asc'
          }
        }
      }
    })

    const reportData = employees.map(employee => {
      const createdAtIST = toIST(employee.createdAt)

      const joiningDateKey = format(createdAtIST, 'yyyy-MM-dd')

      const dailyStatus: Record<string, AttendanceStatus> = {}

      const dailyDetails: Record<
        string,
        {
          checkInTime: string | null
          checkOutTime: string | null

          checkInPhoto: string | null
          checkOutPhoto: string | null

          checkInLat: number | null
          checkInLng: number | null

          checkOutLat: number | null
          checkOutLng: number | null

          leaveId?: number
          leaveReason?: string
          leaveStatus?: number
          leaveType?: number
        }
      > = {}

      const dailyLeaveRequests: Record<
        string,
        {
          id: number
          reason: string
          requestStatus: number
          leaveType: number
          numberOfDays: number
          startDate: Date | string
        }
      > = {}

      let presentDays = 0
      let halfDays = 0
      let absentDays = 0
      let totalWorkingHours = 0
      let permissionDays = 0
      let paidLeaveDays = 0
      let unpaidLeaveDays = 0

      const attendanceByDay = new Map<string, AttendanceMapValue>()

      // Build attendance map
      for (const attendance of employee.attendances) {
        if (!attendance.checkInTime) continue

        const checkInIST = toIST(attendance.checkInTime)

        const checkOutIST = attendance.checkOutTime ? toIST(attendance.checkOutTime) : null

        const checkInDateKey = format(checkInIST, 'yyyy-MM-dd')

        attendanceByDay.set(checkInDateKey, {
          attendance
        })
      }

      const leaveMap = new Map()

      for (const leave of employee.requestLeaves) {
        for (let i = 0; i < leave.numberOfDays; i++) {
          const leaveDate = toIST(new Date(leave.startDate))

          leaveDate.setDate(leaveDate.getDate() + i)

          const key = format(toIST(leaveDate), 'yyyy-MM-dd')

          leaveMap.set(key, leave)
        }
      }

      for (let day = 1; day <= daysInMonth; day++) {
        const dayStr = String(day)

        const currentDateKey = `${year}-${month.padStart(2, '0')}-${dayStr.padStart(2, '0')}`

        const isFutureDate = currentDateKey > todayKey

        const isBeforeJoining = currentDateKey < joiningDateKey

        if (isBeforeJoining) {
          dailyStatus[dayStr] = 'none'

          dailyDetails[dayStr] = {
            checkInTime: null,
            checkOutTime: null,

            checkInPhoto: null,
            checkOutPhoto: null,

            checkInLat: null,
            checkInLng: null,

            checkOutLat: null,
            checkOutLng: null
          }

          continue
        }

        const leave = leaveMap.get(currentDateKey)

        if (leave) {
          const isApproved = leave.requestStatus === 1
          const isPaidLeave = leave.leaveType === 1

          dailyLeaveRequests[dayStr] = {
            id: leave.id,
            reason: leave.reason,
            requestStatus: leave.requestStatus,
            leaveType: leave.leaveType,
            numberOfDays: leave.numberOfDays,
            startDate: leave.startDate
          }

          // APPROVED LEAVE ONLY
          if (isApproved) {
            dailyStatus[dayStr] = isPaidLeave ? 'paid-leave' : 'absent'

            dailyDetails[dayStr] = {
              checkInTime: null,
              checkOutTime: null,

              checkInPhoto: null,
              checkOutPhoto: null,

              checkInLat: null,
              checkInLng: null,

              checkOutLat: null,
              checkOutLng: null,

              leaveId: leave.id,
              leaveReason: leave.reason,
              leaveStatus: leave.requestStatus,
              leaveType: leave.leaveType
            }

            if (isPaidLeave) {
              paidLeaveDays++
            } else {
              unpaidLeaveDays++
            }

            continue
          }

          // PENDING LEAVE
          if (leave.requestStatus === 0) {
            dailyStatus[dayStr] = 'leave-pending'

            dailyDetails[dayStr] = {
              checkInTime: null,
              checkOutTime: null,

              checkInPhoto: null,
              checkOutPhoto: null,

              checkInLat: null,
              checkInLng: null,

              checkOutLat: null,
              checkOutLng: null,

              leaveId: leave.id,
              leaveReason: leave.reason,
              leaveStatus: leave.requestStatus,
              leaveType: leave.leaveType
            }

            continue
          }
        }

        if (isFutureDate) {
          dailyStatus[dayStr] = 'none'

          dailyDetails[dayStr] = {
            checkInTime: null,
            checkOutTime: null,

            checkInPhoto: null,
            checkOutPhoto: null,

            checkInLat: null,
            checkInLng: null,

            checkOutLat: null,
            checkOutLng: null
          }

          continue
        }

        const mappedAttendance = attendanceByDay.get(currentDateKey)

        const attendance = mappedAttendance?.attendance

        if (!attendance) {
          dailyStatus[dayStr] = 'absent'

          absentDays++

          dailyDetails[dayStr] = {
            checkInTime: null,
            checkOutTime: null,

            checkInPhoto: null,
            checkOutPhoto: null,

            checkInLat: null,
            checkInLng: null,

            checkOutLat: null,
            checkOutLng: null
          }

          continue
        }

        const hasCheckIn = !!attendance.checkInTime
        const hasCheckOut = !!attendance.checkOutTime

        const checkInIST = attendance.checkInTime ? toIST(attendance.checkInTime) : null

        const checkOutIST = attendance.checkOutTime ? toIST(attendance.checkOutTime) : null

        const workingHours = calculateWorkingHours(checkInIST, checkOutIST)

        const isNightShift =
          checkInIST && checkOutIST && format(checkInIST, 'yyyy-MM-dd') !== format(checkOutIST, 'yyyy-MM-dd')

        dailyDetails[dayStr] = {
          checkInTime: attendance.checkInTime?.toISOString() || null,

          checkOutTime: attendance.checkOutTime?.toISOString() || null,

          checkInPhoto: attendance.checkInPhoto || null,

          checkOutPhoto: attendance.checkOutPhoto || null,

          checkInLat: attendance.checkInLat ?? null,

          checkInLng: attendance.checkInLng ?? null,

          checkOutLat: attendance.checkOutLat ?? null,

          checkOutLng: attendance.checkOutLng ?? null
        }

        if (hasCheckIn && !hasCheckOut) {
          dailyStatus[dayStr] = isNightShift ? 'night-shift' : 'day-shift'

          presentDays++

          continue
        }

        if (hasCheckIn && hasCheckOut) {
          // Full day
          if (workingHours >= HALF_DAY_PRESENT_HOURS) {
            dailyStatus[dayStr] = isNightShift ? 'night-shift' : 'day-shift'

            presentDays++

            totalWorkingHours += Math.min(workingHours, 16)

            continue
          }

          // Half day
          if (workingHours >= 3 && workingHours < HALF_DAY_PRESENT_HOURS) {
            dailyStatus[dayStr] = 'half-day'

            halfDays++

            totalWorkingHours += workingHours

            continue
          }

          // Permission
          if (workingHours > 0 && workingHours < 3) {
            dailyStatus[dayStr] = 'permission'

            permissionDays++

            totalWorkingHours += workingHours

            continue
          }
        }

        dailyStatus[dayStr] = 'absent'

        absentDays++
      }

      const isCurrentMonth = yearNum === currentISTYear && monthNum === currentISTMonth

      const joiningDay =
        yearNum === Number(format(createdAtIST, 'yyyy')) && monthNum === Number(format(createdAtIST, 'MM'))
          ? Number(format(createdAtIST, 'd'))
          : 1

      const totalWorkingDays = isCurrentMonth
        ? Number(format(nowIST, 'd')) - joiningDay + 1
        : daysInMonth - joiningDay + 1

      const attendanceRate =
        totalWorkingDays > 0 ? (((presentDays + halfDays * 0.5) / totalWorkingDays) * 100).toFixed(2) : '0'

      const monthlySalary = employee.monthlySalary || 0

      const perDaySalary = monthlySalary / daysInMonth

      const effectiveUnpaidDays = unpaidLeaveDays + absentDays + permissionDays + halfDays * 0.5
      const deduction = Number((effectiveUnpaidDays * perDaySalary).toFixed(2))

      const payableSalary = Math.max(0, Number((monthlySalary - deduction).toFixed(2)))

      return {
        employeeId: employee.id,
        employeeName: employee.name,
        employeePhone: employee.phone,

        presentDays,
        absentDays,
        halfDays,
        permissionDays,

        totalWorkingHours: totalWorkingHours.toFixed(2),

        attendanceRate,
        paidLeaveDays,
        unpaidLeaveDays,
        monthlySalary,
        deduction,
        payableSalary,

        dailyStatus,
        dailyDetails,
        dailyLeaveRequests
      }
    })

    return NextResponse.json(reportData)
  } catch (error) {
    console.error('Error generating attendance report:', error)

    return NextResponse.json(
      {
        error: 'Failed to generate attendance report'
      },
      { status: 500 }
    )
  }
}
