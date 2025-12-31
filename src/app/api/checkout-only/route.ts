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
    console.log({ bookingId, totalAmount, checkout })
    const serviceAmount = Number(body.serviceAmount) || 0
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
    const activeRooms = booking.bookedRooms.filter(room => !room.isCheckedOut)
    if (activeRooms.length === 0) {
      return NextResponse.json({ success: false, error: 'All rooms are already checked out' }, { status: 400 })
    }
    const totalPaid = booking.payments.reduce((sum, payment) => {
      return sum + parseFloat(payment.amount.toString())
    }, 0)
    const balance = parseFloat(totalAmount.toString()) - totalPaid
    const currentDate = new Date(checkout)
    let invoiceId = null
    let isTaxBill = false
    if (!booking.bill) {
      const totalTax = booking.bookedRooms.reduce((sum, room) => {
        return sum + (Number(room.tax) || 0)
      }, 0)

      isTaxBill = totalTax > 0
      let prefixName: string

      if (booking.is_mmt) {
        prefixName = 'makemytrip'
      } else {
        prefixName = isTaxBill ? 'tax' : 'non_tax'
      }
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

    await prisma.$transaction([
      prisma.booking.update({
        where: { id: bookingId },
        data: {
          bookingstatus: 0
        }
      }),
      ...activeRooms.map(room =>
        prisma.room.update({
          where: { id: room.roomId },
          data: {
            roomStatus: 0,
            updatedAt: currentDate
          }
        })
      ),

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
    const updatedRooms = await prisma.bookingRoom.findMany({
      where: { bookingId },
      select: {
        bookedPrice: true,
        tax_percentage: true,
        extraBedPrice: true,
        extraBeds: true,
        stayed: true,
        is_igst: true
      }
    })

    // SUM real tax = (RoomAmount + ExtraBedAmount) * stay * GST%
    const totalTaxAmount = updatedRooms.reduce((sum, room) => {
      const roomBase = Number(room.bookedPrice) + Number(room.extraBedPrice) * room.extraBeds
      const dailyTax = (roomBase * (Number(room.tax_percentage) || 0)) / 100
      return sum + dailyTax * (room.stayed || 1)
    }, 0)

    // bill-level IGST = true if ANY room in booking has IGST active
    const isIGST = booking.bookedRooms.some(room => room.is_igst === true)
    if (!booking.bill) {
      await prisma.bill.create({
        data: {
          bookingId,
          totalAmount,
          invoiceId,
          istax: isTaxBill,
          taxAmount: totalTaxAmount,
          is_igst: isIGST,
          serviceAmount,
          is_mmt: booking.is_mmt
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
