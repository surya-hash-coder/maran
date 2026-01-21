import fs from 'fs'
import path from 'path'

const LOG_DIR = path.join(process.cwd(), 'logs')

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true })
  }
}

function getLogFilePath() {
  const today = new Date().toISOString().split('T')[0]
  return path.join(LOG_DIR, `${today}.log`)
}

export function writeLog(data: Record<string, any>) {
  try {
    ensureLogDir()

    const now = new Date()

    const logEntry =
      JSON.stringify({
        timestampUtc: now.toISOString(),
        timestampLocal: now.toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour12: true
        }),
        ...data
      }) + '\n'

    fs.appendFileSync(getLogFilePath(), logEntry, 'utf8')
  } catch (err) {
    console.error('Failed to write log:', err)
  }
}
