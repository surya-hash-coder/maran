import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import bcrypt from 'bcryptjs'

// GET all employees with filters
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get('search') || ''
    const isActive = searchParams.get('isActive')
    const status = searchParams.get('status')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')

    // Build where clause
    const where: any = {}

    if (search) {
      where.OR = [{ name: { contains: search } }, { phone: { contains: search } }]
    }

    if (isActive !== null && isActive !== '') {
      where.isActive = isActive === 'true'
    }

    if (status !== null && status !== '') {
      where.status = status === 'true'
    }

    // Get total count
    const total = await prisma.employee.count({ where })

    // Get employees
    const employees = await prisma.employee.findMany({
      where,
      select: {
        id: true,
        name: true,
        phone: true,
        type: true,
        isActive: true,
        status: true,
        monthlySalary: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { attendances: true }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit
    })

    return NextResponse.json({
      success: true,
      data: employees,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    })
  } catch (error) {
    console.error('Error fetching employees:', error)
    return NextResponse.json({ error: 'Failed to fetch employees' }, { status: 500 })
  }
}

// POST create new employee
export async function POST(request: NextRequest) {
  try {
    const { name, phone, type, password, isActive, status, monthlySalary } = await request.json()

    // Validate input
    if (!name || !phone || !password) {
      return NextResponse.json({ error: 'Name, phone, and password are required' }, { status: 400 })
    }

    // Check if phone already exists
    const existingEmployee = await prisma.employee.findUnique({
      where: { phone }
    })

    if (existingEmployee) {
      return NextResponse.json({ error: 'Phone number already registered' }, { status: 400 })
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create employee
    const employee = await prisma.employee.create({
      data: {
        name,
        phone,
        type,
        password: hashedPassword,
        isActive: isActive !== undefined ? isActive : true,
        status: status !== undefined ? status : true,
        monthlySalary: monthlySalary !== undefined ? monthlySalary : 0
      },
      select: {
        id: true,
        name: true,
        phone: true,
        isActive: true,
        status: true,
        createdAt: true
      }
    })

    return NextResponse.json({
      success: true,
      data: employee,
      message: 'Employee created successfully'
    })
  } catch (error) {
    console.error('Error creating employee:', error)
    return NextResponse.json({ error: 'Failed to create employee' }, { status: 500 })
  }
}
