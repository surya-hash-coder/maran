import fs from 'fs'
import path from 'path'

class DailyLogger {
  private logDir: string

  constructor() {
    this.logDir = path.join(process.cwd(), 'logs')
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true })
    }
  }

  private getFilePath() {
    const date = new Date().toISOString().split('T')[0]
    return path.join(this.logDir, `${date}.log`)
  }

  log(data: Record<string, any>) {
    const line =
      JSON.stringify({
        timestamp: new Date().toISOString(),
        ...data
      }) + '\n'

    fs.appendFile(this.getFilePath(), line, () => {})
  }
}

export const logger = new DailyLogger()
