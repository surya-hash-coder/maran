// app/api/mmt/cancel/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// CancelBooking: Accept/decline cancellations
export async function POST(request: NextRequest) {
  try {
    const { mmtBookingId, bookingRef, cancellationReason, refundAmount } = await request.json()

    if (!mmtBookingId && !bookingRef) {
      return NextResponse.json({ error: 'Either mmtBookingId or bookingRef is required' }, { status: 400 })
    }

    // Find booking
    const booking = await prisma.booking.findFirst({
      where: {
        OR: [
          { bookingref: bookingRef },
          {
            payments: {
              some: {
                transactionid: mmtBookingId
              }
            }
          }
        ],
        status: true
      },
      include: {
        bookedRooms: {
          include: {
            room: true
          }
        },
        payments: true,
        bill: true
      }
    })

    if (!booking) {
      return NextResponse.json(
        {
          success: false,
          error: 'Booking not found',
          canCancel: false
        },
        { status: 404 }
      )
    }

    // Check if cancellation is allowed (not checked in, future date)
    const checkInDate = booking.bookedRooms[0]?.checkIn
    const now = new Date()
    const canCancel = checkInDate > now && !booking.bookedRooms.some(br => br.isCheckedOut)

    if (!canCancel) {
      return NextResponse.json(
        {
          success: false,
          error: 'Cancellation not allowed - booking already started or checked in',
          canCancel: false,
          bookingStatus: booking.bookingstatus
        },
        { status: 400 }
      )
    }

    // Process cancellation
    const result = await prisma.$transaction(async tx => {
      // Update booking status to cancelled
      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          bookingstatus: 3, // Cancelled status
          status: false
        }
      })

      // Update booking rooms status
      await tx.bookingRoom.updateMany({
        where: { bookingId: booking.id },
        data: { status: false }
      })

      // Create refund payment record if refund amount is provided
      if (refundAmount && refundAmount > 0) {
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            billId: booking.bill?.id,
            amount: -Math.abs(refundAmount), // Negative amount for refund
            method: 2, // Online refund
            transactionid: `REFUND-${mmtBookingId || booking.bookingref}`,
            note: `Cancellation refund - ${cancellationReason || 'No reason provided'}`
          }
        })
      }

      return updatedBooking
    })

    return NextResponse.json({
      success: true,
      bookingId: result.id,
      bookingRef: result.bookingref,
      mmtBookingId,
      status: 'cancelled',
      refundAmount: refundAmount || 0,
      message: 'Booking cancelled successfully',
      canCancel: true
    })
  } catch (error) {
    console.error('Booking cancellation error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to cancel booking',
        canCancel: false
      },
      { status: 500 }
    )
  }
}
