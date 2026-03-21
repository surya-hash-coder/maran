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

    // Get active office locations
    const officeLocations = await prisma.officeLocation.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' }
    })

    if (officeLocations.length === 0) {
      return NextResponse.json(
        {
          error: 'No office locations configured. Please contact administrator.',
          code: 'NO_OFFICE_CONFIGURED'
        },
        { status: 500 }
      )
    }

    // Perform geofence check with accuracy requirements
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
        maxAccuracy: 100,
        bufferRadius: 10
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
            requiredAccuracy: 100,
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

    // Get today's date in UTC to avoid timezone issues
    const now = new Date()

    // Create UTC date without time component
    const utcToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0))

    // Also create start and end of day for querying
    const startOfToday = new Date(utcToday)
    const endOfToday = new Date(utcToday)
    endOfToday.setUTCDate(endOfToday.getUTCDate() + 1)

    console.log('Current time (local):', now.toLocaleString())
    console.log('Current time (UTC):', now.toUTCString())
    console.log('Today (UTC midnight):', utcToday.toISOString())
    console.log('Start of today:', startOfToday.toISOString())
    console.log('End of today:', endOfToday.toISOString())

    // Check if already checked in today using date range
    const existingAttendance = await prisma.attendance.findFirst({
      where: {
        employeeId: employeeId,
        date: {
          gte: startOfToday,
          lt: endOfToday
        }
      }
    })

    if (existingAttendance) {
      console.log('Existing attendance found:', {
        id: existingAttendance.id,
        date: existingAttendance.date,
        checkInTime: existingAttendance.checkInTime
      })

      return NextResponse.json(
        {
          error: 'Already checked in today',
          code: 'ALREADY_CHECKED_IN',
          data: {
            checkInTime: existingAttendance.checkInTime,
            checkOutTime: existingAttendance.checkOutTime
          }
        },
        { status: 400 }
      )
    }

    // Create check-in record with UTC date
    const attendance = await prisma.attendance.create({
      data: {
        employeeId,
        checkInTime: new Date(), // Current time
        date: utcToday, // UTC midnight date
        checkInLat: latitude,
        checkInLng: longitude
      }
    })

    console.log('Check-in created:', {
      id: attendance.id,
      date: attendance.date,
      checkInTime: attendance.checkInTime,
      dateISO: attendance.date.toISOString()
    })

    return NextResponse.json({
      success: true,
      data: {
        id: attendance.id,
        checkInTime: attendance.checkInTime,
        officeLocation: geofenceCheck.officeLocation?.name,
        distanceFromOffice: getReadableDistance(geofenceCheck.distance),
        message: `Check-in successful at ${geofenceCheck.officeLocation?.name}`
      }
    })
  } catch (error) {
    console.error('Check-in error:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        code: 'INTERNAL_ERROR'
      },
      { status: 500 }
    )
  }
}
