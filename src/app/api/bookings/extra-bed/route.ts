// app/api/bookings/extra-bed/route.ts
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'

export const PUT = withLogger(async (req: NextRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const bookingId = Number(searchParams.get('bookingId'))

    if (!bookingId || Number.isNaN(bookingId)) {
      return NextResponse.json({ success: false, message: 'Valid Booking ID is required' }, { status: 400 })
    }

    const body = await req.json()
    const { extraBedChanges } = body as {
      extraBedChanges: Array<{
        bookingRoomId: number
        newExtraBeds: number
      }>
    }

    if (!Array.isArray(extraBedChanges) || extraBedChanges.length === 0) {
      return NextResponse.json({ success: false, message: 'No extra bed changes provided' }, { status: 400 })
    }

    // Validate payload upfront
    for (const c of extraBedChanges) {
      if (!c.bookingRoomId || typeof c.bookingRoomId !== 'number') {
        return NextResponse.json({ success: false, message: 'Invalid bookingRoomId in changes' }, { status: 400 })
      }
      if (typeof c.newExtraBeds !== 'number' || c.newExtraBeds < 0 || !Number.isInteger(c.newExtraBeds)) {
        return NextResponse.json(
          { success: false, message: `Invalid extraBeds for room ${c.bookingRoomId} (must be a non-negative integer)` },
          { status: 400 }
        )
      }
    }

    console.log('=== START EXTRA BED UPDATE ===')
    console.log('Booking ID:', bookingId)
    console.log('Changes:', JSON.stringify(extraBedChanges, null, 2))

    const result = await prisma.$transaction(async tx => {
      /* =========================
         1) VERIFY BOOKING EXISTS
      ============================*/
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        select: { id: true }
      })

      if (!booking) {
        throw new Error('Booking not found')
      }

      /* =========================
         2) VERIFY ALL ROOMS BELONG TO THIS BOOKING
      ============================*/
      const roomIds = extraBedChanges.map(c => c.bookingRoomId)
      const bookingRooms = await tx.bookingRoom.findMany({
        where: {
          id: { in: roomIds },
          bookingId
        },
        select: { id: true, extraBeds: true, extraBedPrice: true }
      })

      if (bookingRooms.length !== roomIds.length) {
        const foundIds = bookingRooms.map(r => r.id)
        const missing = roomIds.filter(id => !foundIds.includes(id))
        throw new Error(`Some rooms do not belong to this booking: ${missing.join(', ')}`)
      }

      /* =========================
         3) UPDATE ONLY extraBeds
      ============================*/
      await Promise.all(
        extraBedChanges.map(async change => {
          const existing = bookingRooms.find(r => r.id === change.bookingRoomId)
          if (!existing) return

          // Skip if no real change
          if (existing.extraBeds === change.newExtraBeds) {
            console.log(`Room ${change.bookingRoomId}: no change (${existing.extraBeds})`)
            return
          }

          console.log(`Room ${change.bookingRoomId}: extraBeds ${existing.extraBeds} → ${change.newExtraBeds}`)

          // IMPORTANT: only update extraBeds. Nothing else.
          return tx.bookingRoom.update({
            where: { id: change.bookingRoomId },
            data: { extraBeds: change.newExtraBeds }
          })
        })
      )

      /* =========================
         4) RECALCULATE BILL
         (mirrors the logic in /api/bookings/specific PUT)
      ============================*/
      const updatedBooking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { bookedRooms: true }
      })

      let roomTotal = 0
      let extraTotal = 0
      let taxTotal = 0

      updatedBooking?.bookedRooms.forEach((r, index) => {
        const stay = r.stayed ?? 1
        const roomPricePerDay = Number(r.bookedPrice || 0)
        const taxPerDay = Number(r.tax || 0)
        const extraBedPrice = Number(r.extraBedPrice || 0)
        const extraBeds = Number(r.extraBeds || 0)

        console.log(`\nRoom ${index + 1} (ID: ${r.id}) calc:`)
        console.log(`  stayed=${stay}, price=${roomPricePerDay}, tax/day=${taxPerDay}`)
        console.log(`  extraBedPrice=${extraBedPrice} × extraBeds=${extraBeds} × stay=${stay}`)

        roomTotal += roomPricePerDay * stay
        extraTotal += extraBedPrice * extraBeds * stay
        taxTotal += taxPerDay * stay
      })

      const newBillAmount = roomTotal + extraTotal + taxTotal

      console.log('\n=== BILL SUMMARY ===')
      console.log(`Room: ${roomTotal}, Extra: ${extraTotal}, Tax: ${taxTotal}`)
      console.log(`Grand Total: ${newBillAmount}`)

      const updatedBill = await tx.bill.updateMany({
        where: { bookingId },
        data: {
          totalAmount: newBillAmount,
          taxAmount: taxTotal,
          updatedAt: new Date()
        }
      })

      console.log('Bill updated rows:', updatedBill.count)

      /* =========================
         5) RETURN FINAL STATE
      ============================*/
      const finalBooking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          customer: true,
          bookedRooms: true,
          bill: true,
          payments: true
        }
      })

      console.log('=== END EXTRA BED UPDATE ===\n')
      return finalBooking
    })

    return NextResponse.json({
      success: true,
      message: 'Extra beds updated successfully',
      data: result
    })
  } catch (err: any) {
    console.error('Update Extra Bed Error:', err.message)
    console.error('Full error:', err)
    return NextResponse.json({ success: false, message: err.message }, { status: 500 })
  }
})
