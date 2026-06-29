import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { Prisma } from '@prisma/client'

export const POST = withLogger(async (req: NextRequest) => {
  try {
    const body = await req.json()
    const { bookingId, amount, method, transactionid, bankAccountId, paymentDate } = body

    if (!bookingId || !amount || method === undefined) {
      return NextResponse.json({ message: 'Missing fields' }, { status: 400 })
    }

    // 🔥 Get booking with rooms + payments
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: {
        bookingstatus: true,
        bookedRooms: {
          select: {
            bookedPrice: true,
            tax: true
          }
        },
        payments: {
          where: { status: true },
          select: { amount: true }
        }
      }
    })

    if (!booking) {
      return NextResponse.json({ message: 'Booking not found' }, { status: 404 })
    }

    // ✅ Calculate total
    const totalRoomAmount = booking.bookedRooms.reduce((sum, r) => sum + Number(r.bookedPrice ?? 0), 0)

    const totalTax = booking.bookedRooms.reduce((sum, r) => sum + Number(r.tax ?? 0), 0)

    const totalAmount = totalRoomAmount + totalTax

    // ✅ Paid so far
    const paidAmount = booking.payments.reduce((sum, p) => sum + Number(p.amount), 0)

    const pendingAmount = totalAmount - paidAmount
    const isAdvance = booking.bookingstatus === 2
    // ❌ Prevent overpayment
    if (Number(amount) > pendingAmount) {
      return NextResponse.json({ message: `Amount exceeds pending ₹${pendingAmount}` }, { status: 400 })
    }

    // ✅ Create payment
    const payment = await prisma.payment.create({
      data: {
        bookingId,
        amount: new Prisma.Decimal(amount),
        method: Number(method),
        transactionid: transactionid || null,
        bankAccountId: bankAccountId ? Number(bankAccountId) : null,
        isadvance: isAdvance,
        note: isAdvance ? `AdvancePayment for booking ${bookingId}` : (body.note ?? null),
        date: paymentDate ? new Date(paymentDate) : new Date()
      }
    })

    return NextResponse.json({
      message: 'Payment added successfully',
      payment
    })
  } catch (error) {
    console.error(error)
    throw error
  }
})
