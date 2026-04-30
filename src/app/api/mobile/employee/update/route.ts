//api/mobile/employee/update
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { employeeAuthMiddleware } from '@/libs/employeauth'
import bcrypt from 'bcryptjs'
import { withLogger } from '@/libs/withlogger'

export const PATCH = withLogger(async (request: NextRequest) => {
  try {
    const auth = await employeeAuthMiddleware(request)
    if (auth instanceof NextResponse) return auth

    const { employeeId } = auth
    const { name, password } = await request.json()
    if (!employeeId) {
      return NextResponse.json({ success: false, message: 'Employee Id missing' }, { status: 400 })
    }

    const existingEmployee = await prisma.employee.findUnique({
      where: { id: employeeId }
    })

    if (!existingEmployee) {
      return NextResponse.json({ success: false, message: 'Employee not found with this Id' }, { status: 400 })
    }

    const updateData: any = {}

    if (name) updateData.name = name

    if (password) {
      updateData.password = await bcrypt.hash(password, 10)
    }

    const update = await prisma.employee.update({
      where: { id: employeeId },
      data: updateData,
      select: {
        id: true,
        name: true,
        phone: true,
        monthlySalary: true
      }
    })

    return NextResponse.json({ success: true, message: 'Profile updates successfully', data: update }, { status: 201 })
  } catch (error) {
    console.error('Error updating the employee:', error)
    return NextResponse.json({ success: false, error: 'Failed to update employee' }, { status: 500 })
  }
})
