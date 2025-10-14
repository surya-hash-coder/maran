import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { z } from 'zod'

// Validation schema for partial room checkout
const partialCheckoutSchema = z.object({
  bookingId: z.number().int().positive(),
  roomIds: z.array(z.number().int().positive()).min(1),
  checkoutDate: z.string().optional()
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    console.log('Partial checkout request:', body)

    const validatedData = partialCheckoutSchema.parse(body)
    const { bookingId, roomIds, checkoutDate } = validatedData

    return await prisma.$transaction(async tx => {
      // Fetch booking with all related data
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          bookedRooms: true,
          bill: true,
          payments: true
        }
      })

      if (!booking) {
        return NextResponse.json({ success: false, error: 'Booking not found' }, { status: 404 })
      }

      if (booking.bookingstatus === 0) {
        return NextResponse.json({ success: false, error: 'Booking already closed' }, { status: 400 })
      }

      // Verify all requested rooms belong to this booking
      const bookingRoomIds = booking.bookedRooms.map(br => br.roomId)
      const invalidRooms = roomIds.filter(rid => !bookingRoomIds.includes(rid))

      if (invalidRooms.length > 0) {
        return NextResponse.json(
          {
            success: false,
            error: 'Some rooms do not belong to this booking',
            invalidRoomIds: invalidRooms
          },
          { status: 400 }
        )
      }

      // Get rooms to checkout
      const roomsToCheckout = booking.bookedRooms.filter(br => roomIds.includes(br.roomId))

      // Check if any rooms are already checked out
      const alreadyCheckedOut = roomsToCheckout.filter(r => r.isCheckedOut)
      if (alreadyCheckedOut.length > 0) {
        return NextResponse.json(
          {
            success: false,
            error: 'Some rooms are already checked out',
            checkedOutRoomIds: alreadyCheckedOut.map(r => r.roomId)
          },
          { status: 400 }
        )
      }

      const currentDate = checkoutDate ? new Date(checkoutDate) : new Date()

      // Fetch room tax percentage
      const roomTax = await tx.tax.findUnique({
        where: { name: 'room' }
      })

      if (!roomTax) {
        return NextResponse.json({ success: false, error: 'Room tax configuration not found' }, { status: 400 })
      }

      // Process each room checkout
      const checkoutResults = []
      for (const room of roomsToCheckout) {
        const checkInDate = new Date(room.checkIn)
        const durationInMs = currentDate.getTime() - checkInDate.getTime()
        const stayedDays = Math.max(1, Math.ceil(durationInMs / (1000 * 60 * 60 * 24)))

        const bookedPrice = Number(room.bookedPrice) || 0
        const extraBedPrice = Number(room.extraBedPrice) || 0
        const extraBeds = Number(room.extraBeds) || 0

        // Calculate total room price including extra beds
        const totalRoomPrice = (bookedPrice + (extraBeds > 0 ? extraBedPrice * extraBeds : 0)) * stayedDays
        const taxAmount = (totalRoomPrice * roomTax.percentage) / 100

        // Update booking room with checkout info
        const updatedRoom = await tx.bookingRoom.update({
          where: { id: room.id },
          data: {
            isCheckedOut: true,
            checkOut: currentDate,
            stayed: stayedDays,
            tax_percentage: roomTax.percentage,
            tax: taxAmount
          }
        })

        // Update room status to available
        await tx.room.update({
          where: { id: room.roomId },
          data: {
            roomStatus: 0,
            updatedAt: currentDate
          }
        })

        checkoutResults.push({
          roomId: room.roomId,
          stayedDays,
          roomPrice: totalRoomPrice,
          tax: taxAmount,
          total: totalRoomPrice + taxAmount
        })
      }

      // Check if all rooms are now checked out
      const remainingRooms = await tx.bookingRoom.findMany({
        where: {
          bookingId,
          isCheckedOut: false
        }
      })

      const allRoomsCheckedOut = remainingRooms.length === 0

      // If all rooms are checked out, close the booking
      if (allRoomsCheckedOut) {
        await tx.booking.update({
          where: { id: bookingId },
          data: { bookingstatus: 0 }
        })
      }

      // Calculate updated totals for the entire booking
      const allBookedRooms = await tx.bookingRoom.findMany({
        where: { bookingId }
      })

      const subtotal = allBookedRooms.reduce((sum, room) => {
        const bookedPrice = Number(room.bookedPrice) || 0
        const extraBedPrice = Number(room.extraBedPrice) || 0
        const extraBeds = Number(room.extraBeds) || 0
        const stayed = room.stayed || 1

        return sum + (bookedPrice + (extraBeds > 0 ? extraBedPrice * extraBeds : 0)) * stayed
      }, 0)

      const totalTax = allBookedRooms.reduce((sum, room) => {
        return sum + (Number(room.tax) || 0)
      }, 0)

      const grandTotal = subtotal + totalTax

      // Update or create bill
      let bill
      if (booking.bill) {
        bill = await tx.bill.update({
          where: { id: booking.bill.id },
          data: {
            totalAmount: grandTotal,
            updatedAt: new Date()
          }
        })
      } else if (allRoomsCheckedOut) {
        // Only create bill if all rooms are checked out
        const isTaxBill = totalTax > 0
        const prefixName = isTaxBill ? 'tax' : 'non_tax'

        const invoicePrefix = await tx.invoiceprefix.findFirst({
          where: {
            name: prefixName,
            status: true
          }
        })

        if (!invoicePrefix) {
          return NextResponse.json(
            {
              success: false,
              error: `No active invoice prefix found for ${prefixName}`
            },
            { status: 400 }
          )
        }

        const formattedNumber = String(invoicePrefix.number).padStart(4, '0')
        const invoiceId = `${invoicePrefix.prefix}${formattedNumber}`

        await tx.invoiceprefix.update({
          where: { id: invoicePrefix.id },
          data: { number: invoicePrefix.number + 1 }
        })

        bill = await tx.bill.create({
          data: {
            bookingId,
            invoiceId,
            totalAmount: grandTotal,
            istax: isTaxBill
          }
        })
      }

      // Calculate payment summary
      const totalPaid = booking.payments.reduce((sum, p) => sum + Number(p.amount), 0)
      const balance = grandTotal - totalPaid

      return NextResponse.json({
        success: true,
        data: {
          bookingId,
          checkedOutRooms: checkoutResults,
          remainingRooms: remainingRooms.length,
          allRoomsCheckedOut,
          bookingClosed: allRoomsCheckedOut,
          billing: {
            subtotal,
            tax: totalTax,
            grandTotal,
            totalPaid,
            balance
          },
          bill: bill || null,
          message: allRoomsCheckedOut
            ? 'All rooms checked out. Booking closed successfully.'
            : `${checkoutResults.length} room(s) checked out. ${remainingRooms.length} room(s) remaining.`
        }
      })
    })
  } catch (error: any) {
    console.error('Partial checkout error:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: 'Invalid data', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ success: false, error: 'Server error', details: error.message }, { status: 500 })
  }
}

