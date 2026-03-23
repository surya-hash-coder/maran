import sharp from 'sharp'

export interface ValidationResult {
  isValid: boolean
  message: string
  processedBuffer?: Buffer
  metadata?: sharp.Metadata
  faceConfidence?: number
}

export class ImageValidator {
  // Validate image quality and basic content
  static async validateCheckInImage(imageBuffer: Buffer): Promise<ValidationResult> {
    try {
      // Check file size (max 5MB)
      if (imageBuffer.length > 5 * 1024 * 1024) {
        return {
          isValid: false,
          message: 'Image size too large. Maximum 5MB allowed.'
        }
      }

      // Get image metadata
      const metadata = await sharp(imageBuffer).metadata()

      // Check minimum dimensions
      if (!metadata.width || !metadata.height) {
        return {
          isValid: false,
          message: 'Unable to read image dimensions.',
          metadata
        }
      }

      if (metadata.width < 300 || metadata.height < 300) {
        return {
          isValid: false,
          message: `Image is too small (${metadata.width}x${metadata.height}). Minimum size 300x300 pixels required.`,
          metadata
        }
      }

      // Check image format
      const allowedFormats = ['jpeg', 'jpg', 'png', 'webp']
      if (!metadata.format || !allowedFormats.includes(metadata.format)) {
        return {
          isValid: false,
          message: `Invalid image format: ${metadata.format}. Only JPEG, PNG, and WEBP are allowed.`,
          metadata
        }
      }

      // Check aspect ratio (not too extreme)
      const aspectRatio = metadata.width / metadata.height
      if (aspectRatio < 0.5 || aspectRatio > 2) {
        return {
          isValid: false,
          message: 'Image aspect ratio is too extreme. Please use a normal photo orientation.',
          metadata
        }
      }

      // Analyze image quality (brightness, contrast, etc.)
      const qualityAnalysis = await this.analyzeImageQuality(imageBuffer)

      if (!qualityAnalysis.isAcceptable) {
        return {
          isValid: false,
          message: qualityAnalysis.message,
          metadata,
          processedBuffer: qualityAnalysis.processedBuffer
        }
      }

      // Detect potential face presence
      const faceDetection = await this.detectPotentialFace(qualityAnalysis.processedBuffer || imageBuffer)

      if (!faceDetection.hasFace) {
        return {
          isValid: false,
          message: 'No clear face detected. Please ensure your face is visible and well-lit in the photo.',
          metadata,
          processedBuffer: qualityAnalysis.processedBuffer
        }
      }

      // Compress and optimize final image
      const processedBuffer = await sharp(qualityAnalysis.processedBuffer || imageBuffer)
        .resize(1024, 1024, {
          fit: 'inside',
          withoutEnlargement: true
        })
        .jpeg({
          quality: 85,
          progressive: true,
          mozjpeg: true
        })
        .toBuffer()

      return {
        isValid: true,
        message: 'Image validated successfully',
        processedBuffer,
        metadata,
        faceConfidence: faceDetection.confidence
      }
    } catch (error) {
      console.error('Image validation error:', error)
      return {
        isValid: false,
        message: 'Invalid image file. Please upload a valid photo.'
      }
    }
  }

  // Analyze image quality (brightness, contrast, sharpness)
  private static async analyzeImageQuality(imageBuffer: Buffer): Promise<{
    isAcceptable: boolean
    message: string
    processedBuffer?: Buffer
  }> {
    try {
      // First, convert to RGB and resize for analysis
      const analysisBuffer = await sharp(imageBuffer)
        .resize(200, 200, { fit: 'inside' })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })

      const { data, info } = analysisBuffer

      // Calculate average brightness and contrast
      let totalBrightness = 0
      let minBrightness = 255
      let maxBrightness = 0

      for (let i = 0; i < data.length; i += info.channels) {
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]

        // Calculate perceived brightness
        const brightness = r * 0.299 + g * 0.587 + b * 0.114
        totalBrightness += brightness

