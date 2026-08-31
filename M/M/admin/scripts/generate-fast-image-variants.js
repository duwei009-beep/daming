#!/usr/bin/env node

const fs = require('fs/promises')
const path = require('path')
const sharp = require('sharp')
const { loadServerEnv } = require('../server/env')
const { FAST_STATIC_ASSET_VARIANTS } = require('../server/asset-variants')

const args = new Set(process.argv.slice(2))
const APPLY = args.has('--apply')
const QUALITY = Math.max(60, Math.min(86, Number(process.env.FAST_IMAGE_VARIANT_QUALITY || 76) || 76))
const DYNAMIC_UPLOAD_VARIANT_FOLDERS = [
  'quiz/identities/avatars',
  'quiz/identities/scenes',
  'quiz/identities/reveal',
  'quiz/identities/posters',
  'result-reveal-complete'
]

const adminRoot = path.resolve(__dirname, '..')
const projectRoot = path.resolve(adminRoot, '..')
loadServerEnv({ cwd: adminRoot })

const uploadRoot = process.env.UPLOAD_ROOT
  ? path.resolve(process.env.UPLOAD_ROOT)
  : path.resolve(projectRoot, '..', 'admin_uploads')
const staticRoot = path.join(adminRoot, 'static')

const pathExists = async file => {
  try {
    await fs.access(file)
    return true
  } catch (error) {
    return false
  }
}

const sourceCandidatesForAssetPath = assetPath => {
  const normalized = assetPath.replace(/^\/+/, '')
  const candidates = []

  candidates.push(path.join(staticRoot, normalized))
  candidates.push(path.join(uploadRoot, 'static', normalized))
  candidates.push(path.join(projectRoot, normalized))

  return candidates
}

const targetFilesForAssetPath = assetPath => {
  const normalized = assetPath.replace(/^\/+/, '')
  return [
    path.join(staticRoot, normalized),
    path.join(uploadRoot, 'static', normalized)
  ]
}

const firstExisting = async files => {
  for (const file of files) {
    if (await pathExists(file)) return file
  }
  return ''
}

const createJpegVariant = async ({ sourcePath, targetPath, sourceFile, targetFiles, quality = QUALITY }) => {
  const sourceBytes = await fs.readFile(sourceFile)
  const metadata = await sharp(sourceBytes).metadata()

  if (metadata.hasAlpha) {
    return {
      sourcePath,
      targetPath,
      sourceFile,
      skipped: true,
      reason: 'has-alpha',
      sourceSize: sourceBytes.length,
      outputSize: sourceBytes.length
    }
  }

  const output = await sharp(sourceBytes)
    .rotate()
    .jpeg({
      quality,
      mozjpeg: true,
      progressive: true
    })
    .toBuffer()

  if (APPLY) {
    for (const targetFile of targetFiles) {
      await fs.mkdir(path.dirname(targetFile), { recursive: true })
      await fs.writeFile(targetFile, output)
    }
  }

  return {
    sourcePath,
    targetPath,
    sourceFile,
    targetFiles,
    optimized: output.length < sourceBytes.length,
    sourceSize: sourceBytes.length,
    outputSize: output.length,
    savedBytes: Math.max(0, sourceBytes.length - output.length),
    width: metadata.width || null,
    height: metadata.height || null
  }
}

const staticJobs = async () => {
  const entries = Object.entries(FAST_STATIC_ASSET_VARIANTS)
  const jobs = []

  for (const [sourcePath, targetPath] of entries) {
    const sourceFile = await firstExisting(sourceCandidatesForAssetPath(sourcePath))
    if (!sourceFile) {
      jobs.push({ sourcePath, targetPath, missing: true })
      continue
    }
    jobs.push({
      sourcePath,
      targetPath,
      sourceFile,
      targetFiles: targetFilesForAssetPath(targetPath)
    })
  }

  return jobs
}

const dynamicJobs = async () => {
  const jobs = []

  for (const folder of DYNAMIC_UPLOAD_VARIANT_FOLDERS) {
    const folderPath = path.join(uploadRoot, folder)
    let entries = []
    try {
      entries = await fs.readdir(folderPath, { withFileTypes: true })
    } catch (error) {
      if (!error || error.code !== 'ENOENT') throw error
    }

    entries
      .filter(entry => entry.isFile() && path.extname(entry.name).toLowerCase() === '.png')
      .forEach((entry) => {
        const sourceFile = path.join(folderPath, entry.name)
        jobs.push({
          sourcePath: `/uploads/${folder}/${entry.name}`,
          targetPath: `/uploads/${folder}/${entry.name.replace(/\.png$/i, '.jpg')}`,
          sourceFile,
          targetFiles: [path.join(folderPath, entry.name.replace(/\.png$/i, '.jpg'))]
        })
      })
  }

  return jobs
}

const formatMB = bytes => Number((bytes / 1024 / 1024).toFixed(2))

const main = async () => {
  const jobs = [
    ...await staticJobs(),
    ...await dynamicJobs()
  ]
  const results = []

  for (const job of jobs) {
    if (job.missing) {
      results.push({
        ...job,
        skipped: true,
        reason: 'source-missing',
        sourceSize: 0,
        outputSize: 0
      })
      continue
    }

    results.push(await createJpegVariant(job))
  }

  const converted = results.filter(item => item.outputSize > 0 && !item.skipped)
  const skipped = results.filter(item => item.skipped)
  const sourceBytes = converted.reduce((sum, item) => sum + item.sourceSize, 0)
  const outputBytes = converted.reduce((sum, item) => sum + item.outputSize, 0)

  console.log(JSON.stringify({
    mode: APPLY ? 'apply' : 'dry-run',
    jobs: results.length,
    converted: converted.length,
    skipped: skipped.length,
    sourceMB: formatMB(sourceBytes),
    outputMB: formatMB(outputBytes),
    savedMB: formatMB(sourceBytes - outputBytes),
    largestSavings: converted
      .sort((a, b) => b.savedBytes - a.savedBytes)
      .slice(0, 20)
      .map(item => ({
        savedKB: Math.round(item.savedBytes / 1024),
        fromKB: Math.round(item.sourceSize / 1024),
        toKB: Math.round(item.outputSize / 1024),
        source: item.sourcePath,
        target: item.targetPath
      })),
    skippedItems: skipped.map(item => ({
      source: item.sourcePath,
      target: item.targetPath,
      reason: item.reason
    }))
  }, null, 2))
}

main().catch((error) => {
  console.error(error.message || error)
  process.exit(1)
})
