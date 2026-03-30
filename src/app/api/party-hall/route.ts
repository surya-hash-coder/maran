import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextRequest, NextResponse } from 'next/server'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET as string

function verifyToken(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (!authHeader) throw new Error('Missing Authorization Header')
  const token = authHeader.split(' ')[1]
  if (!token) throw new Error('Missing token')
  return jwt.verify(token, JWT_SECRET) as { id: number; role: string }
}

function isValidMobile(mobile: string) {
  return /^[6-9]\d{9}$/.test(mobile)
}
function parseBoolean(value: FormDataEntryValue | null): boolean {
  return value === 'true' || value === '1'
}
function ParseDateTime(date: string | null, time: string | null): Date | undefined {
  if (!date) return undefined
  const dt = time ? new Date(`${date}T${time}`) : new Date(date)
  return isNaN(dt.getTime()) ? undefined : dt
}

export const POST = withLogger(async (req: NextRequest) => {
  try {
    const user = verifyToken(req)
    if (!user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
    }

    const formData = await req.formData()

    const name = formData.get('name') as string | null
    const mobile = formData.get('mobile') as string | null
    const hallIds = formData.getAll('hallIds[]').map(id => Number(id))
    const startStr = formData.get('startDateTime') as string
    const endStr = formData.get('endDateTime') as string

    const booked_date = formData.get('booked_date') as string | null
    const f_time = formData.get('function_time') as string | null
    const f_name = formData.get('function_name') as string | null
    const fun_date = formData.get('function_date') as string | null

    const isadvance = parseBoolean(formData.get('isadvance'))
    const booked_price = Number(formData.get('f_amount') ?? '0')
    const a_amount = Number(formData.get('advance_amount') ?? 0)
    const p_method = Number(formData.get('payment_method') ?? 0)
    const transaction_id = formData.get('transaction_id') as string
    const bankaccount_id = Number(formData.get('bankaccount_id'))

    if (!name || name.trim().length < 3) {
      return NextResponse.json({ message: 'Name is required' }, { status: 400 })
    }
    if (!mobile || !isValidMobile(mobile)) {
      return NextResponse.json({ message: 'Phone must be 10 digits' }, { status: 400 })
    }
    if (!f_name || f_name.trim().length === 0) {
      return NextResponse.json({ message: 'Function name is required' }, { status: 400 })
    }
    if (booked_price === null || booked_price <= 0) {
      return NextResponse.json({ message: 'Amount must be valid' }, { status: 400 })
    }
    if (isadvance) {
      if (![0, 1, 2].includes(p_method)) {
        return NextResponse.json({ message: 'Select correct payment method' }, { status: 400 })
      }

      // card or online
      if ([1, 2].includes(p_method)) {
        if (!transaction_id) {
          return NextResponse.json({ message: 'Transaction required' }, { status: 400 })
        }
        if (!bankaccount_id) {
          return NextResponse.json({ message: 'Bank required' }, { status: 400 })
        }
      }
    }

    // Date & Time
    const fnDateTime = ParseDateTime(fun_date, f_time)
    if (!fnDateTime || isNaN(fnDateTime.getTime())) {
      return NextResponse.json({ message: 'Invalid function date or time' }, { status: 400 })
    }
    if (isadvance && a_amount) {
      if (a_amount === null || a_amount > booked_price) {
        return NextResponse.json({ message: 'Advance amount should be less than function amount' }, { status: 400 })
      }
    }

    const start = new Date(startStr)
    const end = new Date(endStr)

    const [tax] = await Promise.all([
      prisma.tax.findUnique({
        where: {
          name: 'hall'
        },
        select: {
          percentage: true
        }
      })
    ])

    const conflicts = await prisma.party_hall_booking.findMany({
      where: {
        hallId: { in: hallIds },
        status: true,
        booking_status: { in: [0, 2] },
        AND: [{ startDateTime: { lt: end } }, { endDateTime: { gt: start } }]
      }
    })

    if (conflicts.length > 0) {
      return NextResponse.json(
        {
          message: 'One or more halls already booked in this time range'
        },
        { status: 409 }
      )
    }

    // DB Insert
    const record = await prisma.$transaction(async tx => {
      const taxPercent: number = tax?.percentage ?? 0

      const bookings = []

      for (const hallId of hallIds) {
        const partyHall = await tx.party_hall_booking.create({
          data: {
            hallId,
            name: name.trim(),
            mobile,
            function_name: f_name.trim(),
            date: fnDateTime,
            startDateTime: start,
            endDateTime: end,
            booked_price,
            isadvance,
            tax: taxPercent,
            tax_percentage: taxPercent,
            booking_status: 2,
            is_igst: false
          }
        })

        // Payment per hall (optional: you can also do once globally)
        if (isadvance && a_amount > 0) {
          await tx.payment_party_hall.create({
            data: {
              partyHallId: partyHall.id,
              amount: a_amount,
              method: p_method,
              isadvance: true,
              transactionid: transaction_id,
              bankAccountId: bankaccount_id
            }
          })
        }

        bookings.push(partyHall)
      }

      return bookings
    })

    return NextResponse.json({ message: 'Party hall booking added', data: record }, { status: 200 })
  } catch (error) {
    console.error('Create Error:', error)
    throw error
  }
})

export const GET = withLogger(async (req: NextRequest) => {
  try {
    const user = verifyToken(req)
    if (!user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
    }

    const bookings = await prisma.party_hall_booking.findMany({
      where: { status: true },
      select: {
        id: true,
        name: true,
        mobile: true,
        date: true,
        createdAt: true,
        booking_status: true,

        hall: {
          select: {
            hallNumber: true
          }
        }
      }
    })

    const formatted = bookings.map(b => ({
      id: b.id,
      name: b.name,
      mobile: b.mobile,
      date: b.date,
      createdAt: b.createdAt,
      bookingStatus: b.booking_status,
      hallNumbers: [b.hall?.hallNumber] // make it array for frontend consistency
    }))

    return NextResponse.json({ data: formatted })
  } catch (error) {
    console.log('Fetch error', error)
    return NextResponse.json({ message: 'Server error' }, { status: 500 })
  }
})
