import { PrismaClient } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'
import jwt from 'jsonwebtoken'
import { existsSync } from 'fs'
import { parseISTDate } from '@/utils/formatdate'
import { DateTime } from 'luxon'
import { sendSMS } from '@/utils/sendsms'

const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'stdout', level: 'info' },
    { emit: 'stdout', level: 'warn' },
    { emit: 'stdout', level: 'error' }
  ]
})

const JWT_SECRET = process.env.JWT_SECRET as string
function verifyToken(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (!authHeader) throw new Error('Missing Authorization header')
  const token = authHeader.split(' ')[1]
  if (!token) throw new Error('Missing token')
  return jwt.verify(token, JWT_SECRET) as { id: number; role: string }
}

export async function POST(req: NextRequest) {
  try {
    const user = verifyToken(req)
    if (!user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
    }

    const formData = await req.formData()

    // Helper functions remain the same
    const getFormValue = (key: string) => formData.get(key)?.toString() || null
    const getFormArray = (keyPrefix: string) => {
      const values = []
      let index = 0
      while (formData.has(`${keyPrefix}[${index}]`)) {
        values.push(formData.get(`${keyPrefix}[${index}]`)?.toString())
        index++
      }
      return values
    }

    // Extract form data (same as before)
    const roomIds = getFormArray('roomIds').map(Number)
    const isAcs = getFormArray('isAcs').map(val => val === 'true')
    const checkIn = getFormValue('checkIn') || ''
    const checkOut = getFormValue('checkOut') || ''
    const stay = getFormValue('stay') || ''
    const existingid = getFormValue('bookingid')
    const customerId = getFormValue('customerId')
    const bookingTypeId = getFormValue('bookingTypeId')
    const adults = getFormArray('adults').map(Number)
    const children = getFormArray('children').map(Number)
    const extraBeds = getFormArray('extraBeds').map(Number)
    const extrabedprice = getFormValue('extrabedprice')
    const advance = getFormValue('advance')
    const advancePaymentMethod = getFormValue('advancePaymentMethod')
    const bank = getFormValue('bank')
    const purposeOfVisitId = getFormValue('purposeOfVisitId')
    const bookingReferenceId = getFormValue('bookingReferenceId')
    const arriveFrom = getFormValue('arriveFrom')
    const taxIncluded = getFormValue('taxIncluded') === 'true'
    const notes = getFormValue('notes')
    const transaction = getFormValue('transaction')
    const type = formData.get('type') === 'true'
    const isonline = formData.get('isonline') === 'true'

    // STEP 1: MOVE IMAGE PROCESSING OUTSIDE TRANSACTION
    const occupancyImages = await processImages(formData)

    // STEP 2: EXTRACT AND VALIDATE OCCUPANCY DETAILS
    const occupancyDetails = extractOccupancyDetails(formData)

    // STEP 3: PRE-VALIDATE INPUT DATA
    validateInputData(roomIds, adults, children, extraBeds, isAcs)

    // STEP 4: PREPARE DATE OBJECTS
    const now = new Date()
    const checkInDate = parseISTDate(
      checkIn || DateTime.now().setZone('Asia/Kolkata').toFormat("yyyyMMdd'T'HH:mm:ss.SSS")
    )
    const checkOutDate = parseISTDate(checkOut || '')
    const isFutureBooking = checkInDate > now

    // STEP 5: PRE-FETCH REQUIRED DATA OUTSIDE TRANSACTION
    const [rooms, roomTax, activePrefix, existingBooking] = await Promise.all([
      prisma.room.findMany({
        where: { id: { in: roomIds.map(Number) } },
        select: {
          id: true,
          roomNumber: true,
          occupancy: true,
          acPrice: true,
          nonAcPrice: true,
          online_acPrice: true,
          online_nonAcPrice: true
        }
      }),
      taxIncluded ? prisma.tax.findUnique({ where: { name: 'room' } }) : null,
      prisma.bookingprefix.findFirst({
        where: { status: true },
        orderBy: { id: 'desc' }
      }),
      existingid
        ? prisma.booking.findUnique({
            where: { id: Number(existingid) },
            include: { bookedRooms: true }
          })
        : null
    ])

    // STEP 6: VALIDATE PRE-FETCHED DATA
    if (rooms.length !== roomIds.length) {
      throw new Error('One or more rooms not found')
    }
    if (!activePrefix) {
      throw new Error('No active booking prefix found')
    }
    if (existingid && !existingBooking) {
      throw new Error('Existing booking not found')
    }

    const roomTaxPercentage = roomTax?.percentage || 0
    const sanitizedAdults = adults.map(a => Math.max(1, Number(a)))
    const sanitizedChildren = children.map(c => Math.max(0, Number(c)))
    const sanitizedExtraBeds = extraBeds.map(eb => Math.max(0, Number(eb)))

    // STEP 7: CHECK ROOM CAPACITY
    rooms.forEach((room, index) => {
      const totalPeople = sanitizedAdults[index] + sanitizedChildren[index]
      if (totalPeople > room.occupancy) {
        throw new Error(`Room ${room.roomNumber} exceeds maximum occupancy`)
      }
    })

    let totalAmount = 0

    // STEP 8: OPTIMIZED TRANSACTION - ONLY CORE DB OPERATIONS
    const result = await prisma.$transaction(
      async tx => {
        // Check conflicts efficiently with single query
        const conflicts = await tx.bookingRoom.findFirst({
          where: {
            roomId: { in: roomIds.map(Number) },
            booking: {
              bookingstatus: 1,
              ...(existingid && { id: { not: Number(existingid) } })
            },
            OR: [
              { checkIn: { lte: checkInDate }, checkOut: { gte: checkInDate } },
              { checkIn: { lte: checkOutDate }, checkOut: { gte: checkOutDate } },
              { checkIn: { gte: checkInDate }, checkOut: { lte: checkOutDate } }
            ]
          },
          include: { room: { select: { roomNumber: true } } }
        })

        if (conflicts) {
          throw new Error(`Room ${conflicts.room.roomNumber} already booked for selected dates`)
        }

        let booking
        let isUpdatingExisting = false

        if (existingid && existingBooking) {
          // Update existing booking
          const formattedNumber = activePrefix.number.toString().padStart(4, '0')
          const bookingRef = `${activePrefix.prefix}${formattedNumber}`

          booking = await tx.booking.update({
            where: { id: Number(existingid) },
            data: {
              bookingref: bookingRef,
              bookingstatus: 1,
              date: checkInDate,
              rooms: rooms.length,
              ...(arriveFrom && { arriveFrom }),
              ...(purposeOfVisitId && { purposeOfVisitId: Number(purposeOfVisitId) }),
              ...(bookingReferenceId && { bookingReferenceId: Number(bookingReferenceId) })
            },
            include: { customer: true }
          })

          await tx.bookingprefix.update({
            where: { id: activePrefix.id },
            data: { number: activePrefix.number + 1 }
          })

          // Delete old booking rooms
          await tx.bookingRoom.deleteMany({
            where: { bookingId: Number(existingid) }
          })

          isUpdatingExisting = true
        } else {
          // Create new booking
          const formattedNumber = activePrefix.number.toString().padStart(4, '0')
          const bookingRef = type === false ? '-' : `${activePrefix.prefix}${formattedNumber}`

          booking = await tx.booking.create({
            data: {
              userId: Number(user.id),
              bookingref: bookingRef,
              customerId: Number(customerId),
              bookedById: Number(user.id),
              bookingTypeId: Number(bookingTypeId),
              bookingstatus: type === false ? 2 : 1,
              type: type,
              arriveFrom,
              date: checkInDate,

              rooms: rooms.length,
              isonline: isonline || false,
              ...(purposeOfVisitId && { purposeOfVisitId: Number(purposeOfVisitId) }),
              ...(bookingReferenceId && { bookingReferenceId: Number(bookingReferenceId) })
            },
            include: { customer: true }
          })

          if (type === true) {
            await tx.bookingprefix.update({
              where: { id: activePrefix.id },
              data: { number: activePrefix.number + 1 }
            })
          }
        }

        // Batch create booking rooms and occupancies
        const bookingRoomData: any = []
        const occupancyData: any = []
        const roomUpdates: any = []

        const parsedExtraBedPrice = parseFloat(extrabedprice || '0')

        rooms.forEach((room, index) => {
          const bookedPrice = isAcs[index]
            ? isonline
              ? room.online_acPrice.toNumber()
              : room.acPrice.toNumber()
            : isonline
              ? room.online_nonAcPrice.toNumber()
              : room.nonAcPrice.toNumber()

          const extraBedPrice = sanitizedExtraBeds[index] > 0 ? parsedExtraBedPrice : 0
          const roomTaxAmount = taxIncluded ? (bookedPrice * roomTaxPercentage) / 100 : 0
          const extraBedTaxAmount =
            taxIncluded && sanitizedExtraBeds[index] > 0 ? (extraBedPrice * roomTaxPercentage) / 100 : 0
          const totalTaxAmount = roomTaxAmount + extraBedTaxAmount

          totalAmount += bookedPrice + extraBedPrice + totalTaxAmount
          const isIGST = roomTaxPercentage > 0 && booking.customer?.gst_no && !booking.customer.gst_no.startsWith('33')
          bookingRoomData.push({
            bookingId: booking.id,
            roomId: room.id,
            checkIn: checkInDate,
            checkOut: checkOutDate,
            stayed: parseInt(stay),
            bookedPrice,
            adults: sanitizedAdults[index],
            children: sanitizedChildren[index],
            extraBeds: sanitizedExtraBeds[index],
            extraBedPrice: parsedExtraBedPrice.toFixed(2),
            isAc: isAcs[index],
            tax: totalTaxAmount.toFixed(2),
            tax_percentage: roomTaxPercentage,
            is_igst: isIGST ?? false
          })

          if (type !== false || isUpdatingExisting) {
            roomUpdates.push({
              where: { id: room.id },
              data: {
                roomStatus: !isFutureBooking ? 1 : 3,
                updatedAt: new Date()
              }
            })
          }
        })

        // Batch create booking rooms
        const createdBookingRooms = await Promise.all(
          bookingRoomData.map((data: any) => tx.bookingRoom.create({ data }))
        )

        // Prepare occupancy data
        createdBookingRooms.forEach((bookingRoom, index) => {
          const roomOccupancy = occupancyDetails.find(occ => occ.roomIndex === index)
          const roomImage = occupancyImages.find(img => img.index === index)

          if (roomOccupancy || roomImage) {
            occupancyData.push({
              bookingRoomId: bookingRoom.id,
              name: roomOccupancy?.occupantName || 'Unknown',
              phone: roomOccupancy?.occupantPhone || null,
              address: roomOccupancy?.occupantAddress || null,
              photo: roomImage?.url || null
            })
          }
        })

        // Batch operations
        const batchOperations = []

        if (occupancyData.length > 0) {
          batchOperations.push(...occupancyData.map((data: any) => tx.occupancy.create({ data })))
        }

        if (roomUpdates.length > 0) {
          batchOperations.push(...roomUpdates.map((update: any) => tx.room.update(update)))
        }

        if (advance && advancePaymentMethod) {
          const paymentNote = type === false ? `Advance` : notes || 'Payment'
          batchOperations.push(
            tx.payment.create({
              data: {
                bookingId: booking.id,
                amount: Number(advance),
                method: parseInt(advancePaymentMethod),
                date: new Date(),
                transactionid: transaction,
                note: paymentNote,
                bankAccountId: bank ? parseInt(bank) : null,
                isadvance: true
              }
            })
          )
        }

        await Promise.all(batchOperations)

        return { booking, roomTaxPercentage, isUpdatingExisting }
      },
      {
        maxWait: 20000, // Increased timeout
        timeout: 15000 // Increased timeout
      }
    )

    // STEP 9: POST-TRANSACTION OPERATIONS (ASYNC)
    const responseMessage = result.isUpdatingExisting
      ? 'Advance booking confirmed successfully'
      : isFutureBooking
        ? 'Advanced booking successful'
        : 'Booking successful'

    // Send SMS asynchronously (don't wait for it)
    sendBookingConfirmationSMS(Number(customerId), result.booking, totalAmount, Number(advance || 0)).catch(error =>
      console.error('SMS sending failed:', error)
    )

    return NextResponse.json(
      {
        message: responseMessage,
        booking: result.booking,
        uploadedImages: occupancyImages.length,
        taxApplied: taxIncluded,
        taxPercentage: result.roomTaxPercentage,
        bookingType: type,
        isUpdate: result.isUpdatingExisting
      },
      { status: 201 }
    )
  } catch (error: any) {
    console.error('Booking error:', error)
    return NextResponse.json({ message: error?.message || 'Booking failed' }, { status: 400 })
  }
}