// GET endpoint to fetch checkout-eligible rooms for a booking
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const bookingId = searchParams.get('bookingId')

    if (!bookingId) {
      return NextResponse.json({ success: false, error: 'Booking ID is required' }, { status: 400 })
    }

    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(bookingId) },
      include: {
        bookedRooms: {
          include: {
            room: {
              include: {
                type: true
              }
            }
          }
        }
      }
    })

    if (!booking) {
      return NextResponse.json({ success: false, error: 'Booking not found' }, { status: 404 })
    }

    const eligibleRooms = booking.bookedRooms
      .filter(br => !br.isCheckedOut)
      .map(br => ({
        bookingRoomId: br.id,
        roomId: br.roomId,
        roomNumber: br.room.roomNumber,
        roomType: br.room.type.name,
        checkIn: br.checkIn,
        bookedPrice: br.bookedPrice,
        extraBeds: br.extraBeds,
        extraBedPrice: br.extraBedPrice
      }))

    return NextResponse.json({
      success: true,
      data: {
        bookingId: booking.id,
        eligibleRooms,
        totalRooms: booking.bookedRooms.length,
        checkedOutRooms: booking.bookedRooms.filter(br => br.isCheckedOut).length
      }
    })
  } catch (error: any) {
    console.error('Error fetching eligible rooms:', error)
    return NextResponse.json({ success: false, error: 'Server error', details: error.message }, { status: 500 })
  }
}
