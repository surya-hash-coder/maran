// /api/bookings/route.ts
import { NextRequest, NextResponse } from 'next/server'
import jwt from 'jsonwebtoken'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'
const JWT_SECRET = process.env.JWT_SECRET as string
const USER_TIMEZONE = 'Asia/Kolkata' // IST = UTC+5:30

// Helper function to convert local datetime to UTC for storage
const localToUTC = (localDateTime: string): Date => {
  if (!localDateTime) return new Date()
  const zonedDate = fromZonedTime(localDateTime, USER_TIMEZONE)
  return zonedDate
}

function verifyToken(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (!authHeader) throw new Error('Missing Authorization header')
  const token = authHeader.split(' ')[1]
  if (!token) throw new Error('Missing token')
  return jwt.verify(token, JWT_SECRET) as { id: number; role: string }
}

// GET single booking with all relations
export const GET = withLogger(async (req: NextRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const id = Number(searchParams.get('id'))

    if (!id) {
      return NextResponse.json({ error: 'Booking id required' }, { status: 400 })
    }

    const booking = await prisma.booking.findUnique({
      where: { id: id },
      include: {
        customer: true,
        user: true,
        bookedBy: true,
        bookingType: true,
        purposeOfVisit: true,
        bookingReference: true,
        bookedRooms: {
          where: {
            status: true
          },
          include: {
            room: true,
            stayedBy: true,
            occupancies: true
          }
        },
        services: true,
        payments: true,
        bill: true
      }
    })

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    return NextResponse.json(booking)
  } catch (error: any) {
    throw error
  }
})

//  GET all available rooms for room selection
export const POST = withLogger(async (req: NextRequest) => {
  try {
    const user = verifyToken(req)
    if (!user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
    }

    const { bookingId, checkIn, checkOut } = await req.json()
    console.log(checkIn)
    if (!checkIn) {
      return NextResponse.json({ error: 'Check-in date is required' }, { status: 400 })
    }

    // Calculate checkout date (checkIn + 1 day if not provided)

    const checkInDate = new Date(checkIn)
    const nextDay = new Date(checkInDate)

    nextDay.setDate(nextDay.getDate() + 1)
    const checkOutDate = checkOut ? new Date(checkOut) : new Date(nextDay)

    // Get all rooms that are marked as available (status = 0)
    const rooms = await prisma.room.findMany({
      where: { status: true },
      orderBy: { roomNumber: 'asc' },
      select: {
        id: true,
        roomNumber: true,
        occupancy: true,
        acPrice: true,
        nonAcPrice: true,
        type: {
          select: {
            name: true
          }
        },
        floor: {
          select: {
            name: true
          }
        },
        bookingRooms: {
          where: {
            status: true,
            isCheckedOut: false,
            checkIn: {
              lt: checkOutDate
            },
            checkOut: {
              gt: checkInDate
            },
            booking: {
              bookingstatus: 1,
              ...(bookingId
                ? {
                    id: {
                      not: Number(bookingId)
                    }
                  }
                : {})
            }
          },
          select: {
            id: true,
            extraBeds: true,
            checkIn: true,
            checkOut: true,
            isCheckedOut: true,
            booking: {
              select: {
                id: true,
                bookingstatus: true,
                bookingref: true,
                customer: true
              }
            }
          }
        }
      }
    })

    console.log('Available room query')

    rooms.forEach(room => {
      room.bookingRooms.forEach(br => {
        console.log({
          roomId: room.id,
          bookingRoomId: br.id,
          checkIn: br.checkIn,
          checkOut: br.checkOut,
          status: br.isCheckedOut,
          bookingStatus: br.booking.bookingstatus
        })
      })
    })

    const availableRooms = rooms.filter(room => room.bookingRooms.length === 0)

    return NextResponse.json({
      dateRange: {
        checkIn: checkInDate.toISOString(),
        checkOut: checkOutDate.toISOString(),
        durationDays: Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24))
      },
      availableRooms,
      allRooms: rooms.map(room => ({
        ...room,
        isAvailable: room.bookingRooms.length === 0,
        conflictingBookings: room.bookingRooms.map(conflict => ({
          bookingId: conflict.booking.id,
          bookingRef: conflict.booking.bookingref,
          customerName: conflict.booking.customer?.name,
          checkIn: conflict.checkIn,
          checkOut: conflict.checkOut
        }))
      }))
    })
  } catch (error: any) {
    throw error
  }
})

