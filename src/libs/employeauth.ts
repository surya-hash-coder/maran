import { NextRequest, NextResponse } from 'next/server'
import { verifyEmployeeToken } from './jwt'
import { prisma } from './prisma'

export async function employeeAuthMiddleware(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '')

  if (!token) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }

  const payload = verifyEmployeeToken(token)

  if (!payload) {
    return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 })
  }

  // Verify token matches stored token (prevents multiple device login)
  const employee = await prisma.employee.findUnique({
    where: { id: payload.id },
    select: { token: true, isActive: true, status: true }
  })

  if (!employee || employee.token !== token) {
    return NextResponse.json({ error: 'Session expired. Please login again.' }, { status: 401 })
  }

  if (!employee.isActive || !employee.status) {
    return NextResponse.json({ error: 'Account is disabled' }, { status: 403 })
  }

  return { employeeId: payload.id }
}
