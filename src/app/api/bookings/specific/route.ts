// app/api/bookings/specific/route.ts
import { NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'stdout', level: 'info' },
    { emit: 'stdout', level: 'warn' },
    { emit: 'stdout', level: 'error' }
  ]
})
function calculateStayedDays(checkIn: Date, checkOut: Date): number {
  const diffTime = Math.abs(checkOut.getTime() - checkIn.getTime())
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays
}
export async function GET(req: Request) {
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
    return NextResponse.json(
      {
        success: false,
        message: 'Server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  } finally {
    await prisma.$disconnect()
  }
}

export async function PUT(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const bookingId = searchParams.get('bookingId')

    if (!bookingId) {
      return NextResponse.json({ message: 'Booking ID is required' }, { status: 400 })
    }

    const body = await req.json()
    const { customerName, customerPhone, customerEmail, bookedRooms, billTotalAmount, payments } = body

    console.log('booked room', bookedRooms)
    // Increase transaction timeout to 10 seconds
    const result = await prisma.$transaction(
      async tx => {
        // Update customer information if provided
        if (customerName || customerPhone || customerEmail) {
          const booking = await tx.booking.findUnique({
            where: { id: parseInt(bookingId) },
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

        // Update booked rooms if provided (batch operations)
        if (bookedRooms && Array.isArray(bookedRooms)) {
          await Promise.all(
            bookedRooms
              .filter(room => room.id)
              .map(room => {
                // Prepare the data object
                const updateData: any = {
                  ...(room.bookedPrice !== undefined && { bookedPrice: room.bookedPrice }),
                  ...(room.tax !== undefined && { tax: room.tax }),
                  ...(room.adults !== undefined && { adults: room.adults }),
                  ...(room.children !== undefined && { children: room.children }),
                  ...(room.extraBeds !== undefined && { extraBeds: room.extraBeds }),
                  ...(room.extraBedPrice !== undefined && { extraBedPrice: room.extraBedPrice }),
                  ...(room.isAc !== undefined && { isAc: room.isAc })
                }

                // Add check-in date if provided
                if (room.checkIn) {
                  updateData.checkIn = new Date(room.checkIn)
                }

                // Add check-out date if provided
                if (room.checkOut) {
                  updateData.checkOut = new Date(room.checkOut)
                }
                if (room.checkIn && room.checkOut) {
                  if (new Date(room.checkOut) < new Date(room.checkIn)) {
                    return NextResponse.json(
                      { success: false, error: 'Checkout cannot be before Check-in' },
                      { status: 400 }
                    )
                  }
                }

                // Calculate stayed days if both dates are provided or being updated
                if (room.checkIn && room.checkOut) {
                  // Both dates provided in the update
                  updateData.stayed = calculateStayedDays(new Date(room.checkIn), new Date(room.checkOut))
                } else if (room.checkIn || room.checkOut) {
                  return tx.bookingRoom
                    .findUnique({
                      where: { id: room.id },
                      select: { checkIn: true, checkOut: true }
                    })
                    .then(existingRoom => {
                      if (existingRoom) {
                        const checkInDate = room.checkIn ? new Date(room.checkIn) : existingRoom.checkIn
                        const checkOutDate = room.checkOut ? new Date(room.checkOut) : existingRoom.checkOut

                        // Calculate stayed days with the combination of old and new dates
                        updateData.stayed = calculateStayedDays(checkInDate, checkOutDate)
                      }

                      return tx.bookingRoom.update({
                        where: { id: room.id },
                        data: updateData
                      })
                    })
                }

                // If neither date is being updated, just update other fields
                return tx.bookingRoom.update({
                  where: { id: room.id },
                  data: updateData
                })
              })
          )
        }
        // Recalculate bill total if rooms or payments changed
        let calculatedBillTotal = billTotalAmount

        if (bookedRooms && Array.isArray(bookedRooms) && billTotalAmount === undefined) {
          // Calculate total from rooms if billTotalAmount not provided
          calculatedBillTotal = bookedRooms.reduce((total, room) => {
            const roomPrice = parseFloat(room.bookedPrice || 0)
            const tax = parseFloat(room.tax || 0)
            const extraBedPrice = parseFloat(room.extraBedPrice || 0)
            return total + roomPrice + tax + extraBedPrice
          }, 0)
        }

        // Update bill total amount if calculated or provided
        if (calculatedBillTotal !== undefined) {
          await tx.bill.updateMany({
            where: { bookingId: parseInt(bookingId) },
            data: {
              totalAmount: calculatedBillTotal,
              updatedAt: new Date()
            }
          })
        }

        // Update payments if provided (batch operations)
        if (payments && Array.isArray(payments)) {
          await Promise.all(
            payments
              .filter(payment => payment.id)
              .map(payment =>
                tx.payment.update({
                  where: { id: payment.id },
                  data: {
                    ...(payment.amount !== undefined && { amount: payment.amount }),
                    ...(payment.method !== undefined && { method: payment.method }),
                    ...(payment.note !== undefined && { note: payment.note }),
                    ...(payment.transactionid !== undefined && { transactionid: payment.transactionid })
                  }
                })
              )
          )
        }

        // Return updated booking with all related data
        return await tx.booking.findUnique({
          where: { id: parseInt(bookingId) },
          select: {
            id: true,
            bookingref: true,
            customer: {
              select: {
                id: true,
                name: true,
                phoneNumber: true
              }
            },
            bookedRooms: {
              select: {
                id: true,
                room: { select: { id: true, roomNumber: true } },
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
                invoiceId: true
              }
            },
            payments: {
              select: {
                id: true,
                amount: true,
                method: true,
                date: true,
                note: true,
                transactionid: true
              }
            }
          }
        })
      },
      {
        maxWait: 10000, // Maximum time to wait for a transaction slot (10s)
        timeout: 10000 // Maximum time for the transaction to complete (10s)
      }
    )

    return NextResponse.json({
      success: true,
      message: 'Booking updated successfully',
      data: result
    })
  } catch (error) {
    // Fixed error handling
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    console.error('Error updating booking:', errorMessage)

    return NextResponse.json(
      {
        success: false,
        message: 'Server error',
        error: errorMessage
      },
      { status: 500 }
    )
  } finally {
    await prisma.$disconnect()
  }
}
