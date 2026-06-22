// /api/checkout/process-refund/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { sendSMS } from '@/utils/sendsms'
import { withLogger } from '@/libs/withlogger'

export const POST = withLogger(async (request: NextRequest) => {
  try {
    const body = await request.json()
    const {
      bookingId,
      amount, // Refund amount
      method, // Payment method for refund
      note,
      transact, // Transaction reference
      bank, // Bank account ID
      totalAmount,
      paid,
      balance,
      checkoutDate,
      serviceAmount,
      isRefund = false
    } = body

    console.log('Refund & Checkout Request:', {
      bookingId,
      amount,
      method,
      transact,
      bank,
      isRefund
    })

    if (!bookingId) {
      return NextResponse.json({ success: false, error: 'Missing bookingId' }, { status: 400 })
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        bookedRooms: {
          where: {
            status: true
          }
        },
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

    const currentDate = checkoutDate ? new Date(checkoutDate) : new Date()
    let invoiceId: any = null
    let isTaxBill = false

    // Start transaction
    const result = await prisma.$transaction(async tx => {
      // 1. Process refund if amount is provided
      let refundRecord = null
      if (isRefund && amount && amount > 0) {
        // Validate transaction details for non-cash refunds
        if (method !== 0 && (!transact || !bank)) {
          throw new Error('Transaction reference and bank account are required for non-cash refunds')
        }

        // Create refund payment record with negative amount
        refundRecord = await tx.payment.create({
          data: {
            bookingId: bookingId,
            amount: -Math.abs(amount), // Store as negative for refund
            method: method,
            date: new Date(),
            transactionid: transact || '',
            note: note || `Refund processed at checkout. ${note || ''}`,
            bankAccountId: method !== 0 ? bank : null,
            status: true, // Active status for tracking
            isadvance: false,
            createdAt: new Date()
          }
        })
      }

      // 2. Update booking status to checked out
      const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: {
          bookingstatus: 0 // Checked out
        }
      })

      // 3. Update room statuses to available
      for (const room of activeRooms) {
        if (room.roomId) {
          await tx.room.update({
            where: { id: room.roomId },
            data: {
              roomStatus: 0, // Available
              lastUpdatedById: 1, // You might want to get this from session
              updatedAt: currentDate
            }
          })
        }
      }

      // 4. Update booking rooms to checked out
      for (const room of activeRooms) {
        const checkInDate = new Date(room.checkIn)
        const durationInMs = currentDate.getTime() - checkInDate.getTime()
        const stayedDays = Math.max(1, Math.ceil(durationInMs / (1000 * 60 * 60 * 24)))

        await tx.bookingRoom.update({
          where: { id: room.id },
          data: {
            isCheckedOut: true,
            checkOut: currentDate,
            stayed: stayedDays
          }
        })
      }

      // 5. Create bill if not exists
      let billCreated = false
      const updatedRooms = await tx.bookingRoom.findMany({
        where: { bookingId, status: true },
        select: {
          bookedPrice: true,
          tax_percentage: true,
          extraBedPrice: true,
          extraBeds: true,
          stayed: true,
          is_igst: true
        }
      })

      // Calculate total tax amount
      const totalTaxAmount = updatedRooms.reduce((sum, room) => {
        const roomBase = Number(room.bookedPrice) + Number(room.extraBedPrice) * (room.extraBeds || 0)
        const dailyTax = (roomBase * (Number(room.tax_percentage) || 0)) / 100
        return sum + dailyTax * (room.stayed || 1)
      }, 0)

      // Check if any room has IGST
      const isIGST = booking.bookedRooms.some(room => room.is_igst === true)

      // Check if tax bill
      isTaxBill = totalTaxAmount > 0

      if (!booking.bill) {
        // Get invoice prefix based on booking type and tax status
        let prefixName: string
        if (booking.is_mmt) {
          prefixName = 'makemytrip'
        } else {
          prefixName = isTaxBill ? 'tax' : 'non_tax'
        }

        const invoicePrefix = await tx.invoiceprefix.findFirst({
          where: {
            name: prefixName,
            status: true
          }
        })

        if (!invoicePrefix) {
          throw new Error(`No active invoice prefix found for ${prefixName}`)
        }

        const formattedNumber = String(invoicePrefix.number).padStart(4, '0')
        invoiceId = `${invoicePrefix.prefix}${formattedNumber}`

        await tx.invoiceprefix.update({
          where: { id: invoicePrefix.id },
          data: { number: invoicePrefix.number + 1 }
        })

        await tx.bill.create({
          data: {
            bookingId,
            totalAmount: totalAmount || booking.bookedRooms.reduce((sum, room) => sum + Number(room.bookedPrice), 0),
            invoiceId,
            istax: isTaxBill,
            taxAmount: totalTaxAmount,
            is_igst: isIGST,
            serviceAmount: serviceAmount || 0,
            is_mmt: booking.is_mmt
          }
        })
        billCreated = true
      }

      return {
        refundRecord,
        updatedBooking,
        billCreated,
        invoiceId,
        isTaxBill
      }
    })

    // Calculate totals
    const totalPaid = booking.payments.reduce((sum, payment) => {
      // Convert Decimal to number for comparison
      const amount = Number(payment.amount)
      // Only include positive payments, not refunds
      if (amount > 0) {
        return sum + amount
      }
      return sum
    }, 0)

    // If refund was processed, subtract it from total paid
    const finalPaidAmount = result.refundRecord ? totalPaid - Math.abs(amount) : totalPaid

    const finalBalance =
      (totalAmount || booking.bookedRooms.reduce((sum, room) => sum + Number(room.bookedPrice), 0)) - finalPaidAmount

    // Send SMS notification (optional)
    if (booking.customer?.phoneNumber) {
      try {
        let message = ''
        if (result.refundRecord) {
          message = `Refund of ${formatCurrency(amount)} has been processed for booking #${booking.bookingref}. Thank you for staying with us!`
        } else {
          message = `Checkout completed for booking #${booking.bookingref}. Thank you for staying with us!`
        }
        // await sendSMS(booking.customer.phoneNumber, message)
      } catch (smsError) {
        console.error('SMS sending failed:', smsError)
        // Don't fail the transaction if SMS fails
      }
    }

    return NextResponse.json({
      success: true,
      message: result.refundRecord
        ? `Refund of ${formatCurrency(amount)} processed and booking #${bookingId} checked out successfully`
        : `Booking #${bookingId} checked out successfully`,
      data: {
        bookingId: bookingId,
        bookingRef: booking.bookingref,
        checkoutTime: currentDate,
        roomsFreed: activeRooms.length,
        billCreated: result.billCreated,
        invoiceId: result.invoiceId,
        isTaxBill: result.isTaxBill,
        refundProcessed: !!result.refundRecord,
        refundAmount: result.refundRecord ? amount : 0,
        refundMethod: result.refundRecord ? method : null,
        refundTransactionId: result.refundRecord ? transact : null,
        totalAmount: totalAmount || booking.bookedRooms.reduce((sum, room) => sum + Number(room.bookedPrice), 0),
        totalPaid: finalPaidAmount,
        balance: finalBalance
      }
    })
  } catch (error: any) {
    console.error('Refund & Checkout error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to process refund and checkout'
      },
      { status: 500 }
    )
  }
})

// Helper function to format currency
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(amount)
}
