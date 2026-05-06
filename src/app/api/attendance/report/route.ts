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

const PAID_LEAVES = 2
const HALF_DAY_PRESENT_HOURS: any = process.env.HALF_DAY_PRESENT_HOURS || 4.5

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const month = searchParams.get('month')
    const year = searchParams.get('year')

    if (!month || !year) {
      return NextResponse.json({ error: 'Month and year are required' }, { status: 400 })
    }

    // Parse month and year
    const yearNum = parseInt(year)
    const monthNum = parseInt(month)

    // Get start and end dates for the month (using UTC)
    const startDate = new Date(Date.UTC(yearNum, monthNum - 1, 1, 0, 0, 0))
    const endDate = new Date(Date.UTC(yearNum, monthNum, 0, 23, 59, 59))

    const today = new Date()
    const currentUTCDay = today.getUTCDate()
    const currentUTCMonth = today.getUTCMonth() + 1
    const currentUTCYear = today.getUTCFullYear()
    const todayStart = new Date(Date.UTC(currentUTCYear, currentUTCMonth - 1, currentUTCDay, 0, 0, 0))
    const todayEnd = new Date(Date.UTC(currentUTCYear, currentUTCMonth - 1, currentUTCDay, 23, 59, 59))

    // Get all employees
    const employees = await prisma.employee.findMany({
      where: {
        status: true,
        isActive: true,
        createdAt: {
          lte: endDate
        }
      },
      select: {
        id: true,
        name: true,
        phone: true,
        monthlySalary: true,
        createdAt: true,
        attendances: {
          where: {
            date: {
              gte: startDate,
              lte: endDate
            }
          },
          select: {
            id: true,
            checkInTime: true,
            checkOutTime: true,
            date: true,
            checkInPhoto: true,
            checkOutPhoto: true,
            checkInLat: true,
            checkInLng: true,
            checkOutLat: true,
            checkOutLng: true
          }
        }
      }
    })

    // Get days in month
    const daysInMonth = new Date(yearNum, monthNum, 0).getDate()
    let presentEmployees: string[] = []
    let absentEmployees: string[] = []

    // Process attendance data
    const reportData = employees.map(employee => {
      const createdDate = new Date(employee.createdAt)
      const createdDateUTC = new Date(
        Date.UTC(createdDate.getUTCFullYear(), createdDate.getUTCMonth(), createdDate.getUTCDate())
      )

      const dailyStatus: { [key: string]: 'present' | 'absent' | 'half-day' | 'none' } = {}
      const dailyDetails: {
        [key: string]: {
          checkInTime: string | null
          checkOutTime: string | null
          checkInPhoto: string | null
          checkOutPhoto: string | null
          checkInLat: number | null
          checkInLng: number | null
          checkOutLat: number | null
          checkOutLng: number | null
        }
      } = {}

      let presentDays = 0
      let halfDays = 0
      let totalWorkingHours = 0
      let absentDays = 0

      // Create a map of attendance by day number
      const attendanceByDay = new Map()
      employee.attendances.forEach(attendance => {
        const day = new Date(attendance.date).getUTCDate().toString()
        attendanceByDay.set(day, attendance)
      })

      const todayAttendance = employee.attendances.find(att => {
        const d = new Date(att.date)
        return d >= todayStart && d <= todayEnd
      })

      const isJoinedTodayOrBefore = createdDateUTC <= todayEnd

      // TODAY STATUS CALCULATION
      if (isJoinedTodayOrBefore) {
        if (todayAttendance) {
          const hasCheckIn = todayAttendance.checkInTime != null
          const hasCheckOut = todayAttendance.checkOutTime != null

          let workingHours = 0

          if (todayAttendance.checkInTime && todayAttendance.checkOutTime) {
            const checkIn = new Date(todayAttendance.checkInTime)
            const checkOut = new Date(todayAttendance.checkOutTime)
            workingHours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60)
          }

          if (hasCheckIn && !hasCheckOut) {
            presentEmployees.push(employee.name)
          } else if (hasCheckIn && hasCheckOut) {
            if (workingHours >= HALF_DAY_PRESENT_HOURS) {
              presentEmployees.push(employee.name)
            } else {
              presentEmployees.push(employee.name) // half-day treated as present
            }
          } else {
            absentEmployees.push(employee.name)
          }
        } else {
          absentEmployees.push(employee.name)
        }
      }

      // Calculate attendance for each day of the month
      for (let day = 1; day <= daysInMonth; day++) {
        const dayStr = day.toString()
        const attendance = attendanceByDay.get(dayStr)

        const currentDateUTC = new Date(Date.UTC(yearNum, monthNum - 1, day))

        const isFutureDate =
          yearNum > currentUTCYear ||
          (yearNum === currentUTCYear && monthNum > currentUTCMonth) ||
          (yearNum === currentUTCYear && monthNum === currentUTCMonth && day > currentUTCDay)

        const isBeforeCreated = currentDateUTC < createdDateUTC

        if (isFutureDate || isBeforeCreated) {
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

        if (attendance) {
          // Calculate working hours
          const hasCheckIn = !!attendance.checkInTime
          const hasCheckOut = !!attendance.checkOutTime

          let workingHours = 0

          if (hasCheckIn && hasCheckOut) {
            const checkIn = new Date(attendance.checkInTime)
            const checkOut = new Date(attendance.checkOutTime)
            workingHours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60)
            if (workingHours < 0) workingHours = 0
          }

          // Store daily details
          dailyDetails[dayStr] = {
            checkInTime: attendance.checkInTime ? attendance.checkInTime.toISOString() : null,
            checkOutTime: attendance.checkOutTime ? attendance.checkOutTime.toISOString() : null,
            checkInPhoto: attendance.checkInPhoto || null,
            checkOutPhoto: attendance.checkOutPhoto || null,
            checkInLat: attendance.checkInLat || null,
            checkInLng: attendance.checkInLng || null,
            checkOutLat: attendance.checkOutLat || null,
            checkOutLng: attendance.checkOutLng || null
          }

          if (hasCheckIn && !hasCheckOut) {
            // Only check-in → Present
            dailyStatus[dayStr] = 'present'
            presentDays++
          } else if (hasCheckIn && hasCheckOut) {
            // Full record → decide based on hours
            if (workingHours >= 4) {
              dailyStatus[dayStr] = 'present'
              presentDays++
              totalWorkingHours += Math.min(workingHours, 12)
            } else {
              dailyStatus[dayStr] = 'half-day'
              halfDays++
              totalWorkingHours += workingHours
            }
          } else {
            // No valid check-in
            dailyStatus[dayStr] = 'absent'
            absentDays++
            // Still store details even if absent (but all fields null)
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
          }
        } else {
          // No attendance record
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
        }
      }

      const isCurrentMonth = yearNum === currentUTCYear && monthNum === currentUTCMonth
      const joiningDay =
        yearNum === createdDateUTC.getUTCFullYear() && monthNum === createdDateUTC.getUTCMonth() + 1
          ? createdDateUTC.getUTCDate()
          : 1

      const totalWorkingDays = isCurrentMonth ? currentUTCDay - joiningDay + 1 : daysInMonth - joiningDay + 1
      const attendanceRate = totalWorkingDays > 0 ? ((presentDays + halfDays * 0.5) / totalWorkingDays) * 100 : 0
      const effectiveLeaves = daysInMonth - presentDays - halfDays
      const unpaidLeaves = Math.max(0, effectiveLeaves - PAID_LEAVES)
      const monthlySalary = employee.monthlySalary || 0
      const applicableDays = totalWorkingDays
      const perDaySalary = monthlySalary / daysInMonth
      const deduction = unpaidLeaves * perDaySalary
      const payableSalary = monthlySalary - deduction
      const deductionFinal = parseFloat(deduction.toFixed(2))
      const payableFinal = parseFloat(payableSalary.toFixed(2))

      return {
        employeeId: employee.id,
        employeeName: employee.name,
        employeePhone: employee.phone,
        presentDays,
        absentDays: totalWorkingDays - presentDays - halfDays,
        halfDays,
        totalWorkingHours: totalWorkingHours.toFixed(2),
        attendanceRate: attendanceRate.toFixed(2),
        monthlySalary,
        deduction: deductionFinal,
        payableSalary: payableFinal,
        dailyStatus,
        dailyDetails
      }
    })

    return NextResponse.json(reportData)
  } catch (error) {
    console.error('Error generating attendance report:', error)
    return NextResponse.json({ error: 'Failed to generate attendance report' }, { status: 500 })
  }
}
