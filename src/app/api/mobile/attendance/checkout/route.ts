// import { NextRequest, NextResponse } from 'next/server'
// import { prisma } from '@/libs/prisma'
// import { checkGeofence, getReadableDistance } from '@/libs/location'
// import { employeeAuthMiddleware } from '@/libs/employeauth'

// export async function POST(request: NextRequest) {
//   try {
//     // Authenticate employee
//     const auth = await employeeAuthMiddleware(request)
//     if (auth instanceof NextResponse) return auth

//     const { employeeId } = auth
//     const { latitude, longitude, accuracy } = await request.json()
//     console.log({ latitude, longitude })
//     // Validate location data
//     if (!latitude || !longitude) {
//       return NextResponse.json(
//         {
//           error: 'Location data is required',
//           code: 'MISSING_LOCATION'
//         },
//         { status: 400 }
//       )
//     }

//     // Get today's date
//     const today = new Date()
//     today.setHours(0, 0, 0, 0)

//     // Find today's attendance
//     const attendance = await prisma.attendance.findUnique({
//       where: {
//         employeeId_date: {
//           employeeId,
//           date: today
//         }
//       }
//     })

//     if (!attendance) {
//       return NextResponse.json(
//         {
//           error: 'No check-in found for today',
//           code: 'NO_CHECKIN_FOUND'
//         },
//         { status: 400 }
//       )
//     }

//     if (attendance.checkOutTime) {
//       return NextResponse.json(
//         {
//           error: 'Already checked out today',
//           code: 'ALREADY_CHECKED_OUT',
//           data: {
//             checkOutTime: attendance.checkOutTime
//           }
//         },
//         { status: 400 }
//       )
//     }

//     // Get active office locations
//     const officeLocations = await prisma.officeLocation.findMany({
//       where: { isActive: true }
//     })

//     if (officeLocations.length === 0) {
//       return NextResponse.json(
//         {
//           error: 'No office locations configured',
//           code: 'NO_OFFICE_CONFIGURED'
//         },
//         { status: 500 }
//       )
//     }

//     // Perform geofence check with slightly relaxed accuracy for check-out
//     const geofenceCheck = checkGeofence(
//       { latitude, longitude, accuracy },
//       officeLocations.map(office => ({
//         id: office.id,
//         name: office.name,
//         latitude: office.latitude,
//         longitude: office.longitude,
//         radius: office.radius
//       })),
//       {
//         requireAccuracy: true,
//         maxAccuracy: 150, // More lenient for check-out
//         bufferRadius: 20 // Larger buffer for check-out
//       }
//     )

//     // Check if accuracy is too low
//     if (geofenceCheck.needsBetterAccuracy) {
//       return NextResponse.json(
//         {
//           error: geofenceCheck.message,
//           code: 'POOR_GPS_ACCURACY',
//           data: {
//             currentAccuracy: accuracy,
//             requiredAccuracy: 150,
//             suggestion: 'Enable high accuracy mode or move to an open area'
//           }
//         },
//         { status: 400 }
//       )
//     }

//     // Check if within office geofence
//     if (!geofenceCheck.isWithin) {
//       return NextResponse.json(
//         {
//           error: geofenceCheck.message,
//           code: 'OUTSIDE_GEOFENCE',
//           data: {
//             distance: getReadableDistance(geofenceCheck.distance),
//             nearestOffice: geofenceCheck.officeLocation?.name,
//             requiredRadius: geofenceCheck.officeLocation?.radius
//           }
//         },
//         { status: 400 }
//       )
//     }

//     // Calculate working hours
//     const checkInTime = new Date(attendance.checkInTime)
//     const checkOutTime = new Date()
//     const workingHours = (checkOutTime.getTime() - checkInTime.getTime()) / (1000 * 60 * 60)
//     const workingHoursFormatted = workingHours.toFixed(2)

//     // Update check-out with detailed location info
//     const updatedAttendance = await prisma.attendance.update({
//       where: { id: attendance.id },
//       data: {
//         checkOutTime: new Date(),
//         checkOutLat: latitude,
//         checkOutLng: longitude
//       }
//     })

//     // Optional: Send notification or log the check-out
//     console.log(
//       `Employee ${employeeId} checked out from ${geofenceCheck.officeLocation?.name}, worked: ${workingHoursFormatted} hours`
//     )

//     return NextResponse.json({
//       success: true,
//       data: {
//         id: updatedAttendance.id,
//         checkInTime: updatedAttendance.checkInTime,
//         checkOutTime: updatedAttendance.checkOutTime,
//         workingHours: `${workingHoursFormatted} hours`,
//         officeLocation: geofenceCheck.officeLocation?.name,
//         distanceFromOffice: getReadableDistance(geofenceCheck.distance),
//         message: `Check-out successful from ${geofenceCheck.officeLocation?.name}. You worked for ${workingHoursFormatted} hours.`
//       }
//     })
//   } catch (error) {
//     console.error('Check-out error:', error)
//     return NextResponse.json(
//       {
//         error: 'Internal server error',
//         code: 'INTERNAL_ERROR'
//       },
//       { status: 500 }
//     )
//   }
// }

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { checkGeofence, getReadableDistance } from '@/libs/location'
import { employeeAuthMiddleware } from '@/libs/employeauth'

