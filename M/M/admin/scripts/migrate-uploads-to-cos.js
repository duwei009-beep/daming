const fs = require('fs/promises')
const path = require('path')
const { loadServerEnv } = require('../server/env')
const { createCosStorage, normalizeUploadPath, cacheControlForUploadPath } = require('../server/cos-storage')

const args = new Set(process.argv.slice(2))
const APPLY = args.has('--apply')
const SKIP_UPLOAD = args.has('--skip-upload')
const SKIP_CONFIG = args.has('--skip-config')
const INCLUDE_LOCAL_STATIC = args.has('--include-local-static')
const UPLOAD_CONCURRENCY = Math.max(
  1,
  Math.min(12, Number(process.env.COS_UPLOAD_CONCURRENCY || 6) || 6)
)

const adminRoot = path.resolve(__dirname, '..')
const projectRoot = path.resolve(adminRoot, '..')
loadServerEnv({ cwd: adminRoot })
const uploadRoot = process.env.UPLOAD_ROOT
  ? path.resolve(process.env.UPLOAD_ROOT)
  : path.resolve(projectRoot, '..', 'admin_uploads')
const staticRoot = path.join(adminRoot, 'static')
const configFile = process.env.CONFIG_DATA_FILE
  ? path.resolve(process.env.CONFIG_DATA_FILE)
  : path.join(adminRoot, 'data', 'config.json')

const mimeTypes = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf'
}

const contentTypeForFile = filename => mimeTypes[path.extname(filename || '').toLowerCase()]
  || 'application/octet-stream'

const walkFiles = async dir => {
  const entries = await fs.readdir(dir, { withFileTypes: true })
  const results = []
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...await walkFiles(fullPath))
      continue
    }
    if (entry.isFile()) results.push(fullPath)
  }
  return results
}

const safeWalkFiles = async dir => {
  try {
    return await walkFiles(dir)
  } catch (error) {
    if (error && error.code === 'ENOENT') return []
    throw error
  }
}

const extractUploadPath = value => {
  if (typeof value !== 'string' || !value) return ''
  if (value.startsWith('/uploads/')) return normalizeUploadPath(value)
  if (value.startsWith('/assets/') || value.startsWith('/subpkg/')) {
    return INCLUDE_LOCAL_STATIC ? normalizeUploadPath(`/uploads/static${value}`) : ''
  }

  try {
    const url = new URL(value)
    if (url.pathname.startsWith('/uploads/')) return normalizeUploadPath(url.pathname)
  } catch (error) {
    return ''
  }
  return ''
}

const replaceUploadUrls = (value, cosStorage, counter) => {
  if (Array.isArray(value)) {
    return value.map(item => replaceUploadUrls(item, cosStorage, counter))
  }

  if (value && typeof value === 'object') {
    return Object.keys(value).reduce((result, key) => {
      result[key] = replaceUploadUrls(value[key], cosStorage, counter)
      return result
    }, {})
  }

  const uploadPath = extractUploadPath(value)
  if (!uploadPath) return value

  const next = cosStorage.publicUrlForUploadPath(uploadPath)
  if (next !== value) counter.count += 1
  return next
}

const backupConfig = async () => {
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)
  const backupFile = `${configFile}.cos-backup-${stamp}`
  await fs.copyFile(configFile, backupFile)
  return backupFile
}

const main = async () => {
  const cosStorage = createCosStorage(process.env)
  if (!cosStorage.enabled) {
    throw new Error('请先设置 COS_ENABLED=true 以及 COS_BUCKET / COS_REGION / COS_SECRET_ID / COS_SECRET_KEY，并配置 COS_PUBLIC_BASE_URL 或 CDN_PUBLIC_BASE_URL')
  }

  console.log(APPLY ? '执行模式：正式迁移' : '执行模式：预演（不会上传或改配置，加 --apply 才会执行）')
  console.log(`上传目录：${uploadRoot}`)
  if (INCLUDE_LOCAL_STATIC) console.log(`静态资源目录：${staticRoot}`)
  console.log(`配置文件：${configFile}`)

  if (!SKIP_UPLOAD) {
    const sources = [{
      root: uploadRoot,
      uploadPrefix: '/uploads'
    }]
    if (INCLUDE_LOCAL_STATIC) {
      sources.push({
        root: staticRoot,
        uploadPrefix: '/uploads/static'
      })
    }

    const jobs = []
    for (const source of sources) {
      const files = await safeWalkFiles(source.root)
      files.forEach((file) => {
        const relative = path.relative(source.root, file).replace(/\\/g, '/')
        jobs.push({
          file,
          uploadPath: normalizeUploadPath(`${source.uploadPrefix}/${relative}`)
        })
      })
    }
    console.log(`待处理文件：${jobs.length} 个`)

    if (APPLY) {
      let done = 0
      let cursor = 0
      const worker = async () => {
        while (cursor < jobs.length) {
          const job = jobs[cursor]
          cursor += 1
          const body = await fs.readFile(job.file)
          await cosStorage.uploadBuffer({
            uploadPath: job.uploadPath,
            body,
            contentType: contentTypeForFile(job.file),
            cacheControl: cacheControlForUploadPath(job.uploadPath)
          })
          done += 1
          if (done % 25 === 0 || done === jobs.length) {
            console.log(`已上传：${done}/${jobs.length}`)
          }
        }
      }
      await Promise.all(
        Array.from({ length: Math.min(UPLOAD_CONCURRENCY, jobs.length) }, () => worker())
      )
    }
  }

  if (!SKIP_CONFIG) {
    const raw = await fs.readFile(configFile, 'utf8')
    const config = JSON.parse(raw)
    const counter = { count: 0 }
    const nextConfig = replaceUploadUrls(config, cosStorage, counter)
    console.log(`配置地址待替换：${counter.count} 处`)

    if (APPLY && counter.count > 0) {
      const backupFile = await backupConfig()
      await fs.writeFile(configFile, `${JSON.stringify(nextConfig, null, 2)}\n`, 'utf8')
      console.log(`已备份配置：${backupFile}`)
      console.log('配置地址已替换为 COS 地址')
    }
  }

  console.log('COS 迁移流程完成')
}

main().catch((error) => {
  console.error(error.message || error)
  process.exit(1)
})
