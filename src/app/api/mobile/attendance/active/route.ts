// import { NextRequest, NextResponse } from 'next/server'
// import { prisma } from '@/libs/prisma'
// import { employeeAuthMiddleware } from '@/libs/employeauth'

// export async function GET(request: NextRequest) {
//   try {
//     // Authenticate employee
//     const auth = await employeeAuthMiddleware(request)
//     if (auth instanceof NextResponse) return auth

//     const { employeeId } = auth
//     const attendance = await prisma.attendance.findFirst({
//       where: {
//         employeeId: employeeId,
//         checkOutTime: null
//       },
//       orderBy: {
//         checkInTime: 'desc'
//       }
//     })

//     if (!attendance) {
//       return NextResponse.json({
//         success: true,
//         data: null,
//         message: 'No active session found'
//       })
//     }

//     // Calculate elapsed time
//     const checkInTime = new Date(attendance.checkInTime)
//     const now = new Date()
//     const elapsedSeconds = Math.floor((now.getTime() - checkInTime.getTime()) / 1000)
//     const hours = Math.floor(elapsedSeconds / 3600)
//     const minutes = Math.floor((elapsedSeconds % 3600) / 60)
//     const seconds = elapsedSeconds % 60

//     // Check if the session is from a previous day (24+ hours old)
//     const isPreviousDay =
//       checkInTime.getDate() !== now.getDate() ||
//       checkInTime.getMonth() !== now.getMonth() ||
//       checkInTime.getFullYear() !== now.getFullYear()

//     return NextResponse.json({
//       success: true,
//       data: {
//         id: attendance.id,
//         checkInTime: attendance.checkInTime,
//         checkInDate: attendance.date,
//         elapsedTime: `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`,
//         checkInLat: attendance.checkInLat,
//         checkInLng: attendance.checkInLng,
//         isPreviousDay: isPreviousDay, // Flag to indicate if this is from yesterday
//         message: isPreviousDay ? 'Active session from previous day' : 'Active session today'
//       }
//     })
//   } catch (error) {
//     console.error('Error fetching active session:', error)
//     return NextResponse.json(
//       {
//         success: false,
//         error: 'Failed to fetch active session',
//         code: 'FETCH_ERROR'
//       },
//       { status: 500 }
//     )
//   }
// }

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { employeeAuthMiddleware } from '@/libs/employeauth'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const auth = await employeeAuthMiddleware(request)
    if (auth instanceof NextResponse) return auth

    const { employeeId } = auth

    // 1. Check for an active (not checked out) session first
    const activeAttendance = await prisma.attendance.findFirst({
      where: {
        employeeId,
        checkOutTime: null
      },
      orderBy: { checkInTime: 'desc' }
    })

    if (activeAttendance) {
      const checkInTime = new Date(activeAttendance.checkInTime)
      const now = new Date()
      const elapsedSeconds = Math.floor((now.getTime() - checkInTime.getTime()) / 1000)
      const hours = Math.floor(elapsedSeconds / 3600)
      const minutes = Math.floor((elapsedSeconds % 3600) / 60)
      const seconds = elapsedSeconds % 60

      const isPreviousDay =
        checkInTime.getDate() !== now.getDate() ||
        checkInTime.getMonth() !== now.getMonth() ||
        checkInTime.getFullYear() !== now.getFullYear()

      return NextResponse.json({
        success: true,
        sessionState: 'active', // <-- new field
        data: {
          id: activeAttendance.id,
          checkInTime: activeAttendance.checkInTime,
          checkInDate: activeAttendance.date,
          elapsedTime: `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`,
          checkInLat: activeAttendance.checkInLat,
          checkInLng: activeAttendance.checkInLng,
          isPreviousDay,
          message: isPreviousDay ? 'Active session from previous day' : 'Active session today'
        }
      })
    }

    // 2. No active session — check if they already completed a session TODAY
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)
    const todayEnd = new Date()
    todayEnd.setHours(23, 59, 59, 999)

    const completedToday = await prisma.attendance.findFirst({
      where: {
        employeeId,
        checkOutTime: { not: null },
        checkInTime: { gte: todayStart, lte: todayEnd }
      },
      orderBy: { checkInTime: 'desc' }
    })

    if (completedToday) {
      const checkIn = new Date(completedToday.checkInTime)
      const checkOut = new Date(completedToday.checkOutTime!)
      const workMs = checkOut.getTime() - checkIn.getTime()
      const workHours = workMs / (1000 * 60 * 60)

      return NextResponse.json({
        success: true,
        sessionState: 'completed_today', // <-- new field
        data: {
          id: completedToday.id,
          checkInTime: completedToday.checkInTime,
          checkOutTime: completedToday.checkOutTime,
          checkInDate: completedToday.date,
          workHours,
          message: 'Attendance completed for today'
        }
      })
    }

    // 3. No session at all today
    return NextResponse.json({
      success: true,
      sessionState: 'none', // <-- new field
      data: null,
      message: 'No session today'
    })
  } catch (error) {
    console.error('Error fetching active session:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch active session', code: 'FETCH_ERROR' },
      { status: 500 }
    )
  }
})
