import { NextRequest, NextResponse } from 'next/server'
import { readLogsByDate, getAvailableLogDates } from '@/libs/log-reader'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)

  const date = searchParams.get('date')
  const level = searchParams.get('level')
  const status = searchParams.get('status')
  const search = searchParams.get('search')
  const limit = searchParams.get('limit')

  // return available dates
  if (searchParams.get('dates') === '1') {
    const dates = getAvailableLogDates()
    return NextResponse.json({ dates })
  }

  if (!date) {
    return NextResponse.json({ error: 'date required' }, { status: 400 })
  }

  const logs = readLogsByDate(date, {
    level: level ? Number(level) : undefined,
    status: status ? Number(status) : undefined,
    search: search ?? undefined,
    limit: limit ? Number(limit) : 500
  })

  return NextResponse.json({ logs })
}
