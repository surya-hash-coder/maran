import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import ExcelJS from 'exceljs'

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

    // Get all employees with attendance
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
            status: true,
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

    // Create workbook and worksheet
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet('Attendance Report')

    // Get days in month
    const daysInMonth = new Date(yearNum, monthNum, 0).getDate()
    const monthNames = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December'
    ]

    // Define columns
    const columns = [
      { header: 'S.No', key: 'sno', width: 8 },
      { header: 'Employee Name', key: 'name', width: 25 },
      { header: 'Phone', key: 'phone', width: 15 },
      ...Array.from({ length: daysInMonth }, (_, i) => ({
        header: `${i + 1}`,
        key: `day_${i + 1}`,
        width: 6
      })),
      { header: 'Present', key: 'present', width: 10 },
      { header: 'Absent', key: 'absent', width: 10 },
      { header: 'Half Days', key: 'halfDays', width: 10 },
      { header: 'Working Hours', key: 'workingHours', width: 15 },
      { header: 'Attendance %', key: 'attendanceRate', width: 12 }
    ]

    worksheet.columns = columns

    // Style header row with theme color
    const headerRow = worksheet.getRow(1)
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFC59F56' } // Theme color: rgb(197, 159, 86)
    }
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' }

    // Process data
    let sno = 1
    employees.forEach(employee => {
      const attendanceByDay = new Map()

      // Group attendances by day
      employee.attendances.forEach(attendance => {
        const day = attendance.date.getUTCDate().toString()

        // Calculate working hours
        let workingHours = 0
        if (attendance.checkInTime && attendance.checkOutTime) {
          const checkIn = new Date(attendance.checkInTime)
          const checkOut = new Date(attendance.checkOutTime)
          workingHours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60)
        }

        // Determine status
        let status = 'A' // Absent by default
        if (workingHours >= HALF_DAY_PRESENT_HOURS) {
          status = 'P' // Present
        } else if (workingHours > 0) {
          status = 'H' // Half Day
        }

        attendanceByDay.set(day, { status, workingHours })
      })

      let presentDays = 0
      let halfDays = 0
      let totalWorkingHours = 0

      const rowData: any = {
        sno: sno++,
        name: employee.name,
        phone: employee.phone
      }

      // Add daily attendance for each day of the month
      for (let day = 1; day <= daysInMonth; day++) {
        const dayStr = day.toString()
        const attendance = attendanceByDay.get(dayStr)

        let status = 'A' // Default absent
        let dayWorkingHours = 0

        if (attendance) {
          status = attendance.status
          dayWorkingHours = attendance.workingHours

          if (status === 'P') {
            presentDays++
          } else if (status === 'H') {
            halfDays++
          }

          totalWorkingHours += dayWorkingHours
        }

        rowData[`day_${day}`] = status
      }

      // Calculate totals
      const absentDays = daysInMonth - presentDays - halfDays
      const attendanceRate = ((presentDays + halfDays * 0.5) / daysInMonth) * 100

      rowData.present = presentDays
      rowData.absent = absentDays
      rowData.halfDays = halfDays
      rowData.workingHours = totalWorkingHours.toFixed(2)
      rowData.attendanceRate = attendanceRate.toFixed(2) + '%'

      worksheet.addRow(rowData)
    })

    // Apply borders and styling to all cells
    worksheet.eachRow((row, rowNumber) => {
      row.eachCell(cell => {
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        }

        // Style header row
        if (rowNumber === 1) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFC59F56' }
          }
          cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
          cell.alignment = { vertical: 'middle', horizontal: 'center' }
        }
        // Style data cells
        else {
          // Center align all cells
          cell.alignment = { vertical: 'middle', horizontal: 'center' }

          // Color code attendance status
          if (cell.value === 'P') {
            cell.font = { color: { argb: 'FF4CAF50' }, bold: true } // Green
          } else if (cell.value === 'H') {
            cell.font = { color: { argb: 'FFFF9800' }, bold: true } // Orange
          } else if (cell.value === 'A') {
            cell.font = { color: { argb: 'FFF44336' } } // Red
          }
        }
      })
    })

    // Auto-fit columns
    worksheet.columns.forEach(column => {
      column.width = Math.max(column.width || 10, 8)
    })

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer()

    // Return as downloadable file
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename=attendance-report-${year}-${month}.xlsx`
      }
    })
  } catch (error) {
    console.error('Error downloading attendance report:', error)
    return NextResponse.json({ error: 'Failed to download attendance report' }, { status: 500 })
  }
}
