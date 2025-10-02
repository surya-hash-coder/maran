// app/api/mmt/booking/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// GetBooking: Receive bookings from MMT
export async function POST(request: NextRequest) {
  try {
    const bookingData = await request.json()

    const { mmtBookingId, customerDetails, roomDetails, checkIn, checkOut, totalAmount, paymentDetails, guestDetails } =
      bookingData

    // Start transaction
    const result = await prisma.$transaction(async tx => {
      // Create or find customer
      let customer = await tx.customer.findFirst({
        where: {
          OR: [{ phoneNumber: customerDetails.phone }, { name: customerDetails.name }]
        }
      })

      if (!customer) {
        customer = await tx.customer.create({
          data: {
            name: customerDetails.name,
            phoneNumber: customerDetails.phone,
            address: customerDetails.address,
            idNumber: customerDetails.idNumber
          }
        })
      }

      // Generate booking reference
      const bookingPrefix = await tx.bookingprefix.findFirst({
        where: { status: true }
      })

      const bookingRef = `${bookingPrefix?.prefix || 'MMT'}${String(bookingPrefix?.number || 1).padStart(4, '0')}`

      // Update booking prefix number
      if (bookingPrefix) {
        await tx.bookingprefix.update({
          where: { id: bookingPrefix.id },
          data: { number: bookingPrefix.number + 1 }
        })
      }

      // Create booking
      const booking = await tx.booking.create({
        data: {
          bookingref: bookingRef,
          customerId: customer.id,
          userId: 1, // System user for MMT bookings
          isonline: true,
          rooms: roomDetails.length,
          date: new Date(checkIn),
          bookingTypeId: 1, // Assuming online booking type
          bookingstatus: 1, // Confirmed
          isadvance: true
        }
      })

      // Create booking rooms
      const bookingRooms = []
      for (const room of roomDetails) {
        const availableRoom = await tx.room.findFirst({
          where: {
            typeId: room.roomTypeId,
            status: true,
            roomstatus: 0,
            bookingRooms: {
              none: {
                checkIn: { lte: new Date(checkOut) },
                checkOut: { gte: new Date(checkIn) },
                status: true
              }
            }
          }
        })

        if (!availableRoom) {
          throw new Error(`No available room of type ${room.roomTypeId}`)
        }

        const bookingRoom = await tx.bookingRoom.create({
          data: {
            bookingId: booking.id,
            roomId: availableRoom.id,
            checkIn: new Date(checkIn),
            checkOut: new Date(checkOut),
            bookedPrice: room.price,
            adults: room.adults || 1,
            children: room.children || 0,
            isAc: room.isAc || false
          }
        })

        // Add occupancy details
        for (const guest of guestDetails) {
          await tx.occupancy.create({
            data: {
              bookingRoomId: bookingRoom.id,
              name: guest.name,
              phone: guest.phone,
              address: guest.address
            }
          })
        }

        bookingRooms.push(bookingRoom)
      }

      // Create bill
      const bill = await tx.bill.create({
        data: {
          bookingId: booking.id,
          totalAmount: totalAmount,
          istax: true
        }
      })

      // Create payment record
      if (paymentDetails) {
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            billId: bill.id,
            amount: paymentDetails.amount || totalAmount,
            method: paymentDetails.method || 2, // Online payment
            transactionid: mmtBookingId,
            note: `MMT Booking - ${mmtBookingId}`
          }
        })
      }

      return {
        booking,
        bookingRooms,
        bill,
        customer
      }
    })

    return NextResponse.json({
      success: true,
      bookingId: result.booking.id,
      bookingRef: result.booking.bookingref,
      mmtBookingId,
      status: 'confirmed',
      message: 'Booking created successfully'
    })
  } catch (error: any) {
    console.error('Booking creation error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to create booking'
        //   mmtBookingId: bookingData?.mmtBookingId
      },
      { status: 500 }
    )
  }
}
