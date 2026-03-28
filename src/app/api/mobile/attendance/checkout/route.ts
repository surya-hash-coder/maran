// import { NextRequest, NextResponse } from 'next/server'
// import { prisma } from '@/libs/prisma'
// import { checkGeofence, getReadableDistance } from '@/libs/location'
// import { employeeAuthMiddleware } from '@/libs/employeauth'
// import { ImageValidator } from '@/libs/imagevalidator'
// import * as fs from 'fs'
// import * as path from 'path'

// export const config = {
//   api: {
//     bodyParser: false
//   }
// }

// export async function POST(request: NextRequest) {
//   try {
//     // Authenticate employee
//     const auth = await employeeAuthMiddleware(request)
//     if (auth instanceof NextResponse) return auth

//     const { employeeId } = auth

//     // Parse FormData
//     const formData = await request.formData()

//     const latitude = formData.get('latitude')
//     const longitude = formData.get('longitude')
//     const accuracy = formData.get('accuracy')
//     const imageFile = formData.get('image') as File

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

//     // Validate image
//     if (!imageFile) {
//       return NextResponse.json(
//         {
//           error: 'Photo is required for check-out',
//           code: 'MISSING_PHOTO'
//         },
//         { status: 400 }
//       )
//     }

//     // Convert File to Buffer
//     const arrayBuffer = await imageFile.arrayBuffer()
//     const imageBuffer = Buffer.from(arrayBuffer)

//     // Validate image with face detection
//     const validation = await ImageValidator.validateCheckInImage(imageBuffer)

//     if (!validation.isValid) {
//       return NextResponse.json(
//         {
//           error: validation.message,
//           code: 'INVALID_IMAGE'
//         },
//         { status: 400 }
//       )
//     }

//     // Get today's date in UTC
//     const now = new Date()
//     const utcToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0))

//     const startOfToday = new Date(utcToday)
//     const endOfToday = new Date(utcToday)
//     endOfToday.setUTCDate(endOfToday.getUTCDate() + 1)

//     // Find today's attendance
//     let attendance = await prisma.attendance.findFirst({
//       where: {
//         employeeId: employeeId,
//         date: {
//           gte: startOfToday,
//           lt: endOfToday
//         }
//       }
//     })

//     // If not found, try to find any active session
//     if (!attendance) {
//       attendance = await prisma.attendance.findFirst({
//         where: {
//           employeeId: employeeId,
//           checkOutTime: null
//         },
//         orderBy: {
//           checkInTime: 'desc'
//         }
//       })
//     }

//     if (!attendance) {
//       return NextResponse.json(
//         {
//           error: 'No check-in found. Please check in first.',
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

//     // Perform geofence check
//     const geofenceCheck = checkGeofence(
//       {
//         latitude: parseFloat(latitude as string),
//         longitude: parseFloat(longitude as string),
//         accuracy: accuracy ? parseFloat(accuracy as string) : 0
//       },
//       officeLocations.map(office => ({
//         id: office.id,
//         name: office.name,
//         latitude: office.latitude,
//         longitude: office.longitude,
//         radius: office.radius
//       })),
//       {
//         requireAccuracy: true,
//         maxAccuracy: 150,
//         bufferRadius: 20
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

//     // Get employee details for folder structure
//     const employee = await prisma.employee.findUnique({
//       where: { id: employeeId },
//       select: { name: true, id: true }
//     })

//     if (!employee) {
//       return NextResponse.json(
//         {
//           error: 'Employee not found',
//           code: 'EMPLOYEE_NOT_FOUND'
//         },
//         { status: 404 }
//       )
//     }

//     // Create directory structure: public/uploads/employee/{employeeId}/
//     const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'employee', employeeId.toString())

//     // Create directory if it doesn't exist
//     if (!fs.existsSync(uploadDir)) {
//       fs.mkdirSync(uploadDir, { recursive: true })
//     }

//     // Generate filename with datetime format: YYYYMMDD_HHMMSS_employeeName_checkout.jpg
//     const dateTime = new Date()
//     const year = dateTime.getFullYear()
//     const month = String(dateTime.getMonth() + 1).padStart(2, '0')
//     const day = String(dateTime.getDate()).padStart(2, '0')
//     const hours = String(dateTime.getHours()).padStart(2, '0')
//     const minutes = String(dateTime.getMinutes()).padStart(2, '0')
//     const seconds = String(dateTime.getSeconds()).padStart(2, '0')

//     // Sanitize employee name for filename
//     const sanitizedName = employee.name.replace(/[^a-zA-Z0-9]/g, '_')

//     const filename = `${year}${month}${day}_${hours}${minutes}${seconds}_${sanitizedName}_checkout.jpg`
//     const filePath = path.join(uploadDir, filename)

//     // Save the image to disk
//     await fs.promises.writeFile(filePath, validation.processedBuffer!)

//     // Create relative path for database storage
//     const relativePath = `/uploads/employee/${employeeId}/${filename}`

//     // Calculate working hours
//     const checkInTime = new Date(attendance.checkInTime)
//     const checkOutTime = new Date()
//     const workingHours = (checkOutTime.getTime() - checkInTime.getTime()) / (1000 * 60 * 60)
//     const workingHoursFormatted = workingHours.toFixed(2)

//     // Update check-out with file path
//     const updatedAttendance = await prisma.attendance.update({
//       where: { id: attendance.id },
//       data: {
//         checkOutTime: new Date(),
//         checkOutLat: parseFloat(latitude as string),
//         checkOutLng: parseFloat(longitude as string),
//         checkOutPhoto: relativePath
//       }
//     })

//     return NextResponse.json({
//       success: true,
//       data: {
//         id: updatedAttendance.id,
//         checkInTime: updatedAttendance.checkInTime,
//         checkOutTime: updatedAttendance.checkOutTime,
//         workingHours: `${workingHoursFormatted} hours`,
//         officeLocation: geofenceCheck.officeLocation?.name,
//         distanceFromOffice: getReadableDistance(geofenceCheck.distance),
//         photoPath: relativePath,
//         faceDetected: true,
//         faceConfidence: validation.faceConfidence,
//         message: `Check-out successful. You worked for ${workingHoursFormatted} hours.`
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

    // Parse JSON body
    const body = await request.json()

    const { latitude, longitude, accuracy } = body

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

    // Find today's attendance
    let attendance = await prisma.attendance.findFirst({
      where: {
        employeeId: employeeId,
        date: {
          gte: startOfToday,
          lt: endOfToday
        }
      }
    })

    // If not found, try to find any active session
    if (!attendance) {
      attendance = await prisma.attendance.findFirst({
        where: {
          employeeId: employeeId,
          checkOutTime: null
        },
        orderBy: {
          checkInTime: 'desc'
        }
      })
    }

    if (!attendance) {
      return NextResponse.json(
        {
          error: 'No check-in found. Please check in first.',
          code: 'NO_CHECKIN_FOUND'
        },
        { status: 400 }
      )
    }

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
      {
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        accuracy: accuracy ? parseFloat(accuracy) : 0
      },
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

    // Update check-out without photo
    const updatedAttendance = await prisma.attendance.update({
      where: { id: attendance.id },
      data: {
        checkOutTime: new Date(),
        checkOutLat: parseFloat(latitude),
        checkOutLng: parseFloat(longitude)
        // checkOutPhoto is omitted since we're not handling photos
      }
    })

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
