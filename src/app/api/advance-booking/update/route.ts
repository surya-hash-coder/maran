// app/api/advance-booking/update/route.ts
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'

export const PUT = withLogger(async (req: NextRequest) => {
  try {
    const body = await req.json()
    const {
      bookingId,
      customerId,
      phoneNumber,
      customerName,
      checkIn,
      numberOfRooms,
      isadvance,
      isonline,
      amount,
      method,
      transaction,
      bank,
      arriveFrom,
      bookedRooms,
      roomChanges
    } = body

    // Validate required fields
    if (!bookingId || !phoneNumber || !customerName || !checkIn) {
      return NextResponse.json({ message: 'Missing required fields' }, { status: 400 })
    }

    // Validate that all rooms have been assigned
    const unassignedRooms = bookedRooms.filter((room: any) => !room.roomId)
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

      // 2. Update the booking
      const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: {
          customerId: customer.id,
          date: new Date(checkIn),
          rooms: numberOfRooms,
          isadvance: isadvance,
          isonline: isonline,
          arriveFrom: arriveFrom || null,
          bookingstatus: 2 // Advance status
        }
      })

      // 3. Get existing booked rooms
      const existingBookedRooms = await tx.bookingRoom.findMany({
        where: { bookingId: bookingId }
      })

      // 4. Process room changes, additions, and deletions
      const existingRoomIds = existingBookedRooms.map(room => room.id)
      const newRoomIds = bookedRooms.filter((room: any) => room.id).map((room: any) => room.id)

      // Find rooms to delete (exist in DB but not in the new list)
      const roomsToDelete = existingRoomIds.filter(id => !newRoomIds.includes(id))

      // Delete removed rooms
      if (roomsToDelete.length > 0) {
        await tx.bookingRoom.deleteMany({
          where: {
            id: { in: roomsToDelete }
          }
        })
      }

      // Process each room (update existing or create new)
      for (const room of bookedRooms) {
        if (room.id) {
          // Update existing room
          await tx.bookingRoom.update({
            where: { id: room.id },
            data: {
              roomId: room.roomId,
              checkIn: new Date(room.checkIn),
              checkOut: new Date(room.checkOut),
              adults: room.adults,
              children: room.children,
              isCheckIn: room.isCheckIn,
              extraBeds: room.extraBeds,
              isAc: room.isAc,
              bookedPrice: room.bookedPrice
            }
          })
        } else {
          // Create new room - use both roomId and booking relation
          await tx.bookingRoom.create({
            data: {
              roomId: room.roomId,
              bookingId: bookingId,
              checkIn: new Date(room.checkIn),
              checkOut: new Date(room.checkOut),
              adults: room.adults,
              children: room.children,
              isCheckIn: room.isCheckIn,
              extraBeds: room.extraBeds,
              isAc: room.isAc,
              bookedPrice: room.bookedPrice
            }
          })
        }
      }

      // 5. Update payment if amount is provided
      if (amount && parseFloat(amount) > 0) {
        // Find existing payment
        const existingPayment = await tx.payment.findFirst({
          where: { bookingId: bookingId }
        })

        if (existingPayment) {
          // Update existing payment
          await tx.payment.update({
            where: { id: existingPayment.id },
            data: {
              amount: parseFloat(amount),
              method: method,
              transactionid: transaction || null,
              bankAccountId: bank && bank !== '0' ? parseInt(bank) : null
            }
          })
        } else {
          // Create new payment
          await tx.payment.create({
            data: {
              bookingId: bookingId, // Use bookingId directly for unchecked input
              amount: parseFloat(amount),
              method: method,
              transactionid: transaction || null,
              bankAccountId: bank && bank !== '0' ? parseInt(bank) : null
            }
          })
        }
      }

      // 6. Return updated booking with all relations
      return await tx.booking.findUnique({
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
    })

    return NextResponse.json({
      success: true,
      message: 'Booking updated successfully',
      booking: result
    })
  } catch (error) {
    console.error('Error updating advance booking:', error)
    throw error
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