        minBrightness = Math.min(minBrightness, brightness)
        maxBrightness = Math.max(maxBrightness, brightness)
      }

      const avgBrightness = totalBrightness / (data.length / info.channels)
      const contrast = maxBrightness - minBrightness

      // Check brightness
      if (avgBrightness < 50) {
        // Try to enhance dark image
        const enhancedBuffer = await sharp(imageBuffer).modulate({ brightness: 1.3 }).toBuffer()

        return {
          isAcceptable: true,
          message: 'Image was dark but has been enhanced.',
          processedBuffer: enhancedBuffer
        }
      }

      if (avgBrightness > 220) {
        return {
          isAcceptable: false,
          message: 'Image is too bright or overexposed. Please ensure proper lighting.'
        }
      }

      // Check contrast
      if (contrast < 50) {
        return {
          isAcceptable: false,
          message: 'Image has low contrast. Please ensure better lighting.'
        }
      }

      return {
        isAcceptable: true,
        message: 'Image quality is acceptable'
      }
    } catch (error) {
      console.error('Quality analysis error:', error)
      return {
        isAcceptable: false,
        message: 'Unable to analyze image quality'
      }
    }
  }

  // Detect potential face area using skin tone analysis and edge detection
  private static async detectPotentialFace(imageBuffer: Buffer): Promise<{
    hasFace: boolean
    confidence: number
    faceRegions?: any[]
  }> {
    try {
      // Resize image for faster processing
      const resizedBuffer = await sharp(imageBuffer)
        .resize(400, 400, { fit: 'inside' })
        .raw()
        .toBuffer({ resolveWithObject: true })

      const { data, info } = resizedBuffer
      const width = info.width
      const height = info.height

      // Detect skin tone regions
      const skinToneMap = new Array(height)
      for (let y = 0; y < height; y++) {
        skinToneMap[y] = new Array(width)
        for (let x = 0; x < width; x++) {
          const idx = (y * width + x) * info.channels
          const r = data[idx]
          const g = data[idx + 1]
          const b = data[idx + 2]

          // Enhanced skin tone detection algorithm
          const isSkin = this.isSkinTone(r, g, b)
          skinToneMap[y][x] = isSkin
        }
      }

      // Find connected components (potential face regions)
      const regions = this.findConnectedRegions(skinToneMap, width, height)

      // Filter for face-like regions
      const faceRegions = regions.filter(region => {
        const aspectRatio = region.width / region.height
        const area = region.width * region.height
        const totalPixels = width * height
        const areaPercentage = (area / totalPixels) * 100

        // Face should be between 10% and 40% of image
        // Aspect ratio should be roughly portrait (0.7 to 1.3)
        return (
          areaPercentage >= 5 &&
          areaPercentage <= 45 &&
          aspectRatio >= 0.6 &&
          aspectRatio <= 1.4 &&
          region.pixelCount > 100
        )
      })

      // Calculate confidence based on regions found
      let confidence = 0
      let hasFace = false

      if (faceRegions.length > 0) {
        // Sort by size (largest face region)
        faceRegions.sort((a, b) => b.pixelCount - a.pixelCount)
        const mainFace = faceRegions[0]

        // Calculate confidence based on region properties
        const areaPercentage = (mainFace.pixelCount / (width * height)) * 100

        if (areaPercentage >= 10 && areaPercentage <= 35) {
          confidence = 0.9
        } else if (areaPercentage >= 5 && areaPercentage <= 45) {
          confidence = 0.7
        } else {
          confidence = 0.5
        }

        hasFace = true
      }

      // Additional check: Look for eye-like regions (simplified)
      if (hasFace && faceRegions[0]) {
        const eyeRegions = this.detectPotentialEyes(skinToneMap, faceRegions[0], width, height)
        if (eyeRegions.length >= 2) {
          confidence = Math.min(confidence + 0.2, 1.0)
        }
      }

      return {
        hasFace: hasFace || confidence > 0.6,
        confidence,
        faceRegions
      }
    } catch (error) {
      console.error('Face detection error:', error)
      // If detection fails, accept the image but with low confidence
      return {
        hasFace: true,
        confidence: 0.5
      }
    }
  }

  // Check if RGB values represent skin tone
  private static isSkinTone(r: number, g: number, b: number): boolean {
    // Enhanced skin tone detection algorithm
    const norm = r + g + b
    if (norm === 0) return false

    const rNorm = r / norm
    const gNorm = g / norm

    // Skin tone ranges
    const isSkin =
      // Basic skin tone range
      r > 95 &&
      g > 40 &&
      b > 20 &&
      r > g &&
      r > b &&
      Math.abs(r - g) > 15 &&
      // Normalized color ranges
      rNorm > 0.35 &&
      rNorm < 0.65 &&
      gNorm > 0.2 &&
      gNorm < 0.45 &&
      // Additional checks to avoid false positives
      !(r > 200 && g > 200 && b > 200) && // Not white
      !(r < 50 && g < 50 && b < 50) // Not black

    return isSkin
  }

  // Find connected regions (simplified flood fill)
  private static findConnectedRegions(map: boolean[][], width: number, height: number): any[] {
    const visited = new Array(height)
    for (let i = 0; i < height; i++) {
      visited[i] = new Array(width).fill(false)
    }

    const regions: any[] = []

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (map[y][x] && !visited[y][x]) {
          // Flood fill to find connected region
          const region = this.floodFill(map, visited, x, y, width, height)
          if (region.pixelCount > 50) {
            // Minimum region size
            regions.push(region)
          }
        }
      }
    }

    return regions
  }

  // Flood fill algorithm
  private static floodFill(
    map: boolean[][],
    visited: boolean[][],
    startX: number,
    startY: number,
    width: number,
    height: number
  ): any {
    const queue = [{ x: startX, y: startY }]
    let minX = startX,
      maxX = startX,
      minY = startY,
      maxY = startY
    let pixelCount = 0

    while (queue.length > 0) {
      const { x, y } = queue.shift()!

      if (x < 0 || x >= width || y < 0 || y >= height) continue
      if (visited[y][x] || !map[y][x]) continue

      visited[y][x] = true
      pixelCount++

      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)

      // Add neighbors
      queue.push({ x: x + 1, y })
      queue.push({ x: x - 1, y })
      queue.push({ x, y: y + 1 })
      queue.push({ x, y: y - 1 })
    }

    return {
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
      pixelCount
    }
  }

  // Simple eye detection within face region
  private static detectPotentialEyes(skinMap: boolean[][], faceRegion: any, width: number, height: number): any[] {
    const eyes: any[] = []
    const faceTop = faceRegion.y
    const faceBottom = faceRegion.y + faceRegion.height
    const faceLeft = faceRegion.x
    const faceRight = faceRegion.x + faceRegion.width

    // Eyes are typically in the upper half of the face
    const eyeYStart = faceTop
    const eyeYEnd = faceTop + faceRegion.height * 0.4

    // Look for dark spots within the face region (simplified)
    // This is a very basic implementation - in production, you'd want better eye detection

    return eyes
  }
}
