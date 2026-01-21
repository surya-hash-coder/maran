import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'
import { NextResponse } from 'next/server'

export const GET = withLogger(async () => {
  try {
    const banks = await prisma.bankaccount.findMany({
      where: { status: true },
      orderBy: { name: 'asc' }
    })
    return NextResponse.json({ success: true, data: banks }, { status: 200 })
  } catch (error) {
    console.error('Error fetching bank accounts:', error)
    throw error
  }
})
