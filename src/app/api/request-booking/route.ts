import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import jwt from 'jsonwebtoken'
import { sendSMS } from '@/utils/sendsms'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'

const DEFAULT_PAGE_SIZE = 10
const JWT_SECRET = process.env.JWT_SECRET as string

function verifyToken(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (!authHeader) throw new Error('Missing Authorization header')
  const token = authHeader.split(' ')[1]
  if (!token) throw new Error('Missing token')
  return jwt.verify(token, JWT_SECRET) as { id: number; role: string }
}
const USER_TIMEZONE = 'Asia/Kolkata' // IST = UTC+5:30

export const GET = withLogger(async (req: NextRequest) => {
  try {
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get('page') || '1')
    const pageSize = parseInt(searchParams.get('pageSize') || DEFAULT_PAGE_SIZE.toString())
    const searchPhone = searchParams.get('searchPhone') || ''
    const searchName = searchParams.get('searchName') || ''
    const searchDate = searchParams.get('searchDate') || ''
    const searchFromDate = searchParams.get('searchFromDate') || ''
    const searchToDate = searchParams.get('searchToDate') || ''

    if (isNaN(page) || page < 1 || isNaN(pageSize) || pageSize < 1) {
      return NextResponse.json({ message: 'Invalid pagination parameters' }, { status: 400 })
    }

    const nowInUserTZ = toZonedTime(new Date(), USER_TIMEZONE)

    // Option 1: Cancel after 24 hours (next day same time)
    const cancelAfterHours = parseInt(process.env.CANCEL_ADVANCE_BOOKING_AFTER_HOURS || '12')
    const cancelTime = new Date(nowInUserTZ.getTime() - cancelAfterHours * 60 * 60 * 1000)
    const cancelTimeUTC = fromZonedTime(cancelTime, USER_TIMEZONE)

    // Option 2: Or use the original approach but only if booking is older than 24 hours
    // Comment out or remove the automatic midnight cancellation
    /*
    const todayStartIST = new Date(nowInUserTZ.getFullYear(), nowInUserTZ.getMonth(), nowInUserTZ.getDate(), 0, 0, 0, 0)
    const todayStartUTC = fromZonedTime(todayStartIST, USER_TIMEZONE)

    await prisma.booking.updateMany({
      where: {
        date: { lt: todayStartUTC },
        bookingstatus: 2,
        status: true
      },
      data: {
        bookingstatus: 3
      }
    })
    */

    // Only cancel advance bookings that are older than specified hours
    // This gives customers time to check in even if they arrive late
    await prisma.booking.updateMany({
      where: {
        bookingstatus: 2,
        status: true,
        date: { lt: cancelTimeUTC } // Only cancel if booking date is older than cancelTime
      },
      data: {
        bookingstatus: 3
        // Optional: Add a cancellation reason
        // cancellationReason: `Auto-cancelled after ${cancelAfterHours} hours`
      }
    })

    // ── WHERE ─────────────────────────────────────────────
    const where: any = {
      type: false,
      status: true
    }

    if (searchPhone) {
      where.customer = {
        phoneNumber: { contains: searchPhone, mode: 'insensitive' }
      }
    }

    if (searchName) {
      where.customer = {
        ...where.customer,
        name: { contains: searchName, mode: 'insensitive' }
      }
    }

    // Handle date filtering with priority: searchFromDate/searchToDate > searchDate
    if (searchFromDate || searchToDate) {
      // Case 1: Both from and to dates provided
      if (searchFromDate && searchToDate) {
        const [fromYear, fromMonth, fromDay] = searchFromDate.split('-').map(Number)
        const [toYear, toMonth, toDay] = searchToDate.split('-').map(Number)

        if (!fromYear || !fromMonth || !fromDay || !toYear || !toMonth || !toDay) {
          return NextResponse.json({ message: 'Invalid date format. Use YYYY-MM-DD.' }, { status: 400 })
        }

        const fromStartInUserTZ = new Date(fromYear, fromMonth - 1, fromDay, 0, 0, 0, 0)
        const toEndInUserTZ = new Date(toYear, toMonth - 1, toDay, 23, 59, 59, 999)

        const fromStartUTC = fromZonedTime(fromStartInUserTZ, USER_TIMEZONE)
        const toEndUTC = fromZonedTime(toEndInUserTZ, USER_TIMEZONE)

        where.date = {
          gte: fromStartUTC,
          lte: toEndUTC
        }
      }
      // Case 2: Only from date provided
      else if (searchFromDate && !searchToDate) {
        const [year, month, day] = searchFromDate.split('-').map(Number)

        if (!year || !month || !day) {
          return NextResponse.json({ message: 'Invalid date format. Use YYYY-MM-DD.' }, { status: 400 })
        }

        const dayStartInUserTZ = new Date(year, month - 1, day, 0, 0, 0, 0)
        const dayEndInUserTZ = new Date(year, month - 1, day, 23, 59, 59, 999)

        const startUTC = fromZonedTime(dayStartInUserTZ, USER_TIMEZONE)
        const endUTC = fromZonedTime(dayEndInUserTZ, USER_TIMEZONE)

        where.date = {
          gte: startUTC,
          lte: endUTC
        }
      }
      // Case 3: Only to date provided (search for bookings up to this date)
      else if (!searchFromDate && searchToDate) {
        const [year, month, day] = searchToDate.split('-').map(Number)

        if (!year || !month || !day) {
          return NextResponse.json({ message: 'Invalid date format. Use YYYY-MM-DD.' }, { status: 400 })
        }

        const dayEndInUserTZ = new Date(year, month - 1, day, 23, 59, 59, 999)
        const endUTC = fromZonedTime(dayEndInUserTZ, USER_TIMEZONE)

        where.date = {
          lte: endUTC
        }
      }
    }
    // Fallback to single date search (maintains backward compatibility)
    else if (searchDate) {
      const [year, month, day] = searchDate.split('-').map(Number)

      if (!year || !month || !day) {
        return NextResponse.json({ message: 'Invalid date format. Use YYYY-MM-DD.' }, { status: 400 })
      }

      const dayStartInUserTZ = new Date(year, month - 1, day, 0, 0, 0, 0)
      const dayEndInUserTZ = new Date(year, month - 1, day, 23, 59, 59, 999)

      const startUTC = fromZonedTime(dayStartInUserTZ, USER_TIMEZONE)
      const endUTC = fromZonedTime(dayEndInUserTZ, USER_TIMEZONE)

      where.date = {
        gte: startUTC,
        lte: endUTC
      }
    }

    // ── QUERY ─────────────────────────────────────────────
    const [total, bookings] = await prisma.$transaction([
      prisma.booking.count({ where }),
      prisma.booking.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: true,
          bookedBy: { select: { name: true } },
          payments: {
            where: { status: true },
            select: {
              amount: true,
              method: true,
              date: true,
              transactionid: true,
              bankAccountId: true
            }
          },
          bookedRooms: {
            select: {
              checkIn: true,
              checkOut: true,
              bookedPrice: true,
              extraBedPrice: true,
              isAc: true,
              extraBeds: true,
            }
          }
        }
      })
    ])

    // ── TAX ───────────────────────────────────────────────
    const taxData = await prisma.tax.findUnique({
      where: { name: 'room' },
      select: { percentage: true }
    })

    const taxPercent = Number(taxData?.percentage || 0)

    const totalPages = Math.ceil(total / pageSize)

    // ── FORMAT ────────────────────────────────────────────
    const formattedBookings = bookings.map(booking => {
      // ✅ Payments total
      const paidAmount = booking.payments.reduce((sum: number, p) => sum + Number(p.amount || 0), 0)

      // ✅ Room total (already includes all days)
      const totalRoomAmount = booking.bookedRooms.reduce((sum, room) => {
        return sum + parseFloat(room.bookedPrice.toString())
      }, 0)

      

      // ✅ Tax
      const taxAmount = (totalRoomAmount * (taxPercent ?? 0)) / 100

      // ✅ Final total
      const finalAmount = totalRoomAmount + taxAmount

      // console.log({
      //   expectedBase: totalRoomAmount,
      //   taxPercent,
      //   taxAmount,
      //   finalAmount
      // })
      // ✅ Pending
      const pendingAmount = Math.max(0, finalAmount - paidAmount)

      const dateInUserTZ = toZonedTime(booking.date, USER_TIMEZONE)

      return {
        id: booking.id,
        bookingref: booking.bookingref,
        date: booking.date,
        dateUTC: booking.date,
        bookingstatus: booking.bookingstatus,
        ismmt: booking.is_mmt,
        isonline: booking.isonline,
        customerName: booking.customer.name,
        customerPhone: booking.customer.phoneNumber,
        bookedBy: booking.bookedBy?.name || null,
        rooms: booking.rooms,

        status: booking.bookingstatus,
        createdAt: booking.createdAt,

        // ✅ Correct financials
        totalRoomAmount,
        taxAmount,
        totalAmount: finalAmount,
        paidAmount,
        pendingAmount,

        paymentTotal: paidAmount,
        payments: booking.payments
      }
    })

    return NextResponse.json(
      {
        data: formattedBookings,
        pagination: {
          total,
          currentPage: page,
          totalPages,
          pageSize,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1
        }
      },
      { status: 200 }
    )
  } catch (error) {
    console.error(error)
    throw error
  }
})

