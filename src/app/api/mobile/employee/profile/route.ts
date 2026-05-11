// api/mobile/employee/profile
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { employeeAuthMiddleware } from '@/libs/employeauth'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const auth = await employeeAuthMiddleware(request)
    if (auth instanceof NextResponse) return auth

    const { employeeId } = auth

    if (!employeeId) {
      return NextResponse.json({ success: false, message: 'Employee Id missing' }, { status: 400 })
    }

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        name: true,
        phone: true,
        monthlySalary: true,
        type: true
      }
    })

    if (!employee) {
      return NextResponse.json({ success: false, message: 'Employee not found' }, { status: 404 })
    }

    return NextResponse.json(
      {
        success: true,
        data: employee
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('Error fetching employee profile:', error)
    return NextResponse.json({ success: false, message: 'Failed to fetch employee details' }, { status: 500 })
  }
})