// HELPER FUNCTIONS MOVED OUTSIDE MAIN FUNCTION

async function processImages(formData: FormData) {
  const occupancyImages = []
  let imageIndex = 0

  const imagePromises = []

  while (formData.has(`occupancyImages[${imageIndex}]`)) {
    const imageFile = formData.get(`occupancyImages[${imageIndex}]`) as File
    if (imageFile && imageFile.size > 0) {
      imagePromises.push(
        saveImageFile(imageFile, `occupancy_${imageIndex}`).then(imageUrl => ({
          index: imageIndex,
          url: imageUrl,
          originalName: imageFile.name
        }))
      )
    }
    imageIndex++
  }

  return Promise.all(imagePromises)
}

function extractOccupancyDetails(formData: FormData) {
  const occupancyDetails = []
  const seenIndices = new Set()

  for (const key of formData.keys()) {
    const match = key.match(/^occupancyDetails\[(\d+)\]\[roomIndex\]$/)
    if (match) {
      const index = parseInt(match[1])
      if (seenIndices.has(index)) continue
      seenIndices.add(index)

      const roomIndex = parseInt(formData.get(`occupancyDetails[${index}][roomIndex]`)?.toString() || '0')
      const roomId = parseInt(formData.get(`occupancyDetails[${index}][roomId]`)?.toString() || '0')
      const occupantName = formData.get(`occupancyDetails[${index}][occupantName]`)?.toString() || null
      const occupantAddress = formData.get(`occupancyDetails[${index}][occupantAddress]`)?.toString() || null
      const occupantPhone = formData.get(`occupancyDetails[${index}][occupantPhone]`)?.toString() || null

      occupancyDetails.push({
        roomIndex,
        roomId,
        occupantName,
        occupantAddress,
        occupantPhone
      })
    }
  }

  return occupancyDetails
}

