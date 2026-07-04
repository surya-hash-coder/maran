import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
export const GET = withLogger(async (request: NextRequest) => {
  try {
    const { searchParams } = new URL(request.url)
    const bookingIdParam = searchParams.get('bookingId') || ''
    const manualCheckoutParam = searchParams.get('checkout') || ''
    const bookingId = parseInt(bookingIdParam, 10)

    if (!bookingId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing bookingId query parameter'
        },
        { status: 400 }
      )
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phoneNumber: true
          }
        },
        bookedRooms: {
          where: {
            status: true
          },
          include: {
            room: true
          }
        },
        services: true,
        payments: true,
        bill: {
          include: {
            payments: true
          }
        }
      }
    })

    if (!booking) {
      return NextResponse.json(
        {
          success: false,
          error: 'Booking not found'
        },
        { status: 404 }
      )
    }

    const isTaxable = booking.bill?.istax ?? true

    // Fetch current room tax percentage from tax table
    const roomTax = await prisma.tax.findUnique({
      where: { name: 'room' }
    })

    const activeRooms = booking.bookedRooms.filter(br => !br.isCheckedOut)

    if (activeRooms.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'All rooms are already checked out for this booking'
        },
        { status: 400 }
      )
    }

    // Calculate check-in from earliest active room check-in
    const checkInDates = activeRooms.map(br => new Date(br.checkIn))
    const checkIn = new Date(Math.min(...checkInDates.map(date => date.getTime())))

    let checkOut: Date
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    if (manualCheckoutParam) {
      // Use the manually provided checkout time
      checkOut = new Date(manualCheckoutParam)
      if (isNaN(checkOut.getTime())) {
        return NextResponse.json({ success: false, error: 'Invalid checkout date format' }, { status: 400 })
      }
    } else {
      const checkOutDates = activeRooms.map(br => new Date(br.checkOut))
      const calculatedCheckOut = new Date(Math.max(...checkOutDates.map(date => date.getTime())))
      checkOut = calculatedCheckOut < today ? new Date() : calculatedCheckOut
    }

    const stayDurationMs = Math.max(checkOut.getTime() - checkIn.getTime(), 86400000) // 86400000ms = 1 day
    const stayDurationDays = Math.ceil(stayDurationMs / (1000 * 60 * 60 * 24))

    let subtotal = 0
    let totalRoomTax = 0
    const checkedOutRooms = booking.bookedRooms.filter(br => br.isCheckedOut)
    let checkedOutTotal = 0
    let checkedOutTax = 0

    // Calculate already checked-out room charges (use their stored values)
    checkedOutRooms.forEach(bookedRoom => {
      const pricePerNight = parseFloat(bookedRoom.bookedPrice.toString())
      const stayed = bookedRoom.stayed || 1 // Use actual stayed days
      const roomCharge = pricePerNight * stayed

      const extraBedPrice = Number(bookedRoom.extraBedPrice?.toString()) || 0
      const extraBedsCount = bookedRoom.extraBeds || 0
      const extraBedCharges = extraBedPrice * extraBedsCount * stayed

      // Use stored tax from bookingRoom - this is important as it's historical data
      const roomTaxAmount = bookedRoom.tax ? parseFloat(bookedRoom.tax.toString()) : 0

      checkedOutTotal += roomCharge + extraBedCharges
      checkedOutTax += roomTaxAmount
      subtotal += roomCharge + extraBedCharges // Add to subtotal for consistent calculation
    })

    // Calculate charges for active rooms
    const roomCharges = activeRooms.map(bookedRoom => {
      const pricePerNight = parseFloat(bookedRoom.bookedPrice.toString())
      const roomCharge = pricePerNight * stayDurationDays
      subtotal += roomCharge

      const extraBedPrice = Number(bookedRoom.extraBedPrice?.toString()) || 0
      const extraBedsCount = bookedRoom.extraBeds || 0
      const extraBedCharges = extraBedPrice * extraBedsCount * stayDurationDays
      subtotal += extraBedCharges

      // IMPORTANT: For active rooms, use the tax logic based on bookingRoom data
      let roomTaxAmount = 0
      const roomTotalBeforeTax = roomCharge + extraBedCharges

      // Check if tax_percentage exists in bookingRoom
      // if (bookedRoom.tax_percentage !== null && bookedRoom.tax_percentage !== undefined) {
      //   // Use the stored tax percentage from bookingRoom
      //   const storedTaxPercentage = parseFloat(bookedRoom.tax_percentage.toString())
      //   roomTaxAmount = (roomTotalBeforeTax * storedTaxPercentage) / 100
      // } else if (roomTax) {
      //   // Fall back to current tax if no stored percentage
      //   roomTaxAmount = (roomTotalBeforeTax * roomTax.percentage) / 100
      // }

      if (isTaxable && bookedRoom.tax_percentage !== null && bookedRoom.tax_percentage !== undefined) {
        const storedTaxPercentage = parseFloat(bookedRoom.tax_percentage.toString())
        roomTaxAmount = (roomTotalBeforeTax * storedTaxPercentage) / 100
      }

      totalRoomTax += roomTaxAmount

      return {
        id: bookedRoom.room.id,
        roomNumber: bookedRoom.room.roomNumber,
        pricePerNight: bookedRoom.bookedPrice,
        nights: stayDurationDays,
        roomCharge: roomCharge,
        extraBedCharges: extraBedCharges,
        tax: roomTaxAmount,
        total: roomCharge + roomTaxAmount + extraBedCharges,
        isAc: bookedRoom.isAc,
        taxPercentage: bookedRoom.tax_percentage || (roomTax ? roomTax.percentage : 0),
        extraBeds: {
          count: bookedRoom.extraBeds,
          price: extraBedCharges
        },
        checkIn: bookedRoom.checkIn,
        checkOut: manualCheckoutParam || bookedRoom.checkOut,
        isCheckedOut: false
      }
    })

    // Add checked-out room charges for display
    const checkedOutRoomCharges = checkedOutRooms.map(bookedRoom => {
      const pricePerNight = parseFloat(bookedRoom.bookedPrice.toString())
      const stayed = bookedRoom.stayed || 1
      const roomCharge = pricePerNight * stayed

      const extraBedPrice = Number(bookedRoom.extraBedPrice?.toString()) || 0
      const extraBedsCount = bookedRoom.extraBeds || 0
      const extraBedCharges = extraBedPrice * extraBedsCount * stayed

      const roomTaxAmount = bookedRoom.tax ? parseFloat(bookedRoom.tax.toString()) : 0

      return {
        id: bookedRoom.room.id,
        roomNumber: bookedRoom.room.roomNumber,
        pricePerNight: bookedRoom.bookedPrice,
        nights: stayed,
        roomCharge: roomCharge,
        extraBedCharges: extraBedCharges,
        tax: roomTaxAmount,
        total: roomCharge + roomTaxAmount + extraBedCharges,
        isAc: bookedRoom.isAc,
        taxPercentage: bookedRoom.tax_percentage || 0,
        extraBeds: {
          count: bookedRoom.extraBeds,
          price: extraBedCharges
        },
        checkIn: bookedRoom.checkIn,
        checkOut: bookedRoom.checkOut,
        isCheckedOut: true
      }
    })

    const serviceCharges = booking.services.map(service => {
      const serviceCharge = parseFloat(service.price.toString())
      subtotal += serviceCharge
      return {
        name: service.name,
        price: service.price
      }
    })

    const taxAmount = totalRoomTax + checkedOutTax
    const grandTotal = subtotal + taxAmount
    const paymentsTotal = booking.payments.reduce((sum, payment) => sum + parseFloat(payment.amount.toString()), 0)
    const totalPayments = paymentsTotal
    const balanceDue = grandTotal - totalPayments

    console.log('checkout', checkOut.toISOString())
    if (roomTax) {
      console.log('Current room tax percentage:', roomTax.percentage)
    }

    const billDetails = {
      bookingId: booking.id,
      bookingref: booking.bookingref,
      customer: booking.customer,
      checkIn: checkIn.toISOString(),
      checkOut: checkOut.toISOString(),
      ismmt: booking.is_mmt || false,
      stayDuration: stayDurationDays,
      roomCharges: [...checkedOutRoomCharges, ...roomCharges], // Combine both
      activeRoomCharges: roomCharges, // Separate for clarity
      checkedOutRoomCharges: checkedOutRoomCharges, // Separate for clarity
      serviceCharges,
      subtotal: subtotal,
      tax:
        taxAmount > 0
          ? {
              amount: taxAmount,
              percentage: roomTax ? roomTax.percentage : 0,
              note: 'Tax calculated based on stored bookingRoom tax_percentage'
            }
          : null,
      grandTotal,
      paymentsTotal,
      totalPayments,
      balanceDue,
      payments: booking.payments.map(payment => ({
        id: payment.id,
        amount: payment.amount,
        method: payment.method,
        date: payment.date,
        transactionId: payment.transactionid,
        note: payment.note || ''
      })),
      billPayments:
        booking.bill?.payments.map(payment => ({
          id: payment.id,
          amount: payment.amount,
          method: payment.method,
          date: payment.date,
          note: payment.note || ''
        })) || [],
      existingBill: booking.bill || null,
      usedManualCheckout: !!manualCheckoutParam,
      hasPartialCheckouts: checkedOutRooms.length > 0
    }

    return NextResponse.json({
      success: true,
      data: billDetails
    })
  } catch (error) {
    console.error('Error generating bill:', error)
    throw error
  }
})