export const POST = withLogger(async (req: NextRequest) => {
  try {
    const user = verifyToken(req)
    if (!user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
    }

    const body = await req.json()
    const {
      phoneNumber,
      customerName,
      checkIn,
      is_mmt,
      numberOfRooms,
      selectedRooms,
      isadvance,
      numberOfDays,
      amount,
      method,
      bank,
      transaction
    } = body

    const [tax] = await Promise.all([
      prisma.tax.findUnique({
        where: {
          name: 'room'
        },
        select: {
          percentage: true
        }
      })
    ])

    // ✅ Validate required fields
    if (!customerName || !checkIn || !numberOfRooms || !selectedRooms) {
      return NextResponse.json({ message: 'Missing required fields' }, { status: 400 })
    }
    if (selectedRooms.length !== numberOfRooms) {
      return NextResponse.json(
        {
          message: `Number of selected rooms (${selectedRooms.length}) doesn't match requested rooms (${numberOfRooms})`
        },
        { status: 400 }
      )
    }

    // ✅ Validate and parse date
    const checkInDate = new Date(checkIn)
    if (isNaN(checkInDate.getTime())) {
      return NextResponse.json({ message: 'Invalid date format' }, { status: 400 })
    }

    const result = await prisma.$transaction(async tx => {
      let customer

      // ✅ Case 1: phoneNumber provided
      if (phoneNumber && phoneNumber.trim() !== '') {
        customer = await tx.customer.findUnique({
          where: { phoneNumber }
        })

        if (!customer) {
          customer = await tx.customer.create({
            data: {
              phoneNumber,
              name: customerName
            }
          })
        }
      } else {
        // ✅ Case 2: No phone number, create new customer using only name
        customer = await tx.customer.create({
          data: {
            name: customerName
          }
        })
      }

      // ✅ Booking data
      const bookingData: any = {
        userId: user.id,
        customerId: customer.id,
        bookedById: user.id,
        bookingTypeId: 1,
        type: false,
        bookingstatus: 2, // Pending / advance
        bookingref: '',
        is_mmt: is_mmt,
        date: checkInDate,
        rooms: numberOfRooms,
        isadvance
      }

      // ✅ Create booking
      const booking = await tx.booking.create({ data: bookingData })

      const roomIds = selectedRooms.map((r: any) => r.roomId)

      const dbRooms = await tx.room.findMany({
        where: {
          id: {
            in: roomIds
          }
        },
        select: {
          id: true,
          isAc: true,
          acPrice: true,
          nonAcPrice: true,
        }
      })

      const roomMap = new Map(dbRooms.map(r => [r.id, r]))

      // ✅ Create booking rooms
      const bookingRooms = await Promise.all(
        selectedRooms.map((room: any) => {

          const dbRoom = roomMap.get(room.roomId)

          if(!dbRoom) {
            throw new Error(`Room ${room.roomId} not found`)
          }

          const roomPrice = dbRoom.isAc ? Number(dbRoom.acPrice) : Number(dbRoom.nonAcPrice)

          const baseAmount = roomPrice * numberOfDays
          const taxPercent = Number(tax?.percentage ?? 0)
          const taxAmount = (baseAmount * taxPercent) / 100

          return tx.bookingRoom.create({
            data: {
              bookingId: booking.id,
              roomId: room.roomId,
              checkIn: checkInDate,
              checkOut: new Date(checkInDate.getTime() + numberOfDays * (24 * 60 * 60 * 1000)),
              isCheckIn: false,
              isAc: true,
              bookedPrice: new Prisma.Decimal(baseAmount),
              tax: new Prisma.Decimal(taxAmount),
              tax_percentage: new Prisma.Decimal(taxPercent),
              adults: 1,
              children: 0,
              status: true
            }
          })
        })
      )

      // ✅ Handle advance payment
      if (isadvance && amount && method) {
        await tx.payment.create({
          data: {
            amount: new Prisma.Decimal(amount),
            bookingId: booking.id,
            method: parseInt(method),
            note: `Advance payment for booking ${booking.id}`,
            transactionid: transaction,
            date: new Date(),
            bankAccountId: bank ? parseInt(bank) : null,
            isadvance: true
          }
        })
      }

      return { booking, customer, bookingRooms }
    })

    return NextResponse.json(
      {
        message: 'Booking created successfully',
        booking: result.booking,
        customer: result.customer,
        bookingRooms: result.bookingRooms,
        status: 'PENDING'
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Booking creation error:', error)
    throw error
  }
})

export const PATCH = withLogger(async (request: NextRequest) => {
  try {
    const body = await request.json()
    const bookingId = body.bookingId

    if (!bookingId) {
      return NextResponse.json({ success: false, error: 'Booking ID is required' }, { status: 400 })
    }

    // Check if booking exists
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId }
    })

    if (!booking) {
      return NextResponse.json({ success: false, error: 'Booking not found' }, { status: 404 })
    }

    // Update booking status to CANCELLED
    const updatedBooking = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        bookingstatus: 3
      }
    })

    return NextResponse.json({
      success: true,
      message: `Booking #${bookingId} has been cancelled successfully`,
      booking: {
        id: updatedBooking.id,
        bookingref: updatedBooking.bookingref,
        status: updatedBooking.bookingstatus
      }
    })
  } catch (error: any) {
    console.error('Error cancelling booking:', error)
    throw error
  }
})
const tag = (step: string) => `[PUT/BookingUpdate] ${step}`

