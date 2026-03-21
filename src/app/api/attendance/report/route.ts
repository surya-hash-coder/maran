import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'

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

    // Get all employees
    const employees = await prisma.employee.findMany({
      where: {
        status: true,
        isActive: true
      },
      select: {
        id: true,
        name: true,
        phone: true,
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
            date: true
          }
        }
      }
    })

    // Get days in month
    const daysInMonth = new Date(yearNum, monthNum, 0).getDate()

    // Process attendance data
    const reportData = employees.map(employee => {
      const dailyStatus: { [key: string]: 'present' | 'absent' | 'half-day' } = {}
      let presentDays = 0
      let halfDays = 0
      let totalWorkingHours = 0

      // Create a map of attendance by day number
      const attendanceByDay = new Map()
      employee.attendances.forEach(attendance => {
        const day = attendance.date.getUTCDate().toString()
        attendanceByDay.set(day, attendance)
      })

      // Calculate attendance for each day of the month
      for (let day = 1; day <= daysInMonth; day++) {
        const dayStr = day.toString()
        const attendance = attendanceByDay.get(dayStr)

        if (attendance) {
          // Calculate working hours
          let workingHours = attendance.workingHours || 0

          if (!workingHours && attendance.checkOutTime) {
            const checkIn = new Date(attendance.checkInTime)
            const checkOut = new Date(attendance.checkOutTime)
            workingHours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60)
          }

          // Determine if full day or half day (threshold: 4 hours)
          if (workingHours >= 4) {
            dailyStatus[dayStr] = 'present'
            presentDays++
            totalWorkingHours += Math.min(workingHours, 12) // Cap at 12 hours
          } else if (workingHours > 0) {
            dailyStatus[dayStr] = 'half-day'
            halfDays++
            totalWorkingHours += workingHours
          } else {
            dailyStatus[dayStr] = 'absent'
          }
        } else {
          dailyStatus[dayStr] = 'absent'
        }
      }

      const totalWorkingDays = daysInMonth
      const attendanceRate = ((presentDays + halfDays * 0.5) / totalWorkingDays) * 100

      return {
        employeeId: employee.id,
        employeeName: employee.name,
        employeePhone: employee.phone,
        presentDays,
        absentDays: totalWorkingDays - presentDays - halfDays,
        halfDays,
        totalWorkingHours: totalWorkingHours.toFixed(2),
        attendanceRate: attendanceRate.toFixed(2),
        dailyStatus
      }
    })

    return NextResponse.json(reportData)
  } catch (error) {
    console.error('Error generating attendance report:', error)
    return NextResponse.json({ error: 'Failed to generate attendance report' }, { status: 500 })
  }
}
