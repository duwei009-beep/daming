const crypto = require('crypto')
const fs = require('fs/promises')
const path = require('path')
const { createTryOnProvider } = require('./tryon-provider')

const RETENTION_MS = 24 * 60 * 60 * 1000
const hash = value => crypto.createHash('sha256').update(String(value)).digest('hex')
const fail = (statusCode, message) => Object.assign(new Error(message), { statusCode })
const limit = (value, fallback, max) => Math.max(1, Math.min(max, Number(value) || fallback))

const createPrivateStorage = cos => ({
  enabled: cos.enabled,
  put(key, body) {
    return new Promise((resolve, reject) => cos.client.putObject({
      Bucket: cos.bucket, Region: cos.region, Key: key, Body: body,
      ACL: 'private', ContentType: 'image/jpeg', CacheControl: 'private, no-store'
    }, error => error ? reject(error) : resolve()))
  },
  sign(key) {
    return new Promise((resolve, reject) => cos.client.getObjectUrl({
      Bucket: cos.bucket, Region: cos.region, Key: key, Sign: true, Expires: 1800
    }, (error, result) => error ? reject(error) : resolve(result.Url)))
  },
  remove(key) {
    return new Promise((resolve, reject) => cos.client.deleteObject({
      Bucket: cos.bucket, Region: cos.region, Key: key
    }, error => error ? reject(error) : resolve()))
  }
})

const resolveGarment = (config, costumeId, publicBase) => {
  const garment = ((config.details || {})[costumeId] || {}).tryOn || {}
  if (garment.enabled !== true || !garment.image) return null
  if (!['Upper-body', 'Lower-body', 'Dress'].includes(garment.clothesType)) return null
  try {
    const base = new URL(publicBase)
    const url = new URL(garment.image, base)
    if (url.protocol !== 'https:' || url.origin !== base.origin || url.username || url.password) return null
    if (!url.pathname.startsWith(`${base.pathname.replace(/\/$/, '')}/uploads/`)) return null
    return { clothesUrl: url.href, clothesType: garment.clothesType }
  } catch (error) { return null }
}

class TryOnService {
  constructor({ cos, dataFile, env = process.env, provider, storage, prepareImage, now = Date.now }) {
    this.cos = cos
    this.dataFile = dataFile
    this.env = env
    this.provider = provider || createTryOnProvider(env)
    this.storage = storage || createPrivateStorage(cos)
    this.prepareImage = prepareImage || (async bytes => {
      const sharp = require('sharp')
      const image = sharp(bytes, { limitInputPixels: 24 * 1024 * 1024, animated: false })
      const meta = await image.metadata()
      if (!['jpeg', 'png', 'webp'].includes(meta.format) || meta.width <= 512 || meta.height <= 512) {
        throw fail(400, '请选择宽高均超过512像素的 JPG、PNG 或 WebP 照片')
      }
      const result = await image.rotate().resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toBuffer({ resolveWithObject: true })
      if (result.info.width <= 512 || result.info.height <= 512) {
        throw fail(400, '照片长宽差异过大，请选择接近3:4比例的照片')
      }
      return result.data
    })
    this.now = now
    this.jobs = []
    this.writeQueue = Promise.resolve()
    this.createQueue = Promise.resolve()
    this.running = false
    this.ready = this.load()
  }

  get enabled() { return Boolean(this.provider.enabled && this.storage.enabled) }

  async load() {
    try { this.jobs = JSON.parse(await fs.readFile(this.dataFile, 'utf8')) } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    if (!Array.isArray(this.jobs)) throw new Error('试穿任务记录格式异常')
    for (const job of this.jobs) {
      if (['uploading', 'queued', 'processing'].includes(job.status)) {
        job.status = 'failed'
        job.error = '服务重启，请重新生成'
      }
    }
  }

  persist() {
    const snapshot = JSON.stringify(this.jobs)
    const operation = this.writeQueue.then(async () => {
      await fs.mkdir(path.dirname(this.dataFile), { recursive: true })
      await fs.writeFile(`${this.dataFile}.tmp`, snapshot, { mode: 0o600 })
      await fs.rename(`${this.dataFile}.tmp`, this.dataFile)
    })
    this.writeQueue = operation.catch(() => {})
    return operation
  }

  async clean() {
    await this.ready
    for (const job of this.jobs) {
      if (['uploading', 'processing'].includes(job.status)) continue
      const expired = job.expiresAt <= this.now()
      if (expired) { job.deleted = true; job.status = 'expired' }
      if (job.deleted || ['failed', 'succeeded'].includes(job.status)) {
        for (const field of ['inputKey', ...(job.deleted || job.status === 'failed' ? ['resultKey'] : [])]) {
          if (!job[field]) continue
          await this.storage.remove(job[field])
          job[field] = ''
        }
      }
    }
    this.jobs = this.jobs.filter(job => !(job.expiresAt <= this.now() && !job.inputKey && !job.resultKey))
    await this.persist()
  }