function toTrimmedOrNull(v: unknown): string | null {
  if (v === undefined || v === null) return null
  if (typeof v !== 'string') return String(v)
  const t = v.trim()
  return t === '' ? null : t
}

function toBoolLoose(v: unknown): boolean {
  // Accept true/false, 'true'/'false', 1/'1'/0/'0'
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v === 1
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase()
    return s === 'true' || s === '1'
  }
  return false
}

function toNumberOrNull(v: unknown): number | null {
  if (v === undefined || v === null) return null
  if (typeof v === 'string' && v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function isValidAmount(n: number | null): n is number {
  return n !== null && Number.isFinite(n)
}

function isValidMethod(n: number | null): n is number {
  // allow 0 (cash) and positive ints
  return n !== null && Number.isInteger(n) && n >= 0
}

// ---------- Handler ----------
export const PUT = withLogger(async (req: NextRequest) => {
  console.log(tag('START'))

  try {
    // 0) Auth
    const user = verifyToken(req)
    console.log(tag('AUTH'), { userPresent: !!user, userId: user?.id })
    if (user.role !== 'ADMIN') {
      console.log(tag('AUTH_FAIL'))
      return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
    }

    // 1) Parse body
    const raw = await req.json()
    console.log(tag('BODY_RAW'), raw)

    // 2) Normalize inputs
    const bookingId = toNumberOrNull(raw?.bookingId)
    const phoneNumber = toTrimmedOrNull(raw?.phoneNumber)
    const customerName = toTrimmedOrNull(raw?.customerName)
    const checkInRaw = raw?.checkIn
    const numberOfRooms = toNumberOrNull(raw?.numberOfRooms)

    const isadvance = toBoolLoose(raw?.isadvance)
    const amountNum = toNumberOrNull(raw?.amount) // '' -> null
    const methodNum = toNumberOrNull(raw?.method) // "0" -> 0, '' -> null
    const transactionId = toTrimmedOrNull(raw?.transaction)
    const arriveFrom = toTrimmedOrNull(raw?.arriveFrom)

    console.log(tag('BODY_NORMALIZED'), {
      bookingId,
      phoneNumber,
      customerName,
      checkInRaw,
      numberOfRooms,
      isadvance,
      amountNum,
      methodNum,
      transactionId,
      arriveFrom
    })

    // 3) Validate required fields
    if (!bookingId || !phoneNumber || !customerName || !checkInRaw || !numberOfRooms) {
      console.log(tag('VALIDATION_FAIL'), {
        hasBookingId: !!bookingId,
        hasPhoneNumber: !!phoneNumber,
        hasCustomerName: !!customerName,
        hasCheckIn: !!checkInRaw,
        hasRooms: !!numberOfRooms
      })
      return NextResponse.json(
        {
          message: 'Missing required fields (bookingId, phoneNumber, customerName, checkIn, numberOfRooms)'
        },
        { status: 400 }
      )
    }

    // 4) Parse date
    const checkInDate = new Date(checkInRaw)
    if (isNaN(checkInDate.getTime())) {
      console.log(tag('DATE_PARSE_FAIL'))
      return NextResponse.json({ message: 'Invalid date format' }, { status: 400 })
    }

    // 5) Transaction
    const result = await prisma.$transaction(async tx => {
      // 5.a) Fetch existing booking
      const existingBooking = await tx.booking.findUnique({
        where: { id: Number(bookingId) },
        include: { customer: true }
      })

      if (!existingBooking) {
        console.log(tag('TX_FETCH_BOOKING_FAIL'))
        throw new Error('Booking not found')
      }

      // 5.b) Update customer if changed
      let customer = existingBooking.customer
      const customerChanged = (customer.phoneNumber ?? '') !== phoneNumber || (customer.name ?? '') !== customerName
      console.log(tag('TX_CUSTOMER_DIFF'), { customerChanged })

      if (customerChanged) {
        console.log(tag('TX_CUSTOMER_UPDATE_BEFORE'), {
          customerId: existingBooking.customerId,
          phoneNumber,
          customerName
        })
        customer = await tx.customer.update({
          where: { id: existingBooking.customerId },
          data: {
            phoneNumber: phoneNumber!, // validated above
            name: customerName!
          }
        })
        // console.log(tag('TX_CUSTOMER_UPDATE_AFTER'), { customerId: customer.id })
      }

      // 5.c) Update booking core fields
      const bookingUpdateData: any = {
        date: checkInDate,
        rooms: numberOfRooms,
        isadvance: isadvance
      }
      if (arriveFrom !== null) bookingUpdateData.arriveFrom = arriveFrom
      const updatedBooking = await tx.booking.update({
        where: { id: Number(bookingId) },
        data: bookingUpdateData
      })

      if (isadvance) {
        const canProcessPayment = isValidAmount(amountNum) && isValidMethod(methodNum)

        if (canProcessPayment) {
          // Look for existing advance payment
          console.log(tag('TX_PAYMENT_FIND_EXISTING'), { bookingId })
          const existingPayment = await tx.payment.findFirst({
            where: { bookingId: Number(bookingId), isadvance: true }
          })
          console.log(tag('TX_PAYMENT_EXISTING'), { found: !!existingPayment })

          if (existingPayment) {
            console.log(tag('TX_PAYMENT_UPDATE_BEFORE'), {
              paymentId: existingPayment.id,
              amountNum,
              methodNum,
              transactionId
            })
            await tx.payment.update({
              where: { id: existingPayment.id },
              data: {
                amount: new Prisma.Decimal(amountNum!), // safe due to guard
                method: methodNum!,
                transactionid: transactionId,
                date: new Date()
              }
            })
          } else {
            const created = await tx.payment.create({
              data: {
                amount: new Prisma.Decimal(amountNum!),
                bookingId: Number(bookingId),
                method: methodNum!,
                note: `Advance payment for booking ${updatedBooking.bookingref}`,
                transactionid: transactionId,
                date: new Date(),
                isadvance: true
              }
            })
          }
        } else {
          console.log(tag('TX_PAYMENT_SKIP'), 'Advance=true but missing/invalid amount or method')
        }
      } else {
        // If advance is unchecked, remove any existing advance payments
        console.log(tag('TX_PAYMENT_DELETE_MANY_BEFORE'), { bookingId })
        const deleteResult = await tx.payment.deleteMany({
          where: { bookingId: Number(bookingId), isadvance: true }
        })
        console.log(tag('TX_PAYMENT_DELETE_MANY_AFTER'), {
          count: deleteResult.count
        })
      }

      console.log(tag('TX_END_OK'))
      return { booking: updatedBooking, customer }
    })

    console.log(tag('END_OK'), {
      bookingId: result.booking.id,
      customerId: result.customer.id
    })

    return NextResponse.json(
      {
        message: 'Booking updated successfully',
        booking: result.booking,
        customer: result.customer,
        status: 'UPDATED'
      },
      { status: 200 }
    )
  } catch (error: any) {
    console.error(tag('ERROR'), error?.message || error)
    throw error
  }
})
