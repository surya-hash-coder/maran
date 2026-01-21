import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const GET = withLogger(async (req: NextRequest) => {
  try {
    const searchParams = req.nextUrl.searchParams
    const searchTerm = searchParams.get('phone') || searchParams.get('searchTerm') || ''
    const normalizedSearchTerm = searchTerm.toLowerCase()

    if (!searchTerm) {
      return NextResponse.json(
        { message: 'Search parameter is required (use "phone" or "searchTerm")' },
        { status: 400 }
      )
    }

    // Get all vendors and filter in JavaScript
    const allVendors = await prisma.vendor.findMany({
      select: {
        id: true,
        name: true,
        phonenumber: true,
        address: true
      }
    })

    // Filter with case-insensitive matching
    const filteredVendors = allVendors
      .filter(
        vendor =>
          vendor.phonenumber.toLowerCase().includes(normalizedSearchTerm) ||
          vendor.name.toLowerCase().includes(normalizedSearchTerm)
      )
      .slice(0, 10)

    return NextResponse.json(filteredVendors, { status: 200 })
  } catch (error) {
    console.error(error)
    throw error
  }
})