  create({ owner, costumeId, garment, bytes, consent }) {
    const operation = this.createQueue.then(async () => {
      await this.ready
      if (!this.enabled) throw fail(503, '试穿服务准备中，请稍后再来')
      if (consent !== true) throw fail(400, '请确认照片使用授权')
      if (!garment) throw fail(400, '这套服饰的试穿素材还在准备中')
      if (!owner) throw fail(401, '请重新登录后再试')
      if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw fail(413, '照片不能超过5MB')
      const ownerHash = hash(owner)
      const recent = this.jobs.filter(job => job.createdAt > this.now() - RETENTION_MS)
      if (recent.filter(job => job.ownerHash === ownerHash).length >= limit(this.env.TRYON_USER_DAILY_LIMIT, 3, 20)) {
        throw fail(429, '今日试穿次数已用完，明天再来试试')
      }
      if (recent.length >= limit(this.env.TRYON_DAILY_LIMIT, 20, 500)) throw fail(429, '今日试穿名额已用完')
      if (this.jobs.filter(job => ['uploading', 'queued', 'processing'].includes(job.status)).length >= 5) {
        throw fail(429, '试穿人数较多，请稍后再试')
      }
      let body
      try { body = await this.prepareImage(bytes) } catch (error) {
        if (error.statusCode) throw error
        throw fail(400, '照片无法读取，请更换清晰的单人照片')
      }
      const id = crypto.randomUUID()
      const token = crypto.randomBytes(32).toString('hex')
      // Separate from /uploads: the public static handler can never serve private portraits.
      const prefix = [this.cos.prefix, 'tryon-private', id].filter(Boolean).join('/')
      const job = {
        id, tokenHash: hash(token), ownerHash, costumeId,
        createdAt: this.now(), expiresAt: this.now() + RETENTION_MS,
        status: 'uploading', inputKey: `${prefix}/input.jpg`, resultKey: '',
        resultObjectKey: `${prefix}/result.jpg`, garment, error: '', deleted: false
      }
      // Persist keys before uploading so cleanup can recover even after a process failure.
      this.jobs.push(job)
      await this.persist()
      try { await this.storage.put(job.inputKey, body) } catch (error) {
        job.status = 'failed'
        job.error = '照片上传失败，请稍后重试'
        await this.persist()
        throw fail(502, job.error)
      }
      job.status = 'queued'
      await this.persist()
      this.drain().catch(() => {})
      return { id, token, status: job.status, expiresAt: job.expiresAt }
    })
    this.createQueue = operation.catch(() => {})
    return operation
  }

  async drain() {
    if (this.running) return
    this.running = true
    try {
      let job
      while ((job = this.jobs.find(item => item.status === 'queued' && !item.deleted))) {
        job.status = 'processing'
        await this.persist()
        try {
          const modelUrl = await this.storage.sign(job.inputKey)
          const result = await this.provider.generate({ modelUrl, ...job.garment })
          if (!job.deleted) {
            const prepared = await this.prepareImage(result)
            job.resultKey = job.resultObjectKey
            await this.persist()
            await this.storage.put(job.resultKey, prepared)
            job.status = 'succeeded'
          } else job.status = 'cancelled'
        } catch (error) {
          job.status = 'failed'
          job.error = error.providerCode ? error.message : '试穿生成失败，请稍后重试'
        }
        try { await this.clean() } catch (error) {
          console.error('试穿照片清理待重试')
          await this.persist()
        }
      }
    } finally { this.running = false }
  }

  async find(id, token) {
    await this.ready
    const job = this.jobs.find(item => item.id === id)
    const tokenHash = hash(token || '')
    if (!job || job.deleted || job.expiresAt <= this.now()
      || !crypto.timingSafeEqual(Buffer.from(job.tokenHash), Buffer.from(tokenHash))) {
      throw fail(404, '试穿记录不存在或已过期')
    }
    return job
  }

  async get(id, token) {
    const job = await this.find(id, token)
    return {
      id: job.id, status: job.status, error: job.error, expiresAt: job.expiresAt,
      resultUrl: job.status === 'succeeded' ? await this.storage.sign(job.resultKey) : ''
    }
  }

  async remove(id, token) {
    const job = await this.find(id, token)
    job.deleted = true
    await this.persist()
    await this.clean()
    return { deleted: true }
  }
}

module.exports = { TryOnService, resolveGarment }
