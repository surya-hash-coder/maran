// lib/prisma.ts
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: process.env.DATABASE_URL
      }
    },
    transactionOptions: {
      maxWait: 20000, // 20s queue wait
      timeout: 20000 // 20s execution timeout
    }
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