function validateInputData(
  roomIds: number[],
  adults: number[],
  children: number[],
  extraBeds: number[],
  isAcs: boolean[]
) {
  if (!Array.isArray(adults) || !Array.isArray(children) || !Array.isArray(extraBeds)) {
    throw new Error('Adults, children, and extraBeds must be arrays')
  }
  if (!Array.isArray(isAcs) || roomIds.length !== isAcs.length) {
    throw new Error('Mismatch between room count and isAc data')
  }
  if (roomIds.length !== adults.length || roomIds.length !== children.length || roomIds.length !== extraBeds.length) {
    throw new Error('Mismatch between room count and occupancy data')
  }
}

async function sendBookingConfirmationSMS(
  customerId: number,
  booking: any,
  totalAmount: number,
  advanceAmount: number
) {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { name: true, phoneNumber: true }
    })

    if (customer?.phoneNumber) {
      const data = await sendSMS(customer.phoneNumber, 'bookingConfirmation', {
        name: customer.name || 'Guest',
        details: `for ${booking.rooms} room(s)`,
        total: totalAmount,
        paid: advanceAmount,
        balance: totalAmount - advanceAmount
      })
      console.log('SMS sent successfully:', data)
    }
  } catch (error) {
    console.error('SMS sending error:', error)
  }
}

