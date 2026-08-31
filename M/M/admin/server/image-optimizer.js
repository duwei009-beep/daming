const path = require('path')

const truthy = value => ['1', 'true', 'yes', 'on'].includes(String(value || '').trim().toLowerCase())
const falsy = value => ['0', 'false', 'no', 'off'].includes(String(value || '').trim().toLowerCase())

const loadSharp = () => {
  try {
    // eslint-disable-next-line global-require, import/no-extraneous-dependencies
    return require('sharp')
  } catch (error) {
    return null
  }
}

const folderMatches = (folder, pattern) => String(folder || '').replace(/\\/g, '/').includes(pattern)
const filenameMatches = (filename, pattern) => String(filename || '').toLowerCase().includes(pattern)

const getImageProfile = ({ folder = '', filename = '', width = 0, height = 0 } = {}) => {
  const source = `${String(folder || '')}/${String(filename || '')}`.replace(/\\/g, '/').toLowerCase()
  const ext = path.extname(filename || '').toLowerCase()
  const profile = {
    maxWidth: 1440,
    maxHeight: 2200,
    jpegQuality: 82,
    webpQuality: 82,
    pngQuality: 84,
    pngPalette: true,
    minSavingsRatio: 0.02,
    optimizedBytesPerPixel: ext === '.png' ? 0.9 : 0.55
  }

  if (
    folderMatches(source, 'assets/images/mine')
    && (
      filenameMatches(filename, 'icon')
      || filenameMatches(filename, 'badge')
      || filenameMatches(filename, 'button')
    )
  ) {
    return {
      ...profile,
      maxWidth: 320,
      maxHeight: 320,
      pngQuality: 76,
      jpegQuality: 76,
      webpQuality: 76,
      optimizedBytesPerPixel: 0.42
    }
  }

  if (
    folderMatches(source, 'assets/images/quiz')
    && (
      filenameMatches(filename, 'icon')
      || filenameMatches(filename, 'badge')
    )
  ) {
    return {
      ...profile,
      maxWidth: 420,
      maxHeight: 420,
      pngQuality: 76,
      jpegQuality: 76,
      webpQuality: 76,
      optimizedBytesPerPixel: 0.42
    }
  }

  if (folderMatches(source, 'atlas/categories') || folderMatches(source, 'atlas/filters')) {
    return {
      ...profile,
      maxWidth: 420,
      maxHeight: 320,
      pngQuality: 78,
      jpegQuality: 78,
      webpQuality: 78
    }
  }

  if (folderMatches(source, 'quiz/questions')) {
    return {
      ...profile,
      maxWidth: 720,
      maxHeight: 540,
      jpegQuality: 78,
      webpQuality: 78,
      pngQuality: 78
    }
  }

  if (folderMatches(source, 'quiz/identities/reveal')) {
    return {
      ...profile,
      maxWidth: 720,
      maxHeight: 1286,
      jpegQuality: 80,
      webpQuality: 80,
      pngQuality: 80
    }
  }

  if (
    folderMatches(source, 'quiz/identities/posters')
    || folderMatches(source, 'poster-identity')
    || folderMatches(source, 'result-reveal-complete')
  ) {
    return {
      ...profile,
      maxWidth: 750,
      maxHeight: 1340,
      jpegQuality: 80,
      webpQuality: 80,
      pngQuality: 80
    }
  }

  if (folderMatches(source, 'assets/images/legal')) {
    return {
      ...profile,
      maxWidth: 1080,
      maxHeight: 1920,
      jpegQuality: 78,
      webpQuality: 78,
      pngQuality: 78
    }
  }

  if (folderMatches(source, 'assets/images/mine') || folderMatches(source, 'mine/invite')) {
    return {
      ...profile,
      maxWidth: 1080,
      maxHeight: 1600,
      jpegQuality: 80,
      webpQuality: 80,
      pngQuality: 80
    }
  }

  if (folderMatches(source, 'assets/images/home')) {
    return {
      ...profile,
      maxWidth: 1200,
      maxHeight: 900,
      jpegQuality: 80,
      webpQuality: 80,
      pngQuality: 80
    }
  }

  if (
    folderMatches(source, 'result-retest-button')
    || folderMatches(source, 'result-share-button')
    || folderMatches(source, 'quiz-cta-button')
  ) {
    return {
      ...profile,
      maxWidth: 1200,
      maxHeight: 420,
      jpegQuality: 80,
      webpQuality: 80,
      pngQuality: 80
    }
  }

  if (width >= 1800 && height <= 700) {
    return {
      ...profile,
      maxWidth: 1200,
      maxHeight: 480,
      pngQuality: 80
    }
  }

  if (width >= 1600 && height >= 1200) {
    return {
      ...profile,
      maxWidth: 1280,
      maxHeight: 1280,
      jpegQuality: 80,
      webpQuality: 80,
      pngQuality: 80
    }
  }

  if (ext === '.jpg' || ext === '.jpeg') {
    return {
      ...profile,
      jpegQuality: 80
    }
  }

  return profile
}

