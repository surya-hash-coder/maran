// import { NextRequest, NextResponse } from 'next/server'
// import { prisma } from '@/libs/prisma'

// export async function POST(request: NextRequest) {
//   try {
//     const body = await request.json()
//     const { employeeId, date, checkInTime, checkOutTime } = body

//     // ── Basic validation ─────────────────────────────
//     if (!employeeId || !date || !checkInTime || !checkOutTime) {
//       return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
//     }

//     if (isNaN(Number(employeeId))) {
//       return NextResponse.json({ error: 'Invalid employeeId' }, { status: 400 })
//     }

//     // ── Construct UTC dates ─────────────────────────
//     // Input is local time (IST from UI)
//     // Convert properly to UTC Date object
//     const checkIn = new Date(`${date}T${checkInTime}:00`)
//     const checkOut = new Date(`${date}T${checkOutTime}:00`)

//     if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime())) {
//       return NextResponse.json({ error: 'Invalid time format' }, { status: 400 })
//     }

//     // ── Logical validations ─────────────────────────
//     if (checkOut <= checkIn) {
//       return NextResponse.json({ error: 'Check-out time must be after check-in time' }, { status: 400 })
//     }

//     // Prevent unrealistic entries (optional but important)
//     const durationMs = checkOut.getTime() - checkIn.getTime()
//     const maxHours = 24

//     if (durationMs > maxHours * 60 * 60 * 1000) {
//       return NextResponse.json({ error: 'Duration exceeds 24 hours' }, { status: 400 })
//     }

//     // ── Normalize date (important for unique constraint) ──
//     const attendanceDate = new Date(`${date}T00:00:00Z`)

//     if (isNaN(attendanceDate.getTime())) {
//       return NextResponse.json({ error: 'Invalid date format' }, { status: 400 })
//     }

//     // ── Check if record exists ──────────────────────
//     const existing = await prisma.attendance.findUnique({
//       where: {
//         employeeId_date: {
//           employeeId: Number(employeeId),
//           date: attendanceDate
//         }
//       }
//     })

//     let result

//     if (existing) {
//       // Optional safety: prevent silent overwrite
//       if (existing.checkInTime && existing.checkOutTime) {
//         return NextResponse.json({ error: 'Attendance already exists. Use edit flow instead.' }, { status: 400 })
//       }

//       result = await prisma.attendance.update({
//         where: { id: existing.id },
//         data: {
//           checkInTime: checkIn,
//           checkOutTime: checkOut
//         }
//       })
//     } else {
//       result = await prisma.attendance.create({
//         data: {
//           employeeId: Number(employeeId),
//           date: attendanceDate,
//           checkInTime: checkIn,
//           checkOutTime: checkOut
//         }
//       })
//     }

//     return NextResponse.json({
//       success: true,
//       data: result
//     })
//   } catch (error) {
//     console.error(error)
//     return NextResponse.json({ error: 'Failed to save attendance' }, { status: 500 })
//   }
// }

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { fromZonedTime } from 'date-fns-tz'

const TIMEZONE = 'Asia/Kolkata' // IST

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { employeeId, date, checkInTime, checkOutTime } = body

    // ── Basic validation ─────────────────────────────
    if (!employeeId || !date || !checkInTime || !checkOutTime) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    if (isNaN(Number(employeeId))) {
      return NextResponse.json({ error: 'Invalid employeeId' }, { status: 400 })
    }

    // ── Parse date components ─────────────────────────
    const [year, month, day] = date.split('-').map(Number)

    // Convert local (IST) times to UTC using fromZonedTime
    const checkInLocalStr = `${date}T${checkInTime}:00`
    const checkOutLocalStr = `${date}T${checkOutTime}:00`

    const checkInUTC = fromZonedTime(checkInLocalStr, TIMEZONE) // ✅ Updated function name
    const checkOutUTC = fromZonedTime(checkOutLocalStr, TIMEZONE) // ✅ Updated function name

    if (isNaN(checkInUTC.getTime()) || isNaN(checkOutUTC.getTime())) {
      return NextResponse.json({ error: 'Invalid time format' }, { status: 400 })
    }

    // ── Logical validations ─────────────────────────
    if (checkOutUTC <= checkInUTC) {
      return NextResponse.json({ error: 'Check-out time must be after check-in time' }, { status: 400 })
    }

    // Prevent unrealistic entries
    const durationMs = checkOutUTC.getTime() - checkInUTC.getTime()
    const maxHours = 24

    if (durationMs > maxHours * 60 * 60 * 1000) {
      return NextResponse.json({ error: 'Duration exceeds 24 hours' }, { status: 400 })
    }

    // ── Normalize date for unique constraint ─────────
    const attendanceDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0))

    if (isNaN(attendanceDate.getTime())) {
      return NextResponse.json({ error: 'Invalid date format' }, { status: 400 })
    }

    // ── Check if record exists ──────────────────────
    const existing = await prisma.attendance.findUnique({
      where: {
        employeeId_date: {
          employeeId: Number(employeeId),
          date: attendanceDate
        },
        status: true
      }
    })

    let result

    if (existing) {
      if (existing.checkInTime && existing.checkOutTime) {
        return NextResponse.json({ error: 'Attendance already exists. Use edit flow instead.' }, { status: 400 })
      }

      result = await prisma.attendance.update({
        where: { id: existing.id },
        data: {
          status: true,
          checkInTime: checkInUTC,
          checkOutTime: checkOutUTC
        }
      })
    } else {
      result = await prisma.attendance.create({
        data: {
          employeeId: Number(employeeId),
          date: attendanceDate,
          checkInTime: checkInUTC,
          checkOutTime: checkOutUTC
        }
      })
    }

    return NextResponse.json({
      success: true,
      data: result
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Failed to save attendance' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()

    const { employeeId, date } = body

    // ── Validation ─────────────────────────────
    if (!employeeId || !date) {
      return NextResponse.json({ error: 'employeeId and date are required' }, { status: 400 })
    }

    if (isNaN(Number(employeeId))) {
      return NextResponse.json({ error: 'Invalid employeeId' }, { status: 400 })
    }

    // ── Parse date ────────────────────────────
    const [year, month, day] = date.split('-').map(Number)

    const attendanceDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0))

    if (isNaN(attendanceDate.getTime())) {
      return NextResponse.json({ error: 'Invalid date format' }, { status: 400 })
    }

    // ── Find attendance ───────────────────────
    const existing = await prisma.attendance.findUnique({
      where: {
        employeeId_date: {
          employeeId: Number(employeeId),
          date: attendanceDate
        },
        status: true
      }
    })

    if (!existing || existing.status === false) {
      return NextResponse.json({ error: 'Attendance not found' }, { status: 404 })
    }

    // ── Soft delete attendance ────────────────
    const updated = await prisma.attendance.update({
      where: {
        id: existing.id
      },
      data: {
        status: false
      }
    })

    return NextResponse.json({
      success: true,
      data: updated
    })
  } catch (error) {
    console.error(error)

    return NextResponse.json({ error: 'Failed to revert attendance' }, { status: 500 })
  }
}
