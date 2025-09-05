import { prisma } from '@/libs/prisma'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const banks = await prisma.bankaccount.findMany({
      where: { status: true },
      orderBy: { name: 'asc' }
    })
    return NextResponse.json({ success: true, data: banks }, { status: 200 })
  } catch (error) {
    console.error('Error fetching bank accounts:', error)
    return NextResponse.json({ success: false, error: 'Failed to fetch bank accounts' }, { status: 500 })
  }
}
