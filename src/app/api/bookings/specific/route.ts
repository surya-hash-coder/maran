// app/api/bookings/specific/route.ts
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'

export const GET = withLogger(async (req: NextRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const bookingId = searchParams.get('bookingId')

    if (!bookingId) {
      return NextResponse.json({ message: 'Booking ID is required' }, { status: 400 })
    }

    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(bookingId) },
      select: {
        id: true,
        bookingref: true,
        bookingstatus: true,
        createdAt: true,
        payments: {
          select: {
            id: true,
            amount: true,
            method: true,
            date: true,
            note: true,
            transactionid: true
          }
        },
        customer: {
          select: {
            id: true,
            name: true,
            phoneNumber: true
          }
        },
        bookedBy: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        bookedRooms: {
          select: {
            id: true,
            room: {
              select: {
                id: true,
                roomNumber: true
              }
            },
            checkIn: true,
            checkOut: true,
            bookedPrice: true,
            tax: true,
            adults: true,
            children: true,
            extraBeds: true,
            extraBedPrice: true,
            isAc: true
          }
        },
        bill: {
          select: {
            id: true,
            totalAmount: true,
            invoiceId: true,
            createdAt: true,
            payments: {
              select: {
                id: true,
                amount: true,
                method: true,
                date: true,
                note: true
              }
            }
          }
        }
      }
    })

    if (!booking) {
      return NextResponse.json({ message: 'Booking not found' }, { status: 404 })
    }

    const totalPaid = booking.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
    const balance = booking.bill ? Number(booking.bill.totalAmount) - totalPaid : 0

    const formattedBooking = {
      id: booking.id,
      bookingref: booking.bookingref,
      bookingstatus: booking.bookingstatus,
      createdAt: booking.createdAt,
      customer: booking.customer,
      bookedBy: booking.bookedBy,
      roomNumbers: booking.bookedRooms.map(br => br.room.roomNumber).join(', '),
      bookedRooms: booking.bookedRooms,
      bill: booking.bill
        ? {
            id: booking.bill.id,
            totalAmount: booking.bill.totalAmount,
            invoiceId: booking.bill.invoiceId,
            createdAt: booking.bill.createdAt,
            totalPaid,
            balance,
            payments: booking.bill.payments
          }
        : null,
      payments: booking.payments
    }

    return NextResponse.json({
      success: true,
      data: formattedBooking
    })
  } catch (error) {
    console.error('Error fetching specific booking:', error)
    throw error
  }
})

function calculateStayedDays(checkIn: Date, checkOut: Date) {
  const diffMs = checkOut.getTime() - checkIn.getTime()
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  return Math.max(days, 1)
}