const optimizeImageBuffer = async ({
  bytes,
  filename = 'image.png',
  folder = '',
  env = process.env
} = {}) => {
  const original = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes || [])
  if (!original.length) return { bytes: original, optimized: false, originalSize: 0, outputSize: 0 }
  if (falsy(env.IMAGE_OPTIMIZE_ENABLED)) {
    return { bytes: original, optimized: false, originalSize: original.length, outputSize: original.length }
  }

  const ext = path.extname(filename || '').toLowerCase()
  if (ext === '.gif' || !['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    return { bytes: original, optimized: false, originalSize: original.length, outputSize: original.length }
  }

  const sharp = loadSharp()
  if (!sharp) return { bytes: original, optimized: false, originalSize: original.length, outputSize: original.length }

  try {
    const metadata = await sharp(original, { animated: false }).metadata()
    const profile = getImageProfile({
      folder,
      filename,
      width: metadata.width,
      height: metadata.height
    })
    const width = metadata.width || 0
    const height = metadata.height || 0
    const pixels = width > 0 && height > 0 ? width * height : 0
    const bytesPerPixel = pixels > 0 ? original.length / pixels : Infinity
    if (
      width > 0
      && height > 0
      && width <= profile.maxWidth
      && height <= profile.maxHeight
      && bytesPerPixel <= profile.optimizedBytesPerPixel
    ) {
      return {
        bytes: original,
        optimized: false,
        originalSize: original.length,
        outputSize: original.length,
        width,
        height,
        skippedReason: 'already-optimized'
      }
    }

    let pipeline = sharp(original, { animated: false })
      .rotate()
      .resize({
        width: profile.maxWidth,
        height: profile.maxHeight,
        fit: 'inside',
        withoutEnlargement: true
      })

    if (ext === '.png') {
      pipeline = pipeline.png({
        compressionLevel: 9,
        effort: 10,
        palette: profile.pngPalette,
        quality: profile.pngQuality,
        progressive: true
      })
    } else if (ext === '.webp') {
      pipeline = pipeline.webp({
        quality: profile.webpQuality,
        effort: 6
      })
    } else {
      pipeline = pipeline.jpeg({
        quality: profile.jpegQuality,
        mozjpeg: true,
        progressive: true
      })
    }

    const optimized = await pipeline.toBuffer()
    const minSize = Math.floor(original.length * (1 - profile.minSavingsRatio))
    if (!optimized.length || optimized.length >= minSize) {
      return {
        bytes: original,
        optimized: false,
        originalSize: original.length,
        outputSize: original.length,
        width: width || null,
        height: height || null
      }
    }

    return {
      bytes: optimized,
      optimized: true,
      originalSize: original.length,
      outputSize: optimized.length,
      savedBytes: original.length - optimized.length,
      width: width || null,
      height: height || null,
      maxWidth: profile.maxWidth,
      maxHeight: profile.maxHeight
    }
  } catch (error) {
    if (truthy(env.IMAGE_OPTIMIZE_REQUIRED)) throw error
    return {
      bytes: original,
      optimized: false,
      originalSize: original.length,
      outputSize: original.length,
      error: error && error.message ? error.message : String(error)
    }
  }
}

module.exports = {
  getImageProfile,
  optimizeImageBuffer
}
