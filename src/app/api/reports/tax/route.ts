import { prisma } from '@/libs/prisma'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)

    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')

    const where: any = { status: true }

    if (startDate && endDate) {
      where.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate + 'T23:59:59.999Z')
      }
    }

    const bills = await prisma.bill.findMany({
      where,
      select: {
        id: true,
        bookingId: true,
        totalAmount: true,
        taxAmount: true,
        is_igst: true
      }
    })

    let totalIGST = 0
    let totalCGST = 0
    let totalSGST = 0
    let totalTax = 0

    bills.forEach(b => {
      const tax = Number(b.taxAmount) || 0

      if (b.is_igst) {
        totalIGST += tax
      } else {
        totalCGST += tax / 2
        totalSGST += tax / 2
      }

      totalTax += tax
    })

    return NextResponse.json({
      bills,
      summary: {
        totalBills: bills.length,
        totalIGST,
        totalCGST,
        totalSGST,
        totalTax
      }
    })
  } catch (err) {
    console.error('Tax Report API Error:', err)
    return NextResponse.json({ error: 'Failed to load tax report' }, { status: 500 })
  }
}
