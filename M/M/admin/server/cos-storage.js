const path = require('path')

const truthy = value => /^(1|true|yes|on)$/i.test(String(value || '').trim())

const stripTrailingSlash = value => String(value || '').replace(/\/+$/, '')

const normalizePrefix = value => String(value || '')
  .replace(/\\/g, '/')
  .replace(/^\/+|\/+$/g, '')
  .split('/')
  .filter(part => part && part !== '.' && part !== '..')
  .join('/')

const normalizeUploadPath = value => {
  const normalized = String(value || '')
    .replace(/\\/g, '/')
    .replace(/^https?:\/\/[^/]+/i, '')

  if (!normalized.startsWith('/uploads/')) {
    throw new Error(`COS 上传路径必须以 /uploads/ 开头：${value}`)
  }

  return `/${normalized
    .replace(/^\/+/, '')
    .split('/')
    .filter(part => part && part !== '.' && part !== '..')
    .join('/')}`
}

const DEFAULT_STATIC_CACHE_CONTROL = 'public, max-age=2592000'
const DEFAULT_UPLOAD_CACHE_CONTROL = 'public, max-age=604800'
const DEFAULT_DYNAMIC_UPLOAD_CACHE_CONTROL = 'public, max-age=300'
const CACHEABLE_UPLOAD_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.mp3',
  '.wav',
  '.aac',
  '.m4a',
  '.mp4'
])

const cacheControlForUploadPath = (uploadPath, env = process.env) => {
  const normalized = normalizeUploadPath(uploadPath)
  const ext = path.extname(normalized).toLowerCase()
  if (normalized.startsWith('/uploads/static/')) {
    return env.COS_STATIC_CACHE_CONTROL || env.COS_CACHE_CONTROL || DEFAULT_STATIC_CACHE_CONTROL
  }
  if (CACHEABLE_UPLOAD_EXTENSIONS.has(ext)) {
    return env.COS_UPLOAD_CACHE_CONTROL || env.COS_CACHE_CONTROL || DEFAULT_UPLOAD_CACHE_CONTROL
  }
  return env.COS_UPLOAD_CACHE_CONTROL || env.COS_CACHE_CONTROL || DEFAULT_DYNAMIC_UPLOAD_CACHE_CONTROL
}

const encodeKeyForUrl = key => key
  .split('/')
  .map(part => encodeURIComponent(part))
  .join('/')

class CosStorage {
  constructor(env = process.env) {
    this.enabled = truthy(env.COS_ENABLED)
    this.secretId = env.COS_SECRET_ID || ''
    this.secretKey = env.COS_SECRET_KEY || ''
    this.bucket = env.COS_BUCKET || ''
    this.region = env.COS_REGION || ''
    this.prefix = normalizePrefix(env.COS_KEY_PREFIX || '')
    // COS 负责对象存储；CDN 负责最终访问域名。
    // 兼容旧配置：没有 CDN_PUBLIC_BASE_URL 时继续使用 COS_PUBLIC_BASE_URL。
    this.publicBaseUrl = stripTrailingSlash(
      env.CDN_PUBLIC_BASE_URL
      || env.COS_PUBLIC_BASE_URL
      || (this.bucket && this.region ? `https://${this.bucket}.cos.${this.region}.myqcloud.com` : '')
    )
    this.usesCdnPublicUrl = Boolean(stripTrailingSlash(env.CDN_PUBLIC_BASE_URL || ''))

    if (!this.enabled) {
      this.client = null
      return
    }

    const missing = []
    if (!this.secretId) missing.push('COS_SECRET_ID')
    if (!this.secretKey) missing.push('COS_SECRET_KEY')
    if (!this.bucket) missing.push('COS_BUCKET')
    if (!this.region) missing.push('COS_REGION')
    if (!this.publicBaseUrl) missing.push('CDN_PUBLIC_BASE_URL 或 COS_PUBLIC_BASE_URL')
    if (missing.length) {
      throw new Error(`COS 已启用，但缺少配置：${missing.join(', ')}`)
    }

    // 只在启用 COS 时加载 SDK，避免本地测试或未配置服务器启动受影响。
    const COS = require('cos-nodejs-sdk-v5')
    this.client = new COS({
      SecretId: this.secretId,
      SecretKey: this.secretKey
    })
  }

  keyForUploadPath(uploadPath) {
    const relative = normalizeUploadPath(uploadPath).replace(/^\/+/, '')
    return [this.prefix, relative].filter(Boolean).join('/')
  }

  publicUrlForKey(key) {
    return `${this.publicBaseUrl}/${encodeKeyForUrl(key)}`
  }

  publicUrlForUploadPath(uploadPath) {
    return this.publicUrlForKey(this.keyForUploadPath(uploadPath))
  }

  async uploadBuffer({ uploadPath, body, contentType, cacheControl }) {
    if (!this.enabled) return ''

    const Key = this.keyForUploadPath(uploadPath)
    const objectCacheControl = cacheControl || cacheControlForUploadPath(uploadPath)
    await new Promise((resolve, reject) => {
      this.client.putObject({
        Bucket: this.bucket,
        Region: this.region,
        Key,
        Body: body,
        ContentType: contentType || undefined,
        CacheControl: objectCacheControl || undefined
      }, (error, data) => {
        if (error) {
          reject(error)
          return
        }
        resolve(data)
      })
    })

    return this.publicUrlForKey(Key)
  }
}

const createCosStorage = env => new CosStorage(env)

module.exports = {
  CosStorage,
  createCosStorage,
  cacheControlForUploadPath,
  normalizeUploadPath
}