export async function POST(request: NextRequest) {
  try {
    // Authenticate employee
    const auth = await employeeAuthMiddleware(request)
    if (auth instanceof NextResponse) return auth

    const { employeeId } = auth
    const { latitude, longitude, accuracy } = await request.json()
    console.log({ latitude, longitude })

    // Validate location data
    if (!latitude || !longitude) {
      return NextResponse.json(
        {
          error: 'Location data is required',
          code: 'MISSING_LOCATION'
        },
        { status: 400 }
      )
    }

    // Get today's date in UTC
    const now = new Date()
    const utcToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0))

    const startOfToday = new Date(utcToday)
    const endOfToday = new Date(utcToday)
    endOfToday.setUTCDate(endOfToday.getUTCDate() + 1)

    console.log('Check-out date range:', {
      start: startOfToday.toISOString(),
      end: endOfToday.toISOString()
    })

    // Find today's attendance using date range
    let attendance = await prisma.attendance.findFirst({
      where: {
        employeeId: employeeId,
        date: {
          gte: startOfToday,
          lt: endOfToday
        }
      }
    })

    // If not found, try to find any active session (check-in without check-out)
    if (!attendance) {
      console.log('No attendance found for today, checking for active session...')

      attendance = await prisma.attendance.findFirst({
        where: {
          employeeId: employeeId,
          checkOutTime: null
        },
        orderBy: {
          checkInTime: 'desc'
        }
      })

      if (attendance) {
        console.log('Found active session from:', attendance.checkInTime)
      }
    }

    if (!attendance) {
      console.error('No check-in found for employee:', employeeId)
      return NextResponse.json(
        {
          error: 'No check-in found. Please check in first.',
          code: 'NO_CHECKIN_FOUND'
        },
        { status: 400 }
      )
    }

    console.log('Found attendance:', {
      id: attendance.id,
      date: attendance.date,
      checkInTime: attendance.checkInTime,
      checkOutTime: attendance.checkOutTime
    })

    if (attendance.checkOutTime) {
      return NextResponse.json(
        {
          error: 'Already checked out today',
          code: 'ALREADY_CHECKED_OUT',
          data: {
            checkOutTime: attendance.checkOutTime
          }
        },
        { status: 400 }
      )
    }

    // Get active office locations
    const officeLocations = await prisma.officeLocation.findMany({
      where: { isActive: true }
    })

    if (officeLocations.length === 0) {
      return NextResponse.json(
        {
          error: 'No office locations configured',
          code: 'NO_OFFICE_CONFIGURED'
        },
        { status: 500 }
      )
    }

    // Perform geofence check
    const geofenceCheck = checkGeofence(
      { latitude, longitude, accuracy },
      officeLocations.map(office => ({
        id: office.id,
        name: office.name,
        latitude: office.latitude,
        longitude: office.longitude,
        radius: office.radius
      })),
      {
        requireAccuracy: true,
        maxAccuracy: 150,
        bufferRadius: 20
      }
    )

    // Check if accuracy is too low
    if (geofenceCheck.needsBetterAccuracy) {
      return NextResponse.json(
        {
          error: geofenceCheck.message,
          code: 'POOR_GPS_ACCURACY',
          data: {
            currentAccuracy: accuracy,
            requiredAccuracy: 150,
            suggestion: 'Enable high accuracy mode or move to an open area'
          }
        },
        { status: 400 }
      )
    }

    // Check if within office geofence
    if (!geofenceCheck.isWithin) {
      return NextResponse.json(
        {
          error: geofenceCheck.message,
          code: 'OUTSIDE_GEOFENCE',
          data: {
            distance: getReadableDistance(geofenceCheck.distance),
            nearestOffice: geofenceCheck.officeLocation?.name,
            requiredRadius: geofenceCheck.officeLocation?.radius
          }
        },
        { status: 400 }
      )
    }

    // Calculate working hours
    const checkInTime = new Date(attendance.checkInTime)
    const checkOutTime = new Date()
    const workingHours = (checkOutTime.getTime() - checkInTime.getTime()) / (1000 * 60 * 60)
    const workingHoursFormatted = workingHours.toFixed(2)

    // Update check-out
    const updatedAttendance = await prisma.attendance.update({
      where: { id: attendance.id },
      data: {
        checkOutTime: new Date(),
        checkOutLat: latitude,
        checkOutLng: longitude
      }
    })

    console.log(`Employee ${employeeId} checked out, worked: ${workingHoursFormatted} hours`)

    return NextResponse.json({
      success: true,
      data: {
        id: updatedAttendance.id,
        checkInTime: updatedAttendance.checkInTime,
        checkOutTime: updatedAttendance.checkOutTime,
        workingHours: `${workingHoursFormatted} hours`,
        officeLocation: geofenceCheck.officeLocation?.name,
        distanceFromOffice: getReadableDistance(geofenceCheck.distance),
        message: `Check-out successful. You worked for ${workingHoursFormatted} hours.`
      }
    })
  } catch (error) {
    console.error('Check-out error:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        code: 'INTERNAL_ERROR'
      },
      { status: 500 }
    )
  }
}
