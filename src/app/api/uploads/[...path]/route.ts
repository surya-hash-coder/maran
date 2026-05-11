// app/api/uploads/[...path]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs/promises'
import path from 'path'
import { existsSync } from 'fs'

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    // Await the params Promise
    const { path: pathArray } = await params

    console.log('Requested path array:', pathArray)

    if (!pathArray || pathArray.length === 0) {
      return NextResponse.json({ error: 'No file path provided' }, { status: 400 })
    }

    // Build the file path directly from the array
    const filePath = path.join(process.cwd(), 'public', 'uploads', ...pathArray)

    console.log('Resolved file path:', filePath)

    // Security: Prevent directory traversal
    const resolvedPath = path.resolve(filePath)
    const uploadsPath = path.resolve(process.cwd(), 'public', 'uploads')

    if (!resolvedPath.startsWith(uploadsPath)) {
      console.error('Path traversal attempt:', resolvedPath)
      return NextResponse.json({ error: 'Invalid path' }, { status: 403 })
    }

    // Check if file exists
    if (!existsSync(resolvedPath)) {
      console.error('File not found:', resolvedPath)
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    // Read file
    const fileBuffer = await fs.readFile(resolvedPath)

    // Determine content type
    const ext = path.extname(filePath).toLowerCase()
    const contentType: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp'
    }

    // Return file
    return new NextResponse(fileBuffer, {
      headers: {
        'Content-Type': contentType[ext] || 'application/octet-stream',
        'Cache-Control':
          process.env.NODE_ENV === 'development'
            ? 'no-cache, no-store, must-revalidate'
            : 'public, max-age=31536000, immutable'
      }
    })
  } catch (error) {
    console.error('Error serving file:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
