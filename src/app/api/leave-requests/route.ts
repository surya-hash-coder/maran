import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get('search') || ''
    const status = searchParams.get('status')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')

    const now = new Date()
    const todayStartUTC = new Date(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())

    // AUTO REJECT EXPIRED PENDING LEAVES
    await prisma.request_leave.updateMany({
      where: {
        requestStatus: 0,
        startDate: {
          lt: todayStartUTC
        }
      },
      data: {
        requestStatus: 2,
        userId: null
      }
    })

    const where: any = { status: true, AND: [] }

    // search filter
    if (search) {
      where.AND.push({
        OR: [
          {
            employee: {
              is: {
                name: { contains: search }
              }
            }
          },
          {
            employee: {
              is: {
                phone: { contains: search }
              }
            }
          }
        ]
      })
    }

    if (status && status !== 'all') {
      where.AND.push({
        requestStatus: Number(status)
      })
    }

    if (where.AND.length === 0) delete where.AND

    const total = await prisma.request_leave.count({ where })

    const leaves = await prisma.request_leave.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            phone: true
          }
        },
        user: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      skip: (page - 1) * limit,
      take: limit
    })

    // FILTERED STATS (same where)
    const pending = await prisma.request_leave.count({
      where: { ...where, requestStatus: 0 }
    })

    const approved = await prisma.request_leave.count({
      where: { ...where, requestStatus: 1 }
    })

    const rejected = await prisma.request_leave.count({
      where: { ...where, requestStatus: 2 }
    })

    const stats = {
      totalLeaves: pending + approved + rejected,
      pending,
      approved,
      rejected
    }

    return NextResponse.json({
      success: true,
      data: leaves,
      stats,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ success: false }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, requestStatus, userId, startDate, numberOfDays, status, leaveType } = body

    const user = await prisma.user.findUnique({
      where: { id: userId }
    })

    if (!user || user.role !== 1) {
      return NextResponse.json({ success: false, message: 'Only admin allowed' }, { status: 403 })
    }

    const data: any = {}

    if (requestStatus !== undefined) {
      if (![0, 1, 2].includes(requestStatus)) {
        return NextResponse.json({ success: false, message: 'Invalid status' }, { status: 400 })
      }

      data.requestStatus = requestStatus
      data.userId = user.id
    }

    if (status !== undefined) {
      data.status = status
    }

    if (startDate) data.startDate = new Date(startDate)
    if (numberOfDays) data.numberOfDays = numberOfDays

    // get existing leave
    const existing = await prisma.request_leave.findUnique({
      where: { id }
    })

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Leave not found' }, { status: 404 })
    }

    const newStart = startDate ? new Date(startDate) : existing.startDate
    const newDays = numberOfDays ?? existing.numberOfDays

    const newEnd = new Date(newStart)
    newEnd.setDate(newStart.getDate() + (newDays - 1))

    // check overlapping (exclude current id)
    const overlap = await prisma.request_leave.findFirst({
      where: {
        employeeId: existing.employeeId,
        id: { not: id },
        status: true,
        requestStatus: { in: [0, 1] },
        AND: [
          {
            startDate: { lte: newEnd }
          },
          {
            OR: [
              {
                startDate: { gte: newStart }
              },
              {
                AND: [
                  { startDate: { lte: newStart } },
                  {
                    startDate: {
                      gte: new Date(newStart)
                    }
                  }
                ]
              }
            ]
          }
        ]
      }
    })

    if (overlap) {
      return NextResponse.json({ success: false, message: 'Overlapping leave exists' }, { status: 400 })
    }

    if (leaveType !== undefined) {
      if (![0, 1].includes(leaveType)) {
        return NextResponse.json({ success: false, message: 'Invalid leave type' }, { status: 400 })
      }

      data.leaveType = leaveType
    }
    const updated = await prisma.request_leave.update({
      where: { id },
      data,
      include: {
        employee: true,
        user: {
          select: {
            id: true,
            name: true
          }
        }
      }
    })

    return NextResponse.json({
      success: true,
      data: updated
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ success: false }, { status: 500 })
  }
}