export const PUT = withLogger(async (req: NextRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const bookingId = Number(searchParams.get('bookingId'))

    if (!bookingId) {
      return NextResponse.json({ success: false, message: 'Booking ID is required' }, { status: 400 })
    }

    const body = await req.json()
    const { customerName, customerPhone, customerEmail, bookedRooms, payments } = body

    console.log('=== START BOOKING UPDATE ===')
    console.log('Booking ID:', bookingId)
    console.log('Received bookedRooms:', JSON.stringify(bookedRooms, null, 2))

    const result = await prisma.$transaction(async tx => {
      /* =========================
         1) UPDATE CUSTOMER DETAILS
      ============================*/
      if (customerName || customerPhone || customerEmail) {
        const booking = await tx.booking.findUnique({
          where: { id: bookingId },
          select: { customerId: true }
        })

        if (booking) {
          await tx.customer.update({
            where: { id: booking.customerId },
            data: {
              ...(customerName && { name: customerName }),
              ...(customerPhone && { phoneNumber: customerPhone }),
              ...(customerEmail && { email: customerEmail })
            }
          })
        }
      }

      /* ================================
         2) UPDATE BOOKED ROOMS & STAYED
      =================================*/
      if (Array.isArray(bookedRooms)) {
        console.log('Processing bookedRooms update...')

        const currentBooking = await tx.booking.findUnique({
          where: { id: bookingId },
          include: { bookedRooms: true }
        })

        console.log('Current booking rooms from DB:', JSON.stringify(currentBooking?.bookedRooms, null, 2))

        // Get tax percentage from tax table
        const taxConfig = await tx.tax.findUnique({
          where: { name: 'room' }
        })
        const taxPercentage = taxConfig?.percentage || 0
        console.log('Tax percentage from tax table:', taxPercentage)

        await Promise.all(
          bookedRooms.map(async (room, index) => {
            if (!room.id) return

            console.log(`\n--- Processing Room ${index + 1} (ID: ${room.id}) ---`)
            console.log('Received room data:', JSON.stringify(room, null, 2))

            const currentRoom = currentBooking?.bookedRooms.find(r => r.id === room.id)
            console.log('Current room data from DB:', JSON.stringify(currentRoom, null, 2))

            // Calculate stayed days
            let stayed = room.stayed
            if (!stayed && room.checkIn && room.checkOut) {
              const checkIn = new Date(room.checkIn)
              const checkOut = new Date(room.checkOut)
              if (checkOut < checkIn) throw new Error('Checkout cannot be before Check-in')
              stayed = calculateStayedDays(checkIn, checkOut)
            } else if (!stayed && currentRoom) {
              stayed = currentRoom.stayed || 1
            } else if (!stayed) {
              stayed = 1
            }

            console.log('Final stayed days:', stayed)

            // Get the room price
            const roomPrice = room.bookedPrice || currentRoom?.bookedPrice || 0
            console.log('Room price:', roomPrice)

            // CALCULATE TAX FROM PRICE AND TAX PERCENTAGE
            const calculatedTax = Number(roomPrice) * (taxPercentage / 100)
            console.log(`Calculated tax per day: ${roomPrice} × ${taxPercentage}% = ${calculatedTax}`)

            const updateData: any = {
              ...(room.bookedPrice !== undefined && { bookedPrice: room.bookedPrice }),
              // DON'T update tax from frontend - calculate it from price and tax percentage
              tax: calculatedTax, // Calculate tax per day
              ...(room.adults !== undefined && { adults: room.adults }),
              ...(room.children !== undefined && { children: room.children }),
              ...(room.extraBeds !== undefined && { extraBeds: room.extraBeds }),
              ...(room.extraBedPrice !== undefined && { extraBedPrice: room.extraBedPrice }),
              ...(room.isAc !== undefined && { isAc: room.isAc }),
              stayed: stayed
            }

            console.log('Update data being sent to DB:', JSON.stringify(updateData, null, 2))

            const checkIn = room.checkIn ? new Date(room.checkIn) : null
            const checkOut = room.checkOut ? new Date(room.checkOut) : null

            if (checkIn && checkOut) {
              if (checkOut < checkIn) throw new Error('Checkout cannot be before Check-in')
              updateData.checkIn = checkIn
              updateData.checkOut = checkOut
              const newStayed = calculateStayedDays(checkIn, checkOut)
              updateData.stayed = newStayed
              console.log('Recalculated stayed from new dates:', newStayed)
            }

            const updatedRoom = await tx.bookingRoom.update({
              where: { id: room.id },
              data: updateData
            })

            console.log('Room after update:', JSON.stringify(updatedRoom, null, 2))
            return updatedRoom
          })
        )
      }

      /* ================================
         3) RECALCULATE BILL TOTAL
      =================================*/
      console.log('\n=== RECALCULATING BILL ===')

      const updatedBooking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { bookedRooms: true }
      })

      console.log('Updated booking rooms after all updates:', JSON.stringify(updatedBooking?.bookedRooms, null, 2))

      let roomTotal = 0,
        extraTotal = 0,
        taxTotal = 0

      updatedBooking?.bookedRooms.forEach((r, index) => {
        const stay = r.stayed ?? 1
        const roomPricePerDay = Number(r.bookedPrice || 0)
        const taxPerDay = Number(r.tax || 0) // This should now be the per-day tax
        const extraBedPrice = Number(r.extraBedPrice || 0)
        const extraBeds = r.extraBeds || 0

        console.log(`\nRoom ${index + 1} (ID: ${r.id}) calculation:`)
        console.log(`  - stayed: ${stay}`)
        console.log(`  - bookedPrice per day: ${roomPricePerDay}`)
        console.log(`  - tax per day: ${taxPerDay}`)
        console.log(`  - extraBedPrice: ${extraBedPrice}`)
        console.log(`  - extraBeds: ${extraBeds}`)
        console.log(`  - Room total: ${roomPricePerDay} * ${stay} = ${roomPricePerDay * stay}`)
        console.log(`  - Tax total: ${taxPerDay} * ${stay} = ${taxPerDay * stay}`)
        console.log(`  - Extra total: ${extraBedPrice} * ${extraBeds} * ${stay} = ${extraBedPrice * extraBeds * stay}`)

        roomTotal += roomPricePerDay * stay
        extraTotal += extraBedPrice * extraBeds * stay
        taxTotal += taxPerDay * stay
      })

      console.log('\n=== BILL SUMMARY ===')
      console.log(`Room Total: ${roomTotal}`)
      console.log(`Extra Total: ${extraTotal}`)
      console.log(`Tax Total: ${taxTotal}`)
      console.log(`Grand Total: ${roomTotal + extraTotal + taxTotal}`)

      const newBillAmount = roomTotal + extraTotal + taxTotal

      const updatedBill = await tx.bill.updateMany({
        where: { bookingId },
        data: {
          totalAmount: newBillAmount,
          taxAmount: taxTotal,
          updatedAt: new Date()
        }
      })

      console.log('Bill updated:', updatedBill)

      /* ================================
         4) UPDATE PAYMENTS
      =================================*/
      if (Array.isArray(payments)) {
        console.log('\n=== UPDATING PAYMENTS ===')
        console.log('Payments received:', JSON.stringify(payments, null, 2))

        await Promise.all(
          payments
            .filter(p => p.id)
            .map(async p => {
              const updateData = {
                ...(p.amount !== undefined && { amount: p.amount }),
                ...(p.method !== undefined && { method: p.method }),
                ...(p.date !== undefined && { date: new Date(p.date) }),
                ...(p.note !== undefined && { note: p.note }),
                ...(p.transactionid !== undefined && { transactionid: p.transactionid })
              }
              console.log(`Updating payment ${p.id}:`, updateData)
              return tx.payment.update({
                where: { id: p.id },
                data: updateData
              })
            })
        )
      }

      /* ================================
         5) RETURN FINAL UPDATED BOOKING
      =================================*/
      const finalBooking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          customer: true,
          bookedRooms: true,
          bill: true,
          payments: true
        }
      })

      console.log('\n=== FINAL BOOKING DATA ===')
      console.log('Final bookedRooms:', JSON.stringify(finalBooking?.bookedRooms, null, 2))
      console.log('Final bill:', JSON.stringify(finalBooking?.bill, null, 2))
      console.log('=== END BOOKING UPDATE ===\n')

      return finalBooking
    })

    return NextResponse.json({ success: true, message: 'Booking updated successfully', data: result })
  } catch (err: any) {
    console.error('Update Booking Error:', err.message)
    console.error('Full error:', err)
    return NextResponse.json({ success: false, message: err.message }, { status: 500 })
  }
})
