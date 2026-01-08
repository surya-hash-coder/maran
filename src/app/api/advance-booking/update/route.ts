// app/api/advance-booking/update/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export async function PUT(req: NextRequest) {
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
        const roomData = {
          bookingId: bookingId,
          roomId: room.roomId,
          checkIn: new Date(room.checkIn),
          checkOut: new Date(room.checkOut),
          adults: room.adults,
          children: room.children,
          extraBeds: room.extraBeds,
          isAc: room.isAc,
          bookedPrice: room.bookedPrice
        }

        if (room.id) {
          // Update existing room
          await tx.bookingRoom.update({
            where: { id: room.id },
            data: roomData
          })
        } else {
          // Create new room
          await tx.bookingRoom.create({
            data: roomData
          })
        }
      }

      // 5. Update payment if amount is provided
      if (amount && parseFloat(amount) > 0) {
        // Find existing payment
        const existingPayment = await tx.payment.findFirst({
          where: { bookingId: bookingId }
        })

        const paymentData = {
          bookingId: bookingId,
          amount: parseFloat(amount),
          method: method,
          transactionid: transaction || null,
          bankAccountId: bank && bank !== '0' ? parseInt(bank) : null
        }

        if (existingPayment) {
          // Update existing payment
          await tx.payment.update({
            where: { id: existingPayment.id },
            data: paymentData
          })
        } else {
          // Create new payment
          await tx.payment.create({
            data: paymentData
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
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to update booking'
      },
      { status: 500 }
    )
  } finally {
    await prisma.$disconnect()
  }
}

// GET - Fetch single booking details
export async function GET(req: NextRequest) {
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

    // Format response
    const formattedBooking = {
      ...booking,
      customerName: booking.customer.name,
      customerPhone: booking.customer.phoneNumber
    }

    return NextResponse.json(formattedBooking)
  } catch (error) {
    console.error('Error fetching booking:', error)
    return NextResponse.json({ message: 'Failed to fetch booking details' }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}
