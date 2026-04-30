import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { generateEmployeeToken } from '@/libs/jwt'
import bcrypt from 'bcryptjs'
import { withLogger } from '@/libs/withlogger'

export const POST = withLogger(async (request: NextRequest) => {
  try {
    const { phone, password } = await request.json()

    // Validate input
    if (!phone || !password) {
      return NextResponse.json(
        {
          success: false,
          error: 'Phone and password are required',
          code: 'MISSING_FIELDS'
        },
        { status: 400 }
      )
    }

    // Validate phone format (10-digit Indian number)
    const phoneRegex = /^[6-9]\d{9}$/
    if (!phoneRegex.test(phone)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid phone number format',
          code: 'INVALID_PHONE'
        },
        { status: 400 }
      )
    }

    // Find employee
    const employee = await prisma.employee.findUnique({
      where: { phone },
      select: {
        id: true,
        name: true,
        phone: true,
        password: true,
        isActive: true,
        status: true,
        monthlySalary: true
      }
    })

    if (!employee) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid credentials',
          code: 'INVALID_CREDENTIALS'
        },
        { status: 401 }
      )
    }

    // Check if account is active
    if (!employee.isActive) {
      return NextResponse.json(
        {
          success: false,
          error: 'Your account is deactivated. Please contact administrator.',
          code: 'ACCOUNT_INACTIVE'
        },
        { status: 403 }
      )
    }

    // Check if account is enabled
    if (!employee.status) {
      return NextResponse.json(
        {
          success: false,
          error: 'Your account is disabled. Please contact administrator.',
          code: 'ACCOUNT_DISABLED'
        },
        { status: 403 }
      )
    }

    // Verify password using bcrypt compare
    const isPasswordValid = await bcrypt.compare(password, employee.password)

    if (!isPasswordValid) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid credentials',
          code: 'INVALID_CREDENTIALS'
        },
        { status: 401 }
      )
    }

    if (!employee.monthlySalary) {
      return NextResponse.json(
        { success: false, error: 'Invalid monthly salary', code: 'INVALID MONTHLY SALARY' },
        { status: 403 }
      )
    }

    // Generate employee token
    const token = generateEmployeeToken({
      id: employee.id,
      phone: employee.phone,
      name: employee.name,
      type: 'employee'
    })

    // Update employee with new token (prevents multiple device login)
    await prisma.employee.update({
      where: { id: employee.id },
      data: { token }
    })

    // Return success response
    return NextResponse.json({
      success: true,
      data: {
        token,
        employee: {
          id: employee.id,
          name: employee.name,
          phone: employee.phone,
          isActive: employee.isActive,
          status: employee.status,
          monthlySalary: employee.monthlySalary
        }
      },
      message: 'Login successful'
    })
  } catch (error) {
    console.error('Employee login error:', error)

    // Handle specific Prisma errors
    if (error instanceof Error) {
      if (error.message.includes('Prisma')) {
        return NextResponse.json(
          {
            success: false,
            error: 'Database error. Please try again later.',
            code: 'DATABASE_ERROR'
          },
          { status: 500 }
        )
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        code: 'INTERNAL_ERROR'
      },
      { status: 500 }
    )
  }
})
