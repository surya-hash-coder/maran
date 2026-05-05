import { NextRequest, NextResponse } from 'next/server'
import { readLogsByDate } from '@/libs/log-reader'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)

  const date = searchParams.get('date')

  if (!date) {
    return NextResponse.json({ error: 'date required' }, { status: 400 })
  }

  const logs = readLogsByDate(date)

  const stats = {
    total: logs.length,
    info: logs.filter(l => l.level < 40).length,
    warning: logs.filter(l => l.level >= 40 && l.level < 50).length,
    error: logs.filter(l => l.level >= 50).length
  }

  return NextResponse.json(stats)
}
