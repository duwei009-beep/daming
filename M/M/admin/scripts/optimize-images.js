#!/usr/bin/env node

const fs = require('fs/promises')
const path = require('path')
const { loadServerEnv } = require('../server/env')
const { optimizeImageBuffer } = require('../server/image-optimizer')

const args = new Set(process.argv.slice(2))
const APPLY = args.has('--apply')
const INCLUDE_PROJECT_ASSETS = !args.has('--skip-project-assets')
const INCLUDE_UPLOADS = !args.has('--skip-uploads')
const INCLUDE_ADMIN_STATIC = !args.has('--skip-admin-static')
const MIN_BYTES = Number(process.env.IMAGE_OPTIMIZE_MIN_BYTES || 64 * 1024)
const CONCURRENCY = Math.max(1, Math.min(8, Number(process.env.IMAGE_OPTIMIZE_CONCURRENCY || 3) || 3))

const adminRoot = path.resolve(__dirname, '..')
const projectRoot = path.resolve(adminRoot, '..')
loadServerEnv({ cwd: adminRoot })

const uploadRoot = process.env.UPLOAD_ROOT
  ? path.resolve(process.env.UPLOAD_ROOT)
  : path.resolve(projectRoot, '..', 'admin_uploads')

const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp'])

const walkFiles = async (dir) => {
  const results = []
  const entries = await fs.readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...await walkFiles(file))
    } else if (entry.isFile() && imageExtensions.has(path.extname(entry.name).toLowerCase())) {
      results.push(file)
    }
  }
  return results
}

const safeWalkFiles = async (dir) => {
  try {
    return await walkFiles(dir)
  } catch (error) {
    if (error && error.code === 'ENOENT') return []
    throw error
  }
}

const collectSources = async () => {
  const sources = []

  if (INCLUDE_PROJECT_ASSETS) {
    sources.push(
      { name: 'assets', root: path.join(projectRoot, 'assets'), folderPrefix: 'assets' },
      { name: 'subpkg-assets', root: path.join(projectRoot, 'subpkg', 'assets'), folderPrefix: 'subpkg/assets' }
    )

    const subpkgRoot = path.join(projectRoot, 'subpkg')
    let subpackages = []
    try {
      subpackages = await fs.readdir(subpkgRoot, { withFileTypes: true })
    } catch (error) {
      if (!error || error.code !== 'ENOENT') throw error
    }
    subpackages
      .filter(entry => entry.isDirectory() && entry.name !== 'assets')
      .forEach((entry) => {
        sources.push({
          name: `subpkg-${entry.name}-assets`,
          root: path.join(subpkgRoot, entry.name, 'assets'),
          folderPrefix: `subpkg/${entry.name}/assets`
        })
      })
  }

  if (INCLUDE_ADMIN_STATIC) {
    sources.push({
      name: 'admin-static',
      root: path.join(adminRoot, 'static'),
      folderPrefix: 'static'
    })
  }

  if (INCLUDE_UPLOADS) {
    sources.push({
      name: 'uploads',
      root: uploadRoot,
      folderPrefix: 'uploads'
    })
  }

  return sources
}

const formatMB = bytes => Number((bytes / 1024 / 1024).toFixed(2))

const optimizeFile = async (source, file) => {
  const stat = await fs.stat(file)
  if (stat.size < MIN_BYTES) {
    return {
      file,
      skipped: true,
      reason: 'small',
      originalSize: stat.size,
      outputSize: stat.size
    }
  }

  const relative = path.relative(source.root, file).replace(/\\/g, '/')
  const folder = `${source.folderPrefix}/${path.dirname(relative)}`.replace(/\\/g, '/').replace(/\/\.$/, '')
  const filename = path.basename(file)
  const original = await fs.readFile(file)
  const result = await optimizeImageBuffer({ bytes: original, filename, folder })

  if (APPLY && result.optimized) {
    const tempFile = `${file}.opt-${process.pid}`
    await fs.writeFile(tempFile, result.bytes)
    await fs.rename(tempFile, file)
  }

  return {
    file,
    source: source.name,
    relative,
    optimized: Boolean(result.optimized),
    originalSize: result.originalSize || stat.size,
    outputSize: result.outputSize || stat.size,
    savedBytes: result.savedBytes || 0,
    width: result.width || null,
    height: result.height || null,
    error: result.error || ''
  }
}

const main = async () => {
  const sources = await collectSources()
  const jobs = []
  for (const source of sources) {
    const files = await safeWalkFiles(source.root)
    files.forEach(file => jobs.push({ source, file }))
  }

  let cursor = 0
  const results = []
  const worker = async () => {
    while (cursor < jobs.length) {
      const job = jobs[cursor]
      cursor += 1
      try {
        results.push(await optimizeFile(job.source, job.file))
      } catch (error) {
        results.push({
          file: job.file,
          source: job.source.name,
          optimized: false,
          originalSize: 0,
          outputSize: 0,
          savedBytes: 0,
          error: error && error.message ? error.message : String(error)
        })
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, Math.max(1, jobs.length)) }, () => worker()))

  const optimized = results.filter(item => item.optimized)
  const failed = results.filter(item => item.error)
  const originalBytes = results.reduce((sum, item) => sum + (item.originalSize || 0), 0)
  const outputBytes = results.reduce((sum, item) => sum + (item.outputSize || item.originalSize || 0), 0)
  const savedBytes = originalBytes - outputBytes
  const largestSavings = optimized
    .sort((a, b) => b.savedBytes - a.savedBytes)
    .slice(0, 20)
    .map(item => ({
      source: item.source,
      savedKB: Math.round(item.savedBytes / 1024),
      fromKB: Math.round(item.originalSize / 1024),
      toKB: Math.round(item.outputSize / 1024),
      file: item.relative || path.basename(item.file)
    }))

  console.log(JSON.stringify({
    mode: APPLY ? 'apply' : 'dry-run',
    files: results.length,
    optimized: optimized.length,
    failed: failed.length,
    originalMB: formatMB(originalBytes),
    outputMB: formatMB(outputBytes),
    savedMB: formatMB(savedBytes),
    largestSavings
  }, null, 2))

  if (failed.length) {
    console.error(`图片优化失败：${failed.length} 个`)
    process.exitCode = 1
  }
}

main().catch((error) => {
  console.error(error.message || error)
  process.exit(1)
})
