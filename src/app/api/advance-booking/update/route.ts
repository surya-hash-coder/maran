// app/api/advance-booking/update/route.ts
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'

const USER_TIMEZONE = 'Asia/Kolkata' // IST = UTC+5:30

// Helper function to convert local datetime to UTC for storage
const localToUTC = (localDateTime: string): Date => {
  if (!localDateTime) return new Date()
  // Parse the local datetime string and convert to UTC
  const zonedDate = fromZonedTime(localDateTime, USER_TIMEZONE)
  return zonedDate
}

// Helper function to convert UTC to local datetime for display
const utcToLocal = (utcDate: Date): string => {
  if (!utcDate) return ''
  const zonedDate = toZonedTime(utcDate, USER_TIMEZONE)
  // Format to YYYY-MM-DDThh:mm
  return zonedDate.toISOString().slice(0, 16)
}

export const PUT = withLogger(async (req: NextRequest) => {
  try {
    const body = await req.json()
    const {
      bookingId,
      customerId,
      phoneNumber,
      customerName,
      checkIn, // This comes as local datetime string from frontend
      numberOfRooms,
      isadvance,
      isonline,
      is_mmt, // Add MMT flag
      amount,
      method,
      transaction,
      bank,
      arriveFrom,
      bookedRooms,
      roomChanges,
      payments // Support multiple payments
    } = body

    // Validate required fields
    if (!bookingId || !phoneNumber || !customerName || !checkIn) {
      return NextResponse.json({ message: 'Missing required fields' }, { status: 400 })
    }

    // Validate that all rooms have been assigned
    const unassignedRooms = bookedRooms?.filter((room: any) => !room.roomId) || []
    if (unassignedRooms.length > 0) {
      return NextResponse.json({ message: 'All rooms must be assigned before updating' }, { status: 400 })
    }

    // Start a transaction
    const result = await prisma.$transaction(async tx => {
      // 1. Update or create customer
      let customer
      if (customerId) {
        customer = await tx.customer.update({
          where: { id: customerId },
          data: {
            name: customerName,
            phoneNumber: phoneNumber
          }
        })
      } else {
        // Check if customer exists with this phone number
        customer = await tx.customer.findFirst({
          where: { phoneNumber: phoneNumber }
        })

        if (!customer) {
          customer = await tx.customer.create({
            data: {
              name: customerName,
              phoneNumber: phoneNumber
            }
          })
        }
      }

      // Convert check-in from local to UTC for storage
      const utcCheckIn = localToUTC(checkIn)

      // 2. Update the booking
      const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: {
          customerId: customer.id,
          date: utcCheckIn,
          rooms: numberOfRooms,
          isadvance: isadvance !== undefined ? isadvance : true,
          isonline: isonline || false,
          is_mmt: is_mmt || false,
          arriveFrom: arriveFrom || null,
          bookingstatus: 2 // Advance status
        }
      })

      // 3. Get existing booked rooms
      const existingBookedRooms = await tx.bookingRoom.findMany({
        where: { bookingId: bookingId }
      })

      // 4. Process room changes if provided
      if (roomChanges && roomChanges.length > 0) {
        for (const roomChange of roomChanges) {
          const { bookingRoomId, oldRoomId, newRoomId, newBookedPrice } = roomChange

          // Update the old room status to available (0)
          if (oldRoomId) {
            await tx.room.update({
              where: { id: oldRoomId },
              data: {
                roomStatus: 0,
                lastUpdatedById: 1, // You might want to get this from session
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
                lastUpdatedById: 1,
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

      // Process room additions, updates, and deletions
      const existingRoomIds = existingBookedRooms.map(room => room.id)
      const newRoomIds = bookedRooms?.filter((room: any) => room.id).map((room: any) => room.id) || []

      // Find rooms to delete (exist in DB but not in the new list)
      const roomsToDelete = existingRoomIds.filter(id => !newRoomIds.includes(id))

      // Delete removed rooms and update room status
      if (roomsToDelete.length > 0) {
        // Get rooms that are being deleted to update their status
        const deletedRooms = await tx.bookingRoom.findMany({
          where: { id: { in: roomsToDelete } },
          select: { roomId: true }
        })

        // Update room status to available for deleted rooms
        for (const deletedRoom of deletedRooms) {
          if (deletedRoom.roomId) {
            await tx.room.update({
              where: { id: deletedRoom.roomId },
              data: {
                roomStatus: 0,
                lastUpdatedById: 1,
                updatedAt: new Date()
              }
            })
          }
        }

        // Delete the booking rooms
        await tx.bookingRoom.deleteMany({
          where: {
            id: { in: roomsToDelete }
          }
        })
      }

      // Process each room (update existing or create new)
      for (const room of bookedRooms || []) {
        // Convert check-in and check-out from local to UTC
        const roomCheckInUTC = localToUTC(room.checkIn)
        const roomCheckOutUTC = localToUTC(room.checkOut)

        if (room.id) {
          // Get old room data to update status if room changed
          const oldRoomData = await tx.bookingRoom.findUnique({
            where: { id: room.id },
            select: { roomId: true }
          })

          // If room ID changed, update room statuses
          if (oldRoomData && oldRoomData.roomId !== room.roomId) {
            // Free up old room
            if (oldRoomData.roomId) {
              await tx.room.update({
                where: { id: oldRoomData.roomId },
                data: {
                  roomStatus: 0,
                  lastUpdatedById: 1,
                  updatedAt: new Date()
                }
              })
            }

            // Occupy new room
            if (room.roomId) {
              await tx.room.update({
                where: { id: room.roomId },
                data: {
                  roomStatus: 1,
                  lastUpdatedById: 1,
                  updatedAt: new Date()
                }
              })
            }
          }

          // Update existing room
          await tx.bookingRoom.update({
            where: { id: room.id },
            data: {
              roomId: room.roomId,
              checkIn: roomCheckInUTC,
              checkOut: roomCheckOutUTC,
              adults: room.adults || 1,
              children: room.children || 0,
              isCheckIn: room.isCheckIn || false,
              extraBeds: room.extraBeds || 0,
              isAc: room.isAc || false,
              bookedPrice: room.bookedPrice || 0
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
              lastUpdatedById: 1,
              updatedAt: new Date()
            }
          })

          await tx.bookingRoom.create({
            data: {
              roomId: room.roomId,
              bookingId: bookingId,
              checkIn: roomCheckInUTC,
              checkOut: roomCheckOutUTC,
              adults: room.adults || 1,
              children: room.children || 0,
              isCheckIn: room.isCheckIn || false,
              extraBeds: room.extraBeds || 0,
              isAc: room.isAc || false,
              bookedPrice: room.bookedPrice || 0
            }
          })
        }
      }

      // 5. Handle payments - support multiple payments
      // Use payments array if provided, otherwise fall back to single payment fields
      const paymentsToProcess =
        payments ||
        (amount
          ? [
              {
                amount,
                method,
                transactionid: transaction,
                bankAccountId: bank
              }
            ]
          : [])

      if (paymentsToProcess.length > 0) {
        // Delete all existing payments for this booking
        await tx.payment.deleteMany({
          where: { bookingId: bookingId }
        })

        // Create new payments
        for (const payment of paymentsToProcess) {
          if (payment.amount && parseFloat(payment.amount) > 0) {
            await tx.payment.create({
              data: {
                bookingId: bookingId,
                amount: parseFloat(payment.amount),
                method: parseInt(payment.method) || 0,
                transactionid: payment.transactionid || null,
                bankAccountId:
                  payment.bankAccountId && payment.bankAccountId !== '0' && payment.bankAccountId !== 0
                    ? parseInt(payment.bankAccountId.toString())
                    : null,
                status: true
                // userId: 1
              }
            })
          }
        }
      }

      // 6. Return updated booking with all relations
      const finalBooking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          customer: true,
          bookedRooms: {
            include: {
              room: {
                include: {
                  type: true,
                  floor: true
                }
              }
            }
          },
          payments: true
        }
      })

      // Convert dates to local timezone for response
      if (finalBooking) {
        // Convert booking date
        finalBooking.date = toZonedTime(finalBooking.date, USER_TIMEZONE)

        // Convert room dates
        for (const room of finalBooking.bookedRooms) {
          room.checkIn = toZonedTime(room.checkIn, USER_TIMEZONE)
          room.checkOut = toZonedTime(room.checkOut, USER_TIMEZONE)
        }
      }

      return finalBooking
    })

    return NextResponse.json({
      success: true,
      message: 'Booking updated successfully',
      booking: result
    })
  } catch (error) {
    console.error('Error updating advance booking:', error)
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to update booking',
        error: error instanceof Error ? error.stack : String(error)
      },
      { status: 500 }
    )
  }
})

export const GET = withLogger(async (req: NextRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const bookingId = searchParams.get('id')

    if (!bookingId) {
      return NextResponse.json({ message: 'Booking ID is required' }, { status: 400 })
    }

    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(bookingId) },
      include: {
        customer: true,
        bookedRooms: {
          include: {
            room: {
              include: {
                type: true,
                floor: true
              }
            }
          }
        },
        payments: true
      }
    })

    if (!booking) {
      return NextResponse.json({ message: 'Booking not found' }, { status: 404 })
    }

    const formattedBooking = {
      ...booking,
      customerName: booking.customer.name,
      customerPhone: booking.customer.phoneNumber
    }

    return NextResponse.json(formattedBooking)
  } catch (error) {
    console.error('Error fetching booking:', error)
    throw error
  }
})