// Helper function to save uploaded images
async function saveImageFile(file: File, prefix: string): Promise<string> {
  try {
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Create uploads directory if it doesn't exist
    const uploadDir = join(process.cwd(), 'public', 'uploads', 'occupancy')
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true })
    }

    // Generate unique filename
    const timestamp = Date.now()
    const fileExtension = file.name.split('.').pop() || 'jpg'
    const filename = `${prefix}_${timestamp}.${fileExtension}`
    const filepath = join(uploadDir, filename)

    // Save the file
    await writeFile(filepath, buffer)

    // Return the public URL
    return `/uploads/occupancy/${filename}`
  } catch (error) {
    console.error('Error saving image:', error)
    throw new Error('Failed to save image file')
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const page = Number(searchParams.get('page') || 1)
    const pageSize = Number(searchParams.get('pageSize') || 10)
    const skip = (page - 1) * pageSize
    const startDateParam = searchParams.get('startDate') || ''
    const endDateParam = searchParams.get('endDate') || ''
    const customerId = searchParams.get('customerId') || ''
    const roomNumber = searchParams.get('roomNumber') || ''
    const statusFilter = searchParams.get('status') || ''

    let where: any = {
      status: true // Only active bookings
    }

    // Date range filter
    if (startDateParam || endDateParam) {
      const startDate = startDateParam ? new Date(startDateParam) : new Date(0)
      const endDate = endDateParam ? new Date(endDateParam) : new Date(8640000000000000)
      endDate.setHours(23, 59, 59, 999)

      where.bookedRooms = {
        some: {
          checkIn: {
            gte: startDate,
            lte: endDate
          }
        }
      }
    }

    // Customer filter by ID
    if (parseInt(customerId)) {
      where.customerId = parseInt(customerId)
    }

    // Room number filter
    if (roomNumber) {
      where.bookedRooms = {
        ...where.bookedRooms,
        some: {
          room: {
            roomNumber: {
              contains: roomNumber
            }
          }
        }
      }
    }

    // Status filter
    if (statusFilter) {
      const statusValues = statusFilter.split(',').map(s => parseInt(s.trim()))
      where.bookingstatus = {
        in: statusValues
      }
    } else {
      // Default status filter if none provided
      where.bookingstatus = {
        in: [0, 1] // Default to confirmed and pending
      }
    }

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        where,
        select: {
          bookingref: true,
          bookingstatus: true,
          id: true,
          date: true,
          isonline: true,
          bookedBy: {
            select: {
              name: true
            }
          },
          customer: {
            select: {
              id: true,
              name: true,
              phoneNumber: true
            }
          },
          bookedRooms: {
            select: {
              checkIn: true,
              room: {
                select: {
                  roomNumber: true,
                  type: {
                    select: {
                      name: true
                    }
                  }
                }
              }
            }
          },
          payments: {
            select: {
              amount: true
            }
          },
          bill: {
            select: {
              totalAmount: true
            }
          }
        }
      }),
      prisma.booking.count({ where })
    ])

    // Format response
    const formattedBookings = bookings.map(booking => {
      const roomNumbers = booking.bookedRooms.map(br => br.room.roomNumber)
      const roomTypes = [...new Set(booking.bookedRooms.map(br => br.room.type.name))]
      const paymentTotal = booking.payments.reduce((sum, p) => sum + Number(p.amount), 0)
      const totalAmount = booking.bill?.totalAmount ? Number(booking.bill.totalAmount) : null

      return {
        bookingref: booking.bookingref,
        id: booking.id,
        customerId: booking.customer.id,
        checkIn: booking.date,
        numberOfRooms: booking.bookedRooms.length,
        roomNumbers,
        roomTypes,
        bookedBy: booking.bookedBy?.name || null,
        bookingStatus: booking.bookingstatus,
        customerName: booking.customer.name,
        customerPhone: booking.customer.phoneNumber,
        paymentTotal,
        totalAmount,
        balanceDue: totalAmount ? totalAmount - paymentTotal : null
      }
    })

    const totalPages = Math.ceil(total / pageSize)

    return NextResponse.json({
      data: formattedBookings,
      meta: {
        currentPage: page,
        totalPages,
        pageSize,
        totalItems: total
      }
    })
  } catch (error: any) {
    console.error('Error fetching bookings:', error)
    return NextResponse.json(
      {
        message: 'Server error',
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const bookingId = searchParams.get('id')

    if (!bookingId || isNaN(Number(bookingId))) {
      return NextResponse.json({ success: false, error: 'Valid booking ID is required' }, { status: 400 })
    }

    // Check if booking exists
    const booking = await prisma.booking.findUnique({
      where: { id: Number(bookingId) },
      include: {
        customer: true,
        bookedRooms: true,
        services: true,
        payments: true,
        bill: true
      }
    })

    if (!booking) {
      return NextResponse.json({ success: false, error: 'Booking not found' }, { status: 404 })
    }

    // Use a transaction to ensure all updates succeed or fail together
    const result = await prisma.$transaction(async prisma => {
      // 1. Soft delete booking
      const updatedBooking = await prisma.booking.update({
        where: { id: Number(bookingId) },
        data: { status: false },
        include: { customer: true }
      })

      // 2. Soft delete all related booking rooms
      if (booking.bookedRooms.length > 0) {
        await prisma.bookingRoom.updateMany({
          where: { bookingId: Number(bookingId) },
          data: { status: false }
        })
      }

      // 3. Soft delete all related services
      if (booking.services.length > 0) {
        await prisma.service.updateMany({
          where: { bookingId: Number(bookingId) },
          data: { status: false }
        })
      }

      // 4. Soft delete all related payments
      if (booking.payments.length > 0) {
        await prisma.payment.updateMany({
          where: { bookingId: Number(bookingId) },
          data: { status: false }
        })
      }

      // 5. Soft delete related bill if exists
      if (booking.bill) {
        await prisma.bill.update({
          where: { id: booking.bill.id },
          data: { status: false }
        })
      }

      return updatedBooking
    })

    return NextResponse.json({
      success: true,
      message: `Booking #${booking.bookingref} and all related records have been deleted`,
      booking: {
        id: result.id,
        bookingref: result.bookingref,
        status: result.status,
        customerName: result.customer.name,
        affectedRecords: {
          bookingRooms: booking.bookedRooms.length,
          services: booking.services.length,
          payments: booking.payments.length,
          bill: booking.bill ? 1 : 0
        }
      }
    })
  } catch (error: any) {
    console.error('Error soft-deleting booking:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Server error during deletion',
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
