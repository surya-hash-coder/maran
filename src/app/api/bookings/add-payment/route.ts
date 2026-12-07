// app/api/bookings/add-payment/route.ts
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'
import { fromZonedTime } from 'date-fns-tz'

const USER_TIMEZONE = 'Asia/Kolkata'

function parsePaymentDate(value: string): Date {
  if (!value) throw new Error('Payment date is required')

  // Already ISO with an explicit timezone → trust as-is
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(value)) {
    const d = new Date(value)
    if (isNaN(d.getTime())) throw new Error('Invalid payment date')
    return d
  }

  // Naive local string → interpret as IST
  const d = fromZonedTime(value, USER_TIMEZONE)
  if (isNaN(d.getTime())) throw new Error('Invalid payment date')
  return d
}

/* ================================
   Shared bill calculator
   (must match PUT /api/bookings/specific exactly)
   ================================*/
function calculateBill(
  bookedRooms: Array<{
    stayed?: number | null
    bookedPrice: any
    tax: any
    extraBedPrice: any
    extraBeds: number | null
  }>
) {
  let roomTotal = 0
  let extraTotal = 0
  let taxTotal = 0

  bookedRooms.forEach((r, index) => {
    const stay = r.stayed ?? 1
    const roomPricePerDay = Number(r.bookedPrice || 0)
    const taxPerDay = Number(r.tax || 0)
    const extraBedPrice = Number(r.extraBedPrice || 0)
    const extraBeds = r.extraBeds || 0

    console.log(`\nRoom ${index + 1} calculation:`)
    console.log(`  stayed=${stay}, bookedPrice=${roomPricePerDay}, tax/day=${taxPerDay}`)
    console.log(`  extraBedPrice=${extraBedPrice} × extraBeds=${extraBeds} × stay=${stay}`)
    console.log(`  Room: ${roomPricePerDay} * ${stay} = ${roomPricePerDay * stay}`)
    console.log(`  Tax : ${taxPerDay} * ${stay} = ${taxPerDay * stay}`)
    console.log(`  Extra: ${extraBedPrice} * ${extraBeds} * ${stay} = ${extraBedPrice * extraBeds * stay}`)

    roomTotal += roomPricePerDay * stay
    extraTotal += extraBedPrice * extraBeds * stay
    taxTotal += taxPerDay * stay
  })

  return {
    roomTotal,
    extraTotal,
    taxTotal,
    totalAmount: roomTotal + extraTotal + taxTotal
  }
}

export const POST = withLogger(async (req: NextRequest) => {
  try {
    const body = await req.json()
    const { bookingId, amount, method, transact, note, paymentDate } = body

    console.log('=== START PAYMENT PROCESS ===')
    console.log('Payload:', JSON.stringify(body, null, 2))

    /* =========================
       1) VALIDATE INPUT
    ============================*/
    if (!bookingId || Number.isNaN(Number(bookingId))) {
      return NextResponse.json({ success: false, message: 'Valid bookingId is required' }, { status: 400 })
    }
    if (typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json({ success: false, message: 'Amount must be greater than 0' }, { status: 400 })
    }
    if (![0, 1, 2].includes(Number(method))) {
      return NextResponse.json(
        { success: false, message: 'Invalid payment method (0=Cash, 1=Card, 2=Online)' },
        { status: 400 }
      )
    }
    // Transaction ID required for Card/Online
    if ((Number(method) === 1 || Number(method) === 2) && !transact?.trim()) {
      return NextResponse.json(
        { success: false, message: 'Transaction ID is required for Card / Online payments' },
        { status: 400 }
      )
    }
    if (!paymentDate) {
      return NextResponse.json({ success: false, message: 'Payment date is required' }, { status: 400 })
    }

    const bookingIdNum = Number(bookingId)

    const result = await prisma.$transaction(async tx => {
      /* =========================
         2) VERIFY BOOKING & BILL
      ============================*/
      const booking = await tx.booking.findUnique({
        where: { id: bookingIdNum },
        include: { bill: true, bookedRooms: true }
      })

      if (!booking) {
        throw new Error('Booking not found')
      }
      if (!booking.bill) {
        throw new Error('Bill not found for this booking')
      }

      /* =========================
         3) COMPUTE CURRENT BALANCE
         (before inserting new payment)
      ============================*/
      const paymentsBefore = await tx.payment.findMany({
        where: { bookingId: bookingIdNum },
        select: { amount: true }
      })
      const paidBefore = paymentsBefore.reduce((sum, p) => sum + Number(p.amount || 0), 0)
      const totalBill = Number(booking.bill.totalAmount || 0)
      const balanceBefore = totalBill - paidBefore

      console.log('Bill total:', totalBill)
      console.log('Paid before:', paidBefore)
      console.log('Balance before:', balanceBefore)
      console.log('Attempting payment:', amount)

      // Prevent overpayment
      if (amount > balanceBefore + 0.01) {
        throw new Error(`Payment exceeds balance due (₹${balanceBefore.toFixed(2)})`)
      }

      /* =========================
         4) CREATE THE PAYMENT
      ============================*/
      const newPayment = await tx.payment.create({
        data: {
          bookingId: bookingIdNum,
          billId: booking.bill.id,
          amount: Number(amount),
          method: Number(method),
          date: parsePaymentDate(paymentDate),
          transactionid: transact?.trim() || null,
          note: note?.trim() || null
        }
      })

      console.log('Payment created:', JSON.stringify(newPayment, null, 2))

      /* =========================
         5) RECALCULATE BILL
         (Same calculation as PUT /api/bookings/specific)
         — this keeps totals consistent if bill.totalAmount
           had drifted from the room data.
      ============================*/
      console.log('\n=== RECALCULATING BILL ===')

      const calc = calculateBill(booking.bookedRooms)

      console.log('\n=== BILL SUMMARY ===')
      console.log(`Room Total: ${calc.roomTotal}`)
      console.log(`Extra Total: ${calc.extraTotal}`)
      console.log(`Tax Total: ${calc.taxTotal}`)
      console.log(`Grand Total: ${calc.totalAmount}`)

      const updatedBill = await tx.bill.update({
        where: { id: booking.bill.id },
        data: {
          totalAmount: calc.totalAmount,
          taxAmount: calc.taxTotal,
          updatedAt: new Date()
        }
      })

      console.log('Bill updated:', JSON.stringify(updatedBill, null, 2))

      /* =========================
         6) RETURN FINAL STATE
      ============================*/
      const finalBooking = await tx.booking.findUnique({
        where: { id: bookingIdNum },
        include: {
          customer: true,
          bookedRooms: true,
          bill: true,
          payments: { orderBy: { date: 'desc' } }
        }
      })

      const paidAfter = finalBooking!.payments.reduce((sum, p) => sum + Number(p.amount || 0), 0)
      const balanceAfter = Number(finalBooking!.bill!.totalAmount || 0) - paidAfter

      console.log('\n=== FINAL STATE ===')
      console.log('Paid after:', paidAfter)
      console.log('Balance after:', balanceAfter)
      console.log('=== END PAYMENT PROCESS ===\n')

      return {
        booking: finalBooking,
        payment: newPayment,
        totalPaid: paidAfter,
        balance: balanceAfter
      }
    })

    return NextResponse.json({
      success: true,
      message: 'Payment processed successfully',
      data: result
    })
  } catch (err: any) {
    console.error('Process Payment Error:', err.message)
    console.error('Full error:', err)
    return NextResponse.json({ success: false, message: err.message }, { status: 500 })
  }
})
