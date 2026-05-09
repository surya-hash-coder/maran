import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import bcrypt from 'bcryptjs'

// GET single employee
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    // Await params if it's a promise
    const { id: idParam } = await params
    const id = parseInt(idParam)

    const employee = await prisma.employee.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        phone: true,
        type: true,
        isActive: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        attendances: {
          take: 10,
          orderBy: { date: 'desc' }
        }
      }
    })

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      data: employee
    })
  } catch (error) {
    console.error('Error fetching employee:', error)
    return NextResponse.json({ error: 'Failed to fetch employee' }, { status: 500 })
  }
}

// PUT update employee
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    // Await params if it's a promise
    const { id: idParam } = await params
    const id = parseInt(idParam)

    const { name, phone, type, password, isActive, status, monthlySalary } = await request.json()

    // Check if employee exists
    const existingEmployee = await prisma.employee.findUnique({
      where: { id }
    })

    if (!existingEmployee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 })
    }

    // Check if phone is being changed and already exists
    if (phone !== existingEmployee.phone) {
      const phoneExists = await prisma.employee.findUnique({
        where: { phone }
      })
      if (phoneExists) {
        return NextResponse.json({ error: 'Phone number already registered' }, { status: 400 })
      }
    }

    // Prepare update data
    const updateData: any = {
      name,
      phone,
      type,
      isActive,
      status,
      monthlySalary
    }

    // Update password if provided
    if (password) {
      updateData.password = await bcrypt.hash(password, 10)
    }

    // Update employee
    const employee = await prisma.employee.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        phone: true,
        type: true,
        isActive: true,
        status: true,
        updatedAt: true
      }
    })

    return NextResponse.json({
      success: true,
      data: employee,
      message: 'Employee updated successfully'
    })
  } catch (error) {
    console.error('Error updating employee:', error)
    return NextResponse.json({ error: 'Failed to update employee' }, { status: 500 })
  }
}

// DELETE employee (soft delete)
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    // Await params if it's a promise
    const { id: idParam } = await params
    const id = parseInt(idParam)

    // Check if employee exists
    const employee = await prisma.employee.findUnique({
      where: { id }
    })

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 })
    }

    // Soft delete - set status to false
    await prisma.employee.update({
      where: { id },
      data: { status: false, isActive: false }
    })

    return NextResponse.json({
      success: true,
      message: 'Employee deleted successfully'
    })
  } catch (error) {
    console.error('Error deleting employee:', error)
    return NextResponse.json({ error: 'Failed to delete employee' }, { status: 500 })
  }
}

// PATCH toggle employee status
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
  try {
    // Await params if it's a promise
    const { id: idParam } = await params
    const id = parseInt(idParam)

    const { isActive, status, type } = await request.json()

    const employee = await prisma.employee.update({
      where: { id },
      data: {
        ...(isActive !== undefined && { isActive }),
        ...(status !== undefined && { status }),
        ...(type !== undefined && { type })
      },
      select: {
        id: true,
        name: true,
        type: true,
        isActive: true,
        status: true
      }
    })

    return NextResponse.json({
      success: true,
      data: employee,
      message: 'Employee status updated successfully'
    })
  } catch (error) {
    console.error('Error toggling employee status:', error)
    return NextResponse.json({ error: 'Failed to update employee status' }, { status: 500 })
  }
}
