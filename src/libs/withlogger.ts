import { NextRequest, NextResponse } from 'next/server'
import { writeLog } from './fileLogger'

type Handler = (req: NextRequest) => Promise<NextResponse<any>>

export function withLogger(handler: Handler): Handler {
  return async (req: NextRequest) => {
    const start = Date.now()

    try {
      const response = await handler(req)

      writeLog({
        method: req.method,
        url: req.nextUrl.pathname,
        status: response.status
      })

      return response
    } catch (error: any) {
      writeLog({
        method: req.method,
        url: req.nextUrl.pathname,
        status: 500,
        durationMs: Date.now() - start,
        error: error?.message || String(error),
        stack: error?.stack
      })

      return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
    }
  }
}
