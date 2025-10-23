//api/checkout-only/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { sendSMS } from '@/utils/sendsms'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const bookingId = body.bookingId
    const totalAmount = body.totalamount
    const checkout = body.date

    if (!bookingId || !totalAmount) {
      return NextResponse.json({ success: false, error: 'Missing bookingId or totalAmount' }, { status: 400 })
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        bookedRooms: true,
        bill: true,
        payments: true,
        customer: true
      }
    })

    if (!booking) {
      return NextResponse.json({ success: false, error: 'Booking not found' }, { status: 404 })
    }

    if (booking.bookingstatus === 0) {
      return NextResponse.json({ success: false, error: 'Booking already closed' }, { status: 400 })
    }

    // FILTER: Only get rooms that are NOT yet checked out
    const activeRooms = booking.bookedRooms.filter(room => !room.isCheckedOut)

    if (activeRooms.length === 0) {
      return NextResponse.json({ success: false, error: 'All rooms are already checked out' }, { status: 400 })
    }

    const totalPaid = booking.payments.reduce((sum, payment) => {
      return sum + parseFloat(payment.amount.toString())
    }, 0)

    const balance = parseFloat(totalAmount.toString()) - totalPaid
    const currentDate = new Date(checkout)

    // Generate invoice ID based on tax calculation
    let invoiceId = null
    let isTaxBill = false
    if (!booking.bill) {
      // Calculate total tax from ALL booking rooms (including already checked out)
      const totalTax = booking.bookedRooms.reduce((sum, room) => {
        return sum + (Number(room.tax) || 0)
      }, 0)

      isTaxBill = totalTax > 0
      const prefixName = isTaxBill ? 'tax' : 'non_tax'

      const invoicePrefix = await prisma.invoiceprefix.findFirst({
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
      invoiceId = `${invoicePrefix.prefix}${formattedNumber}`

      await prisma.invoiceprefix.update({
        where: { id: invoicePrefix.id },
        data: { number: invoicePrefix.number + 1 }
      })
    }

    // Transaction - ONLY update active rooms (not already checked out)
    await prisma.$transaction([
      prisma.booking.update({
        where: { id: bookingId },
        data: {
          bookingstatus: 0
        }
      }),
      // FIXED: Only update rooms that are NOT checked out
      ...activeRooms.map(room =>
        prisma.room.update({
          where: { id: room.roomId },
          data: {
            roomStatus: 0,
            updatedAt: currentDate
          }
        })
      ),
      // FIXED: Only update booking rooms that are NOT checked out
      ...activeRooms.map(room => {
        const checkInDate = new Date(room.checkIn)
        const durationInMs = currentDate.getTime() - checkInDate.getTime()
        const stayedDays = Math.max(1, Math.ceil(durationInMs / (1000 * 60 * 60 * 24)))

        return prisma.bookingRoom.update({
          where: { id: room.id },
          data: {
            isCheckedOut: true,
            checkOut: currentDate,
            stayed: stayedDays
          }
        })
      })
    ])

    // Create bill if needed
    let billCreated = false
    if (!booking.bill) {
      await prisma.bill.create({
        data: {
          bookingId,
          totalAmount,
          invoiceId,
          istax: isTaxBill
        }
      })
      billCreated = true
    }

    // if (booking.customer?.phoneNumber) {
    //   await sendSMS(booking.customer.phoneNumber, 'reviewRequest', {
    //     name: booking.customer.name || 'Guest',
    //     date: `on ${new Date().toLocaleDateString('en-IN', {
    //       day: 'numeric',
    //       month: 'short',
    //       year: 'numeric'
    //     })}`
    //   })
    // }

    return NextResponse.json({
      success: true,
      message: `Booking #${bookingId} checked out successfully.`,
      closedBookingId: bookingId,
      roomsFreed: activeRooms.length, // FIXED: Only count newly freed rooms
      billCreated,
      totalAmount,
      totalPaid,
      balance,
      invoiceId,
      isTaxBill
    })
  } catch (error: any) {
    console.error('Checkout error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Server error during checkout',
        details:
          process.env.NODE_ENV === 'development'
            ? {
                name: error?.name,
                message: error?.message,
                stack: error?.stack
              }
            : undefined
      },
      { status: 500 }
    )
  }
}