// UPDATE booking and related rooms with complete room change functionality
export const PUT = withLogger(async (request: NextRequest) => {
  try {
    const user = verifyToken(request)
    if (!user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
    }

    const {
      bookingTypeId,
      purposeOfVisitId,
      bookingstatus,
      date,
      arriveFrom,
      rooms,
      bookedRooms,
      id,
      roomChanges,
      isonline,
      ismmt,
      isTaxable,
      taxPercentage = 0,
      removedRoomIds = []
    } = await request.json()

    // Convert local date to UTC for storage
    const utcDate = localToUTC(date)

    const finalTaxPercentage = isTaxable ? Number(taxPercentage || 0) : 0
    // Start a transaction to ensure data consistency
    const result = await prisma.$transaction(async tx => {
      // First update the booking with online/MMT status
      const updatedBooking = await tx.booking.update({
        where: { id: parseInt(id) },
        data: {
          bookingTypeId,
          purposeOfVisitId,
          bookingstatus: parseInt(bookingstatus),
          date: utcDate,
          arriveFrom,
          rooms: parseInt(rooms),
          isonline: isonline || false,
          is_mmt: ismmt || false // Note: database field is is_mmt
        }
      })

      // Handle room changes if provided
      if (roomChanges && roomChanges.length > 0) {
        for (const roomChange of roomChanges) {
          const { bookingRoomId, oldRoomId, newRoomId, newBookedPrice } = roomChange

          // Update the old room status to available (0)
          if (oldRoomId) {
            await tx.room.update({
              where: { id: oldRoomId },
              data: {
                roomStatus: 0,
                lastUpdatedById: user.id,
                updatedAt: new Date()
              }
            })
          }

          // Update the new room status to occupied (1)
          if (newRoomId) {
            await tx.room.update({
              where: { id: newRoomId },
              data: {
                roomStatus: 1,
                lastUpdatedById: user.id,
                updatedAt: new Date()
              }
            })
          }

          // Update the booking room with new room details
          await tx.bookingRoom.update({
            where: { id: bookingRoomId },
            data: {
              roomId: newRoomId,
              bookedPrice: newBookedPrice || 0
            }
          })
        }
      }

      // Get existing booking room IDs
      const existingBookingRoomIds = bookedRooms.filter((room: any) => room.id).map((room: any) => room.id)

      // Delete removed rooms and update their status
      const roomsToDelete = await tx.bookingRoom.findMany({
        where: {
          bookingId: parseInt(id),
          NOT: {
            id: { in: existingBookingRoomIds }
          }
        },
        select: { roomId: true }
      })

      // Free up rooms that are being removed
      for (const roomToDelete of roomsToDelete) {
        if (roomToDelete.roomId) {
          await tx.room.update({
            where: { id: roomToDelete.roomId },
            data: {
              roomStatus: 0,
              lastUpdatedById: user.id,
              updatedAt: new Date()
            }
          })
        }
      }

      // Delete removed rooms

      await tx.bookingRoom.updateMany({
        where: {
          id: {
            in: removedRoomIds
          }
        },
        data: {
          status: false
        }
      })

      // Update existing rooms and create new ones
      const updatedRooms = await Promise.all(
        bookedRooms.map(async (room: any) => {
          // Calculate booked price based on online/MMT status and AC preference
          let bookedPrice = room.bookedPrice

          if (room.roomId) {
            const roomData = await tx.room.findUnique({
              where: { id: room.roomId },
              include: { type: true }
            })

            if (roomData) {
              if (isonline) {
                bookedPrice = room.isAc ? roomData.online_acPrice || 0 : roomData.online_nonAcPrice || 0
              } else if (ismmt) {
                bookedPrice = room.isAc ? roomData.acPrice : roomData.nonAcPrice
              } else {
                bookedPrice = room.isAc ? roomData.acPrice || 0 : roomData.nonAcPrice || 0
              }
            }
          }

          const roomPrice = Number(bookedPrice)

          const taxAmount = isTaxable && finalTaxPercentage > 0 ? (roomPrice * finalTaxPercentage) / 100 : null

          // Convert check-in/out from local to UTC
          const checkInUTC = localToUTC(room.checkIn)
          const checkOutUTC = localToUTC(room.checkOut)

          if (room.id) {
            // Update existing room
            return await tx.bookingRoom.update({
              where: { id: room.id },
              data: {
                roomId: room.roomId,
                checkIn: checkInUTC,
                checkOut: checkOutUTC,
                adults: parseInt(room.adults) || 1,
                children: parseInt(room.children) || 0,
                extraBeds: parseInt(room.extraBeds) || 0,
                isAc: room.isAc,
                bookedPrice: bookedPrice,
                tax: isTaxable ? taxAmount : null,
                tax_percentage: isTaxable ? finalTaxPercentage : null
              }
            })
          } else {
            // Create new room
            if (!room.roomId) {
              throw new Error('Room ID is required for new rooms')
            }

            // Update room status to occupied
            await tx.room.update({
              where: { id: room.roomId },
              data: {
                roomStatus: 1,
                lastUpdatedById: user.id,
                updatedAt: new Date()
              }
            })

            return await tx.bookingRoom.create({
              data: {
                bookingId: parseInt(id),
                roomId: room.roomId,
                checkIn: checkInUTC,
                checkOut: checkOutUTC,
                adults: parseInt(room.adults) || 1,
                children: parseInt(room.children) || 0,
                extraBeds: parseInt(room.extraBeds) || 0,
                isAc: room.isAc,
                bookedPrice: bookedPrice,
                tax: isTaxable ? taxAmount : null,
                tax_percentage: isTaxable ? finalTaxPercentage : null
              }
            })
          }
        })
      )

      const roomsAfterUpdate = await tx.bookingRoom.findMany({
        where: {
          bookingId: parseInt(id),
          status: true
        },
        select: {
          id: true,
          tax: true,
          tax_percentage: true
        }
      })

      console.log(roomsAfterUpdate)

      const activeRooms = await tx.bookingRoom.findMany({
        where: {
          bookingId: parseInt(id),
          status: true
        },
        include: {
          booking: {
            include: {
              services: true
            }
          }
        }
      })

      let roomCharge = 0
      let totalTax = 0
      let extraBedCharge = 0

      for (const room of activeRooms) {
        const nights = Math.max(
          1,
          Math.ceil((room.checkOut.getTime() - room.checkIn.getTime()) / (1000 * 60 * 60 * 24))
        )

        roomCharge += Number(room.bookedPrice) * nights

        extraBedCharge += Number(room.extraBeds || 0) * Number(room.extraBedPrice || 0) * nights

        totalTax += Number(room.tax || 0) * nights
      }

      const services = activeRooms[0]?.booking?.services ?? []
      const serviceCharge = services.reduce((sum, s) => sum + Number(s.price), 0)

      const subtotal = roomCharge + extraBedCharge + serviceCharge

      const totalAmount = subtotal + totalTax

      const bill = await tx.bill.findUnique({
        where: {
          bookingId: parseInt(id)
        }
      })

      if (bill) {
        await tx.bill.update({
          where: {
            bookingId: parseInt(id)
          },
          data: {
            istax: isTaxable,
            taxAmount: isTaxable ? totalTax : null,
            totalAmount,
            is_igst: isTaxable ? activeRooms.some(r => r.is_igst) : false
          }
        })
      }

      return {
        booking: updatedBooking,
        rooms: updatedRooms
      }
    })

    return NextResponse.json(result)
  } catch (error: any) {
    console.error('Error updating booking:', error)
    return NextResponse.json({ error: error.message || 'Failed to update booking' }, { status: 500 })
  }
})
