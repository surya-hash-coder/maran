import fs from 'fs'
import path from 'path'

const LOG_DIR = path.join(process.cwd(), 'logs')

export function getAvailableLogDates() {
  if (!fs.existsSync(LOG_DIR)) return []

  return fs
    .readdirSync(LOG_DIR)
    .filter(f => f.endsWith('.log'))
    .map(f => f.replace('.log', ''))
    .sort()
    .reverse()
}

type NormalizedLog = {
  level: number
  time?: string
  method?: string
  endpoint?: string
  status?: number
  duration?: number
  message?: string
  error?: {
    message?: string
    stack?: string
  }
}

type Filters = {
  level?: number
  status?: number
  search?: string
  limit?: number
}

export function readLogsByDate(date: string, filters?: Filters) {
  const file = path.join(LOG_DIR, `${date}.log`)

  if (!fs.existsSync(file)) return []

  const content = fs.readFileSync(file, 'utf8')

  let logs: NormalizedLog[] = content
    .split('\n')
    .filter(Boolean)
    .map(line => {
      try {
        const raw = JSON.parse(line)

        // normalize level
        const level = raw.level ?? (raw.status >= 500 ? 50 : raw.status >= 400 ? 40 : 30)

        // normalize error
        let errorObj
        if (raw.error || raw.stack) {
          errorObj = {
            message: typeof raw.error === 'string' ? raw.error : raw.error?.message,
            stack: raw.stack || raw.error?.stack
          }
        }

        return {
          level,
          time: raw.time || raw.timestampUtc,
          method: raw.method,
          endpoint: raw.endpoint || raw.url,
          status: raw.status,
          duration: raw.duration || raw.durationMs,
          message: raw.message || raw.error || (raw.status >= 500 ? 'Error' : raw.status >= 400 ? 'Warning' : 'OK'),
          error: errorObj
        }
      } catch {
        return null
      }
    })
    .filter(Boolean) as any[]

  // filters
  if (typeof filters?.level === 'number') {
    logs = logs.filter(l => (l.level ?? 0) >= filters.level!)
  }

  if (typeof filters?.status === 'number') {
    logs = logs.filter(l => l.status === filters.status)
  }

  if (filters?.search) {
    const s = filters.search.toLowerCase()

    logs = logs.filter(l => l.endpoint?.toLowerCase().includes(s) || l.message?.toLowerCase().includes(s))
  }

  logs = logs.reverse()

  if (typeof filters?.limit === 'number') {
    logs = logs.slice(0, filters.limit)
  }

  logs = logs.reverse()

  if (filters?.limit) {
    logs = logs.slice(0, filters.limit)
  }

  return logs
}
