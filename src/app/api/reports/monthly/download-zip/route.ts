import { NextRequest, NextResponse } from 'next/server'
import JSZip from 'jszip'
import { prisma } from '@/libs/prisma'
import { withLogger } from '@/libs/withlogger'

export const runtime = 'nodejs'

export const GET = withLogger(async (request: NextRequest) => {
  try {
    const searchParams = request.nextUrl.searchParams
    const month = searchParams.get('month')
    const year = searchParams.get('year')
    const taxFilter = searchParams.get('taxFilter') || 'both'

    if (!month || !year) {
      return NextResponse.json({ error: 'Month and year required' }, { status: 400 })
    }

    const startDate = new Date(`${year}-${month}-01T00:00:00.000Z`)
    const endDate = new Date(startDate)
    endDate.setMonth(endDate.getMonth() + 1)

    let taxCondition = {}
    if (taxFilter === 'tax') taxCondition = { istax: true }
    if (taxFilter === 'non-tax') taxCondition = { istax: false }

    const bills = await prisma.bill.findMany({
      where: {
        status: true,
        ...taxCondition,
        createdAt: {
          gte: startDate,
          lt: endDate
        },
        booking: {
          bookingstatus: { not: 3 },
          status: true
        }
      },
      select: {
        bookingId: true,
        invoiceId: true
      },
      orderBy: {
        createdAt: 'asc'
      }
    })

    if (bills.length === 0) {
      return NextResponse.json({ error: 'No invoices found' }, { status: 404 })
    }

    const zip = new JSZip()
    const invoicesFolder = zip.folder('invoices')

    // base url
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `${request.nextUrl.protocol}//${request.nextUrl.host}`

    for (const bill of bills) {
      try {
        const response = await fetch(`${baseUrl}/api/invoices/pdf`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            bookingId: bill.bookingId
          })
        })

        if (!response.ok) {
          console.error('Failed invoice', bill.bookingId)
          continue
        }

        const pdfBuffer = await response.arrayBuffer()

        const disposition = response.headers.get('content-disposition')

        const match = disposition?.match(/filename="(.+)"/)

        const fileName = match?.[1] || `invoice-${bill.bookingId}.pdf`

        invoicesFolder?.file(fileName, pdfBuffer)
      } catch (err) {
        console.error('Error generating invoice:', bill.bookingId, err)
      }
    }

    const zipBuffer = await zip.generateAsync({
      type: 'arraybuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 }
    })

    const fileName = `Invoices_${month}_${year}_${taxFilter}.zip`

    return new NextResponse(zipBuffer as BodyInit, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control': 'no-store'
      }
    })
  } catch (error) {
    console.error('ZIP generation error:', error)
    throw error
  }
})
