const http = require('http')
const fs = require('fs/promises')
const path = require('path')
const crypto = require('crypto')
const zlib = require('zlib')
const { URL } = require('url')
const { ConfigStore, clone } = require('./store')
const { createPosterQrcode } = require('./wechat-qrcode')
const { createDouyinPosterQrcode } = require('./douyin-qrcode')
const { AnalyticsStore } = require('./analytics-store')
const { Database, applySchemaFile } = require('./db')
const { BusinessStore } = require('./business-store')
const { createCosStorage } = require('./cos-storage')
const { optimizeImageBuffer } = require('./image-optimizer')
const { loadServerEnv } = require('./env')
const { TryOnService, resolveGarment } = require('./tryon-service')
const { withPreferredAssetVariants, preferAssetVariant } = require('./asset-variants')
const {
  code2Session: wechatCode2Session,
  decryptPhoneData: decryptWechatPhoneData,
  getPhoneNumber: getWechatPhoneNumber,
  getWechatCredentials
} = require('./wechat-auth')
const {
  code2Session: douyinCode2Session,
  decryptPhoneData: decryptDouyinPhoneData,
  getPhoneNumber: getDouyinPhoneNumber,
  getDouyinCredentials
} = require('./douyin-auth')

loadServerEnv()

const PORT = Number(process.env.PORT || 3000)
const HOST = process.env.HOST || '127.0.0.1'
const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL || `http://${HOST}:${PORT}`
const ROOT = path.resolve(__dirname, '..')
const PROJECT_ROOT = path.resolve(ROOT, '..')
const PUBLIC_ROOT = path.join(ROOT, 'public')
const DEFAULT_UPLOAD_ROOT = path.resolve(PROJECT_ROOT, '..', 'admin_uploads')
const UPLOAD_ROOT = process.env.UPLOAD_ROOT
  ? path.resolve(process.env.UPLOAD_ROOT)
  : DEFAULT_UPLOAD_ROOT
const STATIC_ASSET_ROOT = path.join(UPLOAD_ROOT, 'static')
const STATIC_FALLBACK_ROOT = path.join(ROOT, 'static')
const DATA_FILE = path.join(ROOT, 'data', 'config.json')
const ANALYTICS_FILE = process.env.ANALYTICS_DATA_FILE
  ? path.resolve(process.env.ANALYTICS_DATA_FILE)
  : path.join(ROOT, 'data', 'analytics.json')
const SESSION_TTL_MS = Number(process.env.ADMIN_SESSION_TTL_MS || 12 * 60 * 60 * 1000)
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_DEFAULT_PASSWORD || 'Admin@123456'
const DEFAULT_CONTENT_PASSWORD = process.env.ADMIN_CONTENT_PASSWORD || 'Content@123456'
const KEEP_LOCAL_UPLOADS = process.env.COS_KEEP_LOCAL_BACKUP !== 'false'

const adminSessions = new Map()
const loginFailures = new Map()
const cosStorage = createCosStorage(process.env)
const tryOnService = new TryOnService({
  cos: cosStorage,
  dataFile: path.join(ROOT, 'data', 'tryon-jobs.json')
})
tryOnService.ready.catch(() => console.error('试穿任务记录读取失败'))
const tryOnCleanup = setInterval(() => {
  if (tryOnService.storage.enabled) {
    tryOnService.clean().then(() => tryOnService.drain()).catch(() => console.error('试穿照片清理失败'))
  }
}, 5 * 60 * 1000)
tryOnCleanup.unref()

const store = new ConfigStore({
  dataFile: DATA_FILE,
  publicBaseUrl: PUBLIC_BASE_URL
})
const database = new Database()
const businessStore = new BusinessStore({ database })
const analyticsStore = new AnalyticsStore({ dataFile: ANALYTICS_FILE, database })

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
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

const MINIAPP_CONFIG_CACHE_CONTROL = process.env.MINIAPP_CONFIG_CACHE_CONTROL
  || 'public, max-age=60, stale-while-revalidate=300'
const STATIC_FILE_CACHE_CONTROL = process.env.STATIC_FILE_CACHE_CONTROL
  || 'public, max-age=2592000'
const SHORT_FILE_CACHE_CONTROL = 'public, max-age=300'
const HTML_FILE_CACHE_CONTROL = 'no-cache'
const GZIP_MIN_BYTES = 1024
const LONG_CACHE_FILE_EXTENSIONS = new Set([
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

const headerExists = (headers, name) => Object.keys(headers)
  .some(key => key.toLowerCase() === name.toLowerCase())

const shouldGzip = (request, body) => (
  body.length >= GZIP_MIN_BYTES
  && /\bgzip\b/i.test(String((request.headers || {})['accept-encoding'] || ''))
)

const buildBodyEtag = body => `"${crypto.createHash('sha1').update(body).digest('hex')}"`

const buildFileEtag = stat => `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`

const etagMatches = (headerValue, etag) => String(headerValue || '')
  .split(',')
  .map(value => value.trim())
  .some(value => value === etag || value === '*')

const cacheControlForStaticFile = filePath => {
  const ext = path.extname(filePath || '').toLowerCase()
  if (ext === '.html') return HTML_FILE_CACHE_CONTROL
  if (LONG_CACHE_FILE_EXTENSIONS.has(ext)) return STATIC_FILE_CACHE_CONTROL
  return SHORT_FILE_CACHE_CONTROL
}

const requestCacheValidatorMatches = (request, etag, stat) => {
  if (!request || (request.method !== 'GET' && request.method !== 'HEAD')) return false
  const headers = request.headers || {}
  if (headers['if-none-match']) return etagMatches(headers['if-none-match'], etag)
  if (!headers['if-modified-since']) return false
  const since = Date.parse(headers['if-modified-since'])
  return Number.isFinite(since) && stat.mtimeMs <= since + 1000
}

const DYNAMIC_UPLOAD_JPEG_VARIANT_PREFIXES = [
  '/uploads/quiz/identities/avatars/',
  '/uploads/quiz/identities/scenes/',
  '/uploads/quiz/identities/reveal/',
  '/uploads/quiz/identities/posters/',
  '/uploads/result-reveal-complete/'
]
const uploadVariantExistsCache = new Map()

const uploadPathCandidateForJpegVariant = pathname => {
  const normalized = String(pathname || '').replace(/\\/g, '/')
  const lower = normalized.toLowerCase()
  if (!lower.endsWith('.png')) return ''
  const matched = DYNAMIC_UPLOAD_JPEG_VARIANT_PREFIXES.some(prefix => lower.indexOf(prefix) === 0)
  return matched ? normalized.replace(/\.png$/i, '.jpg') : ''
}

const localUploadFileExists = async uploadPath => {
  if (!uploadPath) return false
  if (uploadVariantExistsCache.has(uploadPath)) return uploadVariantExistsCache.get(uploadPath)
  const relative = uploadPath.replace(/^\/uploads\/?/, '')
  const localFile = path.resolve(UPLOAD_ROOT, relative)
  const withinUploadRoot = path.relative(UPLOAD_ROOT, localFile)
  const isSafe = withinUploadRoot && !path.isAbsolute(withinUploadRoot) && !withinUploadRoot.startsWith(`..${path.sep}`)
  if (!isSafe) {
    uploadVariantExistsCache.set(uploadPath, false)
    return false
  }

  try {
    const stat = await fs.stat(localFile)
    const exists = stat.isFile()
    uploadVariantExistsCache.set(uploadPath, exists)
    return exists
  } catch (error) {
    if (error && error.code !== 'ENOENT') console.warn('检查图片旁路文件失败', error.message)
    uploadVariantExistsCache.set(uploadPath, false)
    return false
  }
}

const preferResponseAssetVariant = async value => {
  const staticVariant = preferAssetVariant(value)
  if (typeof staticVariant !== 'string' || !staticVariant) return staticVariant

  if (!/^https?:\/\//i.test(staticVariant)) {
    const nextPath = uploadPathCandidateForJpegVariant(staticVariant)
    return nextPath && await localUploadFileExists(nextPath) ? nextPath : staticVariant
  }

  try {
    const parsed = new URL(staticVariant)
    const nextPath = uploadPathCandidateForJpegVariant(parsed.pathname)
    if (!nextPath || !await localUploadFileExists(nextPath)) return staticVariant
    parsed.pathname = nextPath
    return parsed.toString()
  } catch (error) {
    return staticVariant
  }
}

const withResponseAssetVariants = async value => {
  const preferred = withPreferredAssetVariants(value)

  if (Array.isArray(preferred)) {
    return Promise.all(preferred.map(withResponseAssetVariants))
  }

  if (preferred && typeof preferred === 'object') {
    const result = {}
    for (const key of Object.keys(preferred)) {
      result[key] = await withResponseAssetVariants(preferred[key])
    }
    return result
  }

  return preferResponseAssetVariant(preferred)
}

const saveUploadFile = async ({ folder, filename, bytes }) => {
  const optimized = await optimizeImageBuffer({ folder, filename, bytes })
  const outputBytes = optimized.bytes || bytes
  const uploadPath = `/uploads/${folder}/${filename}`
  const localFolder = path.join(UPLOAD_ROOT, folder)

  if (KEEP_LOCAL_UPLOADS || !cosStorage.enabled) {
    await fs.mkdir(localFolder, { recursive: true })
    await fs.writeFile(path.join(localFolder, filename), outputBytes)
  }

  const cosUrl = await cosStorage.uploadBuffer({
    uploadPath,
    body: outputBytes,
    contentType: contentTypeForFile(filename)
  })

  return {
    url: cosUrl || `${PUBLIC_BASE_URL}${uploadPath}`,
    path: uploadPath,
    size: outputBytes.length,
    originalSize: bytes.length,
    optimized: Boolean(optimized.optimized)
  }
}

const copyStaticDirectory = async (source, target) => {
  try {
    const stat = await fs.stat(source)
    if (!stat.isDirectory()) return
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.cp(source, target, { recursive: true, force: true })
  } catch (error) {
    if (error && error.code === 'ENOENT') return
    console.warn(`静态资源同步失败：${source} -> ${target}`, error.message)
  }
}

const syncStaticAssets = async () => {
  await copyStaticDirectory(STATIC_FALLBACK_ROOT, STATIC_ASSET_ROOT)
  await copyStaticDirectory(
    path.join(PROJECT_ROOT, 'assets'),
    path.join(STATIC_ASSET_ROOT, 'assets')
  )
  await copyStaticDirectory(
    path.join(PROJECT_ROOT, 'subpkg', 'assets'),
    path.join(STATIC_ASSET_ROOT, 'subpkg', 'assets')
  )

  let subpackages = []
  try {
    subpackages = await fs.readdir(path.join(PROJECT_ROOT, 'subpkg'), { withFileTypes: true })
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error
  }

  await Promise.all(
    subpackages
      .filter((entry) => entry.isDirectory() && entry.name !== 'assets')
      .map((entry) => copyStaticDirectory(
        path.join(PROJECT_ROOT, 'subpkg', entry.name, 'assets'),
        path.join(STATIC_ASSET_ROOT, 'subpkg', entry.name, 'assets')
      ))
  )
}

const send = (response, statusCode, body = '', headers = {}) => {
  const responseBody = (statusCode === 204 || statusCode === 304)
    ? Buffer.alloc(0)
    : (Buffer.isBuffer(body) ? body : Buffer.from(String(body ?? '')))
  const responseHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-File-Name,Authorization',
    ...headers
  }
  if (statusCode === 204 || statusCode === 304) {
    Object.keys(responseHeaders).forEach((key) => {
      if (key.toLowerCase() === 'content-length') delete responseHeaders[key]
    })
  } else if (!headerExists(responseHeaders, 'Content-Length')) {
    responseHeaders['Content-Length'] = responseBody.length
  }
  response.writeHead(statusCode, responseHeaders)
  response.end(responseBody)
}

const sendJson = (response, payload, statusCode = 200, headers = {}) => {
  send(response, statusCode, JSON.stringify(payload), {
    'Content-Type': 'application/json; charset=utf-8',
    ...headers
  })
}

const sendCacheableJson = (request, response, payload, statusCode = 200, headers = {}) => {
  const body = Buffer.from(JSON.stringify(payload))
  const etag = buildBodyEtag(body)
  const responseHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': MINIAPP_CONFIG_CACHE_CONTROL,
    ETag: etag,
    Vary: 'Accept-Encoding',
    ...headers
  }

  if (etagMatches((request.headers || {})['if-none-match'], etag)) {
    send(response, 304, '', responseHeaders)
    return
  }

  if (shouldGzip(request, body)) {
    send(response, statusCode, zlib.gzipSync(body), {
      ...responseHeaders,
      'Content-Encoding': 'gzip'
    })
    return
  }

  send(response, statusCode, body, responseHeaders)
}

class HttpError extends Error {
  constructor(statusCode, message) {
    super(message)
    this.statusCode = statusCode
  }
}

const readBody = (request, maxBytes = 2 * 1024 * 1024) => new Promise((resolve, reject) => {
  const chunks = []
  let totalBytes = 0
  let tooLarge = false
  request.on('data', (chunk) => {
    totalBytes += chunk.length
    if (totalBytes > maxBytes) {
      tooLarge = true
      chunks.length = 0
      return
    }
    if (!tooLarge) chunks.push(chunk)
  })
  request.on('end', () => {
    if (tooLarge) {
      reject(new HttpError(413, `请求内容不能超过 ${Math.ceil(maxBytes / 1024 / 1024)}MB`))
      return
    }
    resolve(Buffer.concat(chunks))
  })
  request.on('error', reject)
})

const readJson = async request => {
  const body = await readBody(request)
  if (!body.length) return {}
  try {
    return JSON.parse(body.toString('utf8'))
  } catch (error) {
    throw new HttpError(400, '请求 JSON 格式错误')
  }
}

const pad = value => String(value).padStart(2, '0')

const formatDate = (date = new Date()) => [
  date.getFullYear(),
  pad(date.getMonth() + 1),
  pad(date.getDate())
].join('-')

const formatDateTime = (date = new Date()) => `${formatDate(date)} ${[
  pad(date.getHours()),
  pad(date.getMinutes())
].join(':')}`

const requestIp = request => String(
  request.headers['x-forwarded-for']
  || request.socket.remoteAddress
  || ''
).split(',')[0].trim().replace(/^::ffff:/, '') || 'unknown'

const passwordFields = (password, salt = crypto.randomBytes(16).toString('hex')) => ({
  passwordSalt: salt,
  passwordHash: crypto.scryptSync(String(password), salt, 64).toString('hex')
})

const verifyPassword = (password, account) => {
  if (!account || !account.passwordHash || !account.passwordSalt) return false
  const expected = Buffer.from(account.passwordHash, 'hex')
  const actual = crypto.scryptSync(String(password), account.passwordSalt, expected.length)
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
}

const safeAdminAccount = account => {
  const result = { ...(account || {}) }
  delete result.password
  delete result.newPassword
  delete result.passwordHash
  delete result.passwordSalt
  result.hasPassword = Boolean(account && account.passwordHash && account.passwordSalt)
  return result
}

const roleForAccount = (management, account) => {
  const roles = Array.isArray((management || {}).roles) ? management.roles : []
  return roles.find(role => (
    role.id === account.roleId
    || role.name === account.role
    || role.id === account.role
  ))
}

const isSuperAdmin = (account, role) => (
  account.roleId === 'super-admin'
  || account.role === '超级管理员'
  || role && (role.id === 'super-admin' || role.name === '超级管理员')
)

const authView = (account, role) => ({
  account: safeAdminAccount(account),
  role: role ? { ...role } : null,
  permissions: isSuperAdmin(account, role) ? ['*'] : Array.from(new Set(role.permissions || [])),
  isSuperAdmin: isSuperAdmin(account, role)
})

const hasPermission = (auth, labels) => {
  if (!auth) return false
  if (auth.isSuperAdmin) return true
  const required = Array.isArray(labels) ? labels : [labels]
  return required.some(label => auth.permissions.includes(label))
}

const ADMIN_PERMISSION_OPTIONS = [
  '首页', '用户管理', '意见反馈', '测试记录', '周边领取记录', '题目管理', '答题身份',
  '图鉴管理', '系统配置', '统计分析', '权限和账号分配', '操作日志'
]

const appendAuditLog = async ({ account, module, action, ip, result = '成功' }) => {
  await store.update((draft) => {
    const management = draft.adminManagement || {}
    const logs = Array.isArray(management.logs) ? management.logs : []
    logs.unshift({
      id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      time: formatDateTime(),
      operator: (account && (account.displayName || account.username)) || 'unknown',
      module,
      action,
      ip,
      result
    })
    draft.adminManagement = { ...management, logs: logs.slice(0, 500) }
    return draft
  })
}

const adminModuleForPath = (pathname) => {
  if (pathname.includes('/analytics')) return '统计分析'
  if (pathname.includes('/feedbacks')) return '意见反馈'
  if (pathname.includes('/test-records')) return '测试记录'
  if (pathname.includes('/reward-claims')) return '周边领取记录'
  if (pathname.includes('/management')) return '后台管理'
  if (pathname.includes('/atlas') || pathname.includes('/details')) return '图鉴管理'
  if (pathname.includes('/quiz')) return '题目与身份管理'
  if (pathname.includes('/results')) return '结果与海报配置'
  if (pathname.includes('/qrcode')) return '二维码配置'
  if (pathname.includes('/mine')) return '个人中心配置'
  if (pathname.includes('/legal')) return '协议配置'
  if (pathname.includes('/upload')) return '图片管理'
  return '系统配置'
}

const authenticateAdmin = async request => {
  const authorization = String(request.headers.authorization || '')
  const token = authorization.replace(/^Bearer\s+/i, '').trim()
  if (!token) return null

  const session = adminSessions.get(token)
  if (!session || session.expiresAt <= Date.now()) {
    if (session) adminSessions.delete(token)
    return null
  }

  const config = await store.read()
  const management = config.adminManagement || {}
  const account = (management.accounts || []).find(item => item.id === session.accountId)
  const role = account && roleForAccount(management, account)
  if (!account || account.status !== '启用' || !role || role.status !== '启用') {
    adminSessions.delete(token)
    return null
  }

  session.expiresAt = Date.now() + SESSION_TTL_MS
  return { token, account, role, ...authView(account, role) }
}

const ensureAdminCredentials = async () => store.update((draft) => {
  const management = draft.adminManagement || {}
  const roles = Array.isArray(management.roles) ? management.roles : []
  const accounts = Array.isArray(management.accounts) ? management.accounts : []
  const superRole = roles.find(role => role.id === 'super-admin' || role.name === '超级管理员')
  if (superRole) superRole.permissions = ADMIN_PERMISSION_OPTIONS

  accounts.forEach((account) => {
    if (account.passwordHash && account.passwordSalt) return
    const initialPassword = account.username === 'admin'
      ? DEFAULT_ADMIN_PASSWORD
      : DEFAULT_CONTENT_PASSWORD
    Object.assign(account, passwordFields(initialPassword))
  })

  draft.adminManagement = { ...management, roles, accounts }
  return draft
})

const safeSegment = (value) => {
  const segment = String(value || '')
    .replace(/[\\/]/g, '-')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'file'
  return segment === '.' || segment === '..' ? 'file' : segment
}

const safeUploadNameParts = (value) => {
  const originalName = String(value || 'asset')
  const ext = path.extname(originalName).toLowerCase()
  const baseName = safeSegment(path.basename(originalName, ext))
  return { baseName, ext }
}

const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif'])

const detectImageType = (bytes) => {
  if (
    bytes.length >= 8
    && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) return 'png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'
  if (
    bytes.length >= 6
    && ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('ascii'))
  ) return 'gif'
  if (
    bytes.length >= 12
    && bytes.subarray(0, 4).toString('ascii') === 'RIFF'
    && bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) return 'webp'
  return ''
}

const validateImageUpload = ({ bytes, extension }) => {
  if (!bytes.length) throw new HttpError(400, '未读取到图片内容')
  const normalizedExtension = String(extension || '').toLowerCase()
  if (!imageExtensions.has(normalizedExtension)) {
    throw new HttpError(400, '仅支持 PNG、JPG、WEBP 或 GIF 图片')
  }
  const detectedType = detectImageType(bytes)
  if (!detectedType) throw new HttpError(400, '文件内容不是有效的图片格式')
  const extensionType = normalizedExtension === '.jpg' ? 'jpeg' : normalizedExtension.slice(1)
  if (extensionType !== detectedType) {
    throw new HttpError(400, '图片扩展名与文件内容不一致')
  }
}

const feedbackTypes = ['功能异常', '体验建议', '内容纠错', '界面问题', '其他']
const feedbackStatuses = ['待处理', '处理中', '已处理', '已关闭']

const normalizeMiniappPlatform = (payload = {}) => {
  const source = String(payload.platform || payload.authSource || payload.source || '').toLowerCase()
  if (/douyin|toutiao|\btt\b/.test(source)) return 'douyin'
  return 'wechat'
}

const miniappPlatformLabel = platform => (platform === 'douyin' ? '抖音' : '微信')
const defaultSourceForPlatform = platform => `miniapp-${platform || 'wechat'}`

const sameMiniappUserIdentity = ({ user = {}, userId = '', openid = '', phone = '', platform = 'wechat' }) => {
  const userPlatform = normalizeMiniappPlatform(user)
  return Boolean(
    (user.id === userId && userPlatform === platform)
    || (openid && user.openid === openid && userPlatform === platform)
    || (phone && userPlatform === platform && (user.boundPhone === phone || user.phone === phone))
  )
}

const normalizeMiniappAuthPayload = async (payload = {}, config = {}) => {
  const next = { ...payload }
  const platform = normalizeMiniappPlatform(payload)
  const platformLabel = miniappPlatformLabel(platform)
  const isDouyin = platform === 'douyin'
  const credentials = isDouyin
    ? getDouyinCredentials(config)
    : getWechatCredentials(config)
  const loginCode = String(payload.loginCode || payload.code || '').trim()
  const phoneCode = String(payload.phoneCode || payload.getPhoneNumberCode || '').trim()
  const anonymousCode = String(payload.anonymousCode || payload.anonymous_code || '').trim()
  let sessionKey = ''

  if (loginCode) {
    const session = isDouyin
      ? await douyinCode2Session({
        ...credentials,
        loginCode,
        anonymousCode
      })
      : await wechatCode2Session({
        ...credentials,
        loginCode
      })
    sessionKey = session.sessionKey || ''
    next.openid = session.openid || next.openid || ''
    next.unionid = session.unionid || next.unionid || ''
    next.anonymousOpenid = session.anonymousOpenid || next.anonymousOpenid || ''
    if (!next.id || next.id === 'local-miniapp-user') {
      next.id = next.openid ? `${platform}:${next.openid}` : next.id
    }
    const authorizedAt = (isDouyin ? next.douyinAuthorizedAt : next.wechatAuthorizedAt) || formatDateTime()
    if (isDouyin) {
      next.douyinAuthorizedAt = next.douyinAuthorizedAt || authorizedAt
    } else {
      next.wechatAuthorizedAt = next.wechatAuthorizedAt || authorizedAt
    }
    next.authSource = platform
  } else if (payload.requireWechatAuth || payload.requirePlatformAuth) {
    throw new HttpError(400, `请先完成${platformLabel}授权登录`)
  }

  if (phoneCode || (payload.encryptedData && payload.iv)) {
    let phoneInfo
    if (isDouyin) {
      if (phoneCode && credentials.privateKey) {
        phoneInfo = await getDouyinPhoneNumber({
          ...credentials,
          phoneCode
        })
      } else if (payload.encryptedData && payload.iv) {
        phoneInfo = decryptDouyinPhoneData({
          appId: credentials.appId,
          sessionKey,
          encryptedData: payload.encryptedData,
          iv: payload.iv
        })
      } else if (phoneCode) {
        throw new HttpError(500, '服务器缺少抖音应用私钥配置，请联系管理员')
      } else {
        throw new HttpError(400, '请先授权抖音手机号')
      }
    } else {
      phoneInfo = phoneCode
        ? await getWechatPhoneNumber({
          ...credentials,
          phoneCode
        })
        : decryptWechatPhoneData({
          appId: credentials.appId,
          sessionKey,
          encryptedData: payload.encryptedData,
          iv: payload.iv
        })
    }
    next.phone = phoneInfo.phoneNumber
    next.boundPhone = phoneInfo.phoneNumber
    next.phoneCountryCode = phoneInfo.countryCode || ''
    next.phoneWatermark = phoneInfo.watermark || {}
    next.phoneAuthorizedAt = next.phoneAuthorizedAt || formatDateTime()
  } else if (payload.requirePhoneAuth && !payload.phone && !payload.boundPhone) {
    throw new HttpError(400, `请先授权${platformLabel}手机号`)
  }

  const nickname = String(next.nickname || next.name || '').trim()
  const avatar = String(next.avatar || next.avatarUrl || '').trim()
  const phone = String(next.phone || next.boundPhone || '').trim()
  if (nickname && avatar && /^1\d{10}$/.test(phone)) {
    next.profileCompletedAt = next.profileCompletedAt || formatDateTime()
  }

  next.platform = platform
  next.authSource = next.authSource || platform
  if (!next.source || next.source === 'miniapp') next.source = defaultSourceForPlatform(platform)

  delete next.loginCode
  delete next.code
  delete next.anonymousCode
  delete next.anonymous_code
  delete next.phoneCode
  delete next.getPhoneNumberCode
  delete next.encryptedData
  delete next.iv
  return next
}

const tryServeFile = async (response, root, requestPath, options = {}) => {
  let relative
  try {
    relative = decodeURIComponent(requestPath).replace(/^\/+/, '')
  } catch (error) {
    throw new HttpError(400, '请求路径编码错误')
  }
  const resolvedRoot = path.resolve(root)
  const filePath = path.resolve(resolvedRoot, relative || 'index.html')
  const relativePath = path.relative(resolvedRoot, filePath)
  if (
    path.isAbsolute(relativePath)
    || relativePath === '..'
    || relativePath.startsWith(`..${path.sep}`)
  ) {
    sendJson(response, { code: 403, message: 'Forbidden' }, 403)
    return true
  }

  let stat
  try {
    stat = await fs.stat(filePath)
  } catch (error) {
    if (error && (error.code === 'ENOENT' || error.code === 'ENOTDIR')) {
      return false
    }
    throw error
  }

  if (stat.isDirectory()) {
    return tryServeFile(response, root, path.join(relative, 'index.html'), options)
  }

  const ext = path.extname(filePath).toLowerCase()
  const etag = buildFileEtag(stat)
  const headers = {
    'Content-Type': mimeTypes[ext] || 'application/octet-stream',
    'Cache-Control': cacheControlForStaticFile(filePath),
    ETag: etag,
    'Last-Modified': stat.mtime.toUTCString(),
    'Content-Length': stat.size
  }
  if (requestCacheValidatorMatches(options.request, etag, stat)) {
    send(response, 304, '', headers)
    return true
  }
  if ((options.request || {}).method === 'HEAD') {
    send(response, 200, '', headers)
    return true
  }

  const content = await fs.readFile(filePath)
  send(response, 200, content, headers)
  return true
}

const serveFile = async (response, root, requestPath, options = {}) => {
  const served = await tryServeFile(response, root, requestPath, options)
  if (!served) {
    sendJson(response, { code: 404, message: 'Not found' }, 404)
  }
}

const withQrcodeApi = resultPage => ({
  ...resultPage,
  poster: {
    ...((resultPage || {}).poster || {}),
    qrcodeApi: ((resultPage || {}).poster || {}).qrcodeApi
      || `${PUBLIC_BASE_URL}/api/miniapp/poster-qrcode`
  }
})

const INVALID_REWARD_RECORD_STATUSES = new Set(['无效', '已删除', '取消'])
const REWARD_CLAIM_STATUSES = ['待发放', '已发放', '无法发放']

const rewardParticipantKey = (item = {}) => {
  if (item.participantKey) return String(item.participantKey)
  if (item.userId) return `user:${item.userId}`
  if (item.openid) return `openid:${item.openid}`
  if (item.boundPhone || item.phone) return `phone:${item.boundPhone || item.phone}`
  const fallback = item.testRecordId || item.recordId || item.id
  return fallback ? `record:${fallback}` : ''
}

const buildRewardClaims = (config = {}) => {
  const settings = (((config || {}).quiz || {}).limitedReward) || {}
  const rawTotal = Number(settings.totalQuota)
  const totalQuota = Number.isFinite(rawTotal) && rawTotal >= 0
    ? Math.floor(rawTotal)
    : 200
  const management = (config || {}).adminManagement || {}
  const users = Array.isArray(management.users) ? management.users : []
  const existing = Array.isArray(management.rewardClaims) ? management.rewardClaims : []
  const claims = []
  const claimedKeys = new Set()

  existing.forEach((item) => {
    const participantKey = rewardParticipantKey(item)
    if (!participantKey || claimedKeys.has(participantKey)) return
    claimedKeys.add(participantKey)
    claims.push({
      ...item,
      participantKey,
      status: REWARD_CLAIM_STATUSES.includes(item.status) ? item.status : '待发放'
    })
  })

  const records = (Array.isArray(management.testRecords) ? management.testRecords : [])
    .filter(item => item && !INVALID_REWARD_RECORD_STATUSES.has(String(item.status || '').trim()))
    .sort((a, b) => String(a.createdAt || a.finishedAt || a.time || '')
      .localeCompare(String(b.createdAt || b.finishedAt || b.time || '')))

  records.forEach((record) => {
    if (claims.length >= totalQuota) return
    const participantKey = rewardParticipantKey(record)
    if (!participantKey || claimedKeys.has(participantKey)) return
    const recordPhone = record.boundPhone || record.phone || ''
    const user = users.find(candidate => (
      (record.userId && candidate.id === record.userId)
      || (record.openid && candidate.openid === record.openid)
      || (recordPhone && (candidate.boundPhone === recordPhone || candidate.phone === recordPhone))
    )) || {}
    const result = record.result && typeof record.result === 'object' ? record.result : {}
    const rawMatch = Number(
      record.matchPercent ?? record.match ?? result.matchPercent ?? result.match
      ?? result.score ?? record.score ?? 0
    )
    claimedKeys.add(participantKey)
    claims.push({
      id: `claim-${record.id || record.recordId || Date.now()}`,
      participantKey,
      testRecordId: record.id || record.recordId || '',
      userId: record.userId || user.id || '',
      openid: record.openid || user.openid || '',
      nickname: record.nickname || user.nickname || '',
      phone: recordPhone || user.boundPhone || user.phone || '',
      identityName: record.identityName || record.identity || result.title || result.name || user.identity || '-',
      matchPercent: Number.isFinite(rawMatch) ? Math.max(0, Math.min(100, rawMatch)) : 0,
      claimedAt: record.createdAt || record.finishedAt || record.time || formatDateTime(),
      rewardName: settings.rewardName || settings.title || '大明限定周边',
      status: '待发放',
      handler: '',
      remark: '',
      processedAt: ''
    })
  })

  return claims
}

const syncRewardClaimsDraft = (draft) => {
  const management = draft.adminManagement || {}
  draft.adminManagement = { ...management, rewardClaims: buildRewardClaims(draft) }
  return draft
}

const getLimitedRewardState = (config = {}) => {
  const settings = (((config || {}).quiz || {}).limitedReward) || {}
  const rawTotal = Number(settings.totalQuota)
  const totalQuota = Number.isFinite(rawTotal) && rawTotal >= 0
    ? Math.floor(rawTotal)
    : 200
  const claimedCount = Math.min(totalQuota, buildRewardClaims(config).length)
  const remainingCount = Math.max(0, totalQuota - claimedCount)

  return {
    ...settings,
    totalQuota,
    claimedCount,
    remainingCount,
    visible: settings.enabled !== false && remainingCount > 0
  }
}

const getLimitedRewardStateForResponse = async (config = {}) => {
  const fallback = getLimitedRewardState(config)
  if (!businessStore.isAvailable) return fallback
  const summary = await businessStore.rewardSummary(config)
  return {
    ...fallback,
    ...summary,
    visible: (((config.quiz || {}).limitedReward || {}).enabled !== false) && summary.remainingCount > 0
  }
}

const PARTICIPANT_TEXT_SUFFIX = '人已参与'
const INVALID_PARTICIPANT_RECORD_STATUSES = new Set(['无效', '已删除', '取消', 'deleted', 'abandoned'])

const normalizeParticipantCount = value => {
  const count = Number(value)
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}

const formatParticipantCount = value => {
  const count = normalizeParticipantCount(value)
  if (count >= 10000) {
    const wan = count / 10000
    const text = (wan >= 100 ? Math.round(wan) : Number(wan.toFixed(1))).toString()
    return `${text}w`
  }
  return String(count)
}

const getFallbackParticipantCount = (config = {}) => (
  (((config.adminManagement || {}).testRecords) || [])
    .filter(item => item && !INVALID_PARTICIPANT_RECORD_STATUSES.has(String(item.status || '').trim()))
    .length
)

const getActualParticipantCount = async (config = {}) => {
  if (businessStore.isAvailable) {
    try {
      return normalizeParticipantCount(await businessStore.completedQuizRunCount())
    } catch (error) {
      console.warn('读取真实参与数失败，使用配置记录兜底', error)
    }
  }
  return getFallbackParticipantCount(config)
}

const withParticipantAudience = async (quiz = {}, fullConfig = {}) => {
  const landing = { ...((quiz || {}).landing || {}) }
  const virtualParticipantCount = normalizeParticipantCount(
    landing.virtualParticipantCount
    ?? landing.participantBaseCount
    ?? landing.baseParticipantCount
  )
  const actualParticipantCount = await getActualParticipantCount(fullConfig)
  const totalParticipantCount = virtualParticipantCount + actualParticipantCount
  const participantTextSuffix = String(landing.participantTextSuffix || PARTICIPANT_TEXT_SUFFIX).trim() || PARTICIPANT_TEXT_SUFFIX

  return {
    ...(quiz || {}),
    landing: {
      ...landing,
      virtualParticipantCount,
      actualParticipantCount,
      totalParticipantCount,
      participantTextSuffix,
      audienceText: `${formatParticipantCount(totalParticipantCount)}${participantTextSuffix}`
    }
  }
}

const quizConfigForResponse = async (config = {}) => withParticipantAudience(config.quiz || {}, config)

const quizConfigForStorage = value => {
  const quiz = clone(value || {})
  quiz.landing = {
    ...((quiz || {}).landing || {}),
    virtualParticipantCount: normalizeParticipantCount(
      (((quiz || {}).landing || {}).virtualParticipantCount)
      ?? (((quiz || {}).landing || {}).participantBaseCount)
      ?? (((quiz || {}).landing || {}).baseParticipantCount)
    ),
    participantTextSuffix: String((((quiz || {}).landing || {}).participantTextSuffix) || PARTICIPANT_TEXT_SUFFIX).trim() || PARTICIPANT_TEXT_SUFFIX
  }
  delete quiz.landing.actualParticipantCount
  delete quiz.landing.totalParticipantCount
  delete quiz.landing.audienceText
  return quiz
}

const inviteRewardParticipantKey = clientId => `invite-reward:${clientId}`

const inviteRewardClaimId = clientId => {
  const hash = crypto.createHash('sha1').update(String(clientId || '')).digest('hex').slice(0, 16)
  return `claim-invite-${hash}`
}

const firstCompletedInvite = records => (Array.isArray(records) ? records : [])
  .find(item => item && item.completed && item.source !== 'poster-save-test')

const ensureInviteRewardClaim = async clientId => {
  const ownerId = String(clientId || '').trim()
  if (!ownerId) return { config: await store.read(), claim: null }

  const completedInvite = firstCompletedInvite(await analyticsStore.inviteRecords(ownerId))
  if (!completedInvite) return { config: await store.read(), claim: null }

  const participantKey = inviteRewardParticipantKey(ownerId)
  const claimId = inviteRewardClaimId(ownerId)
  const saved = await store.update((draft) => {
    syncRewardClaimsDraft(draft)
    const settings = (((draft || {}).quiz || {}).limitedReward) || {}
    if (settings.enabled === false) return draft

    const rawTotal = Number(settings.totalQuota)
    const totalQuota = Number.isFinite(rawTotal) && rawTotal >= 0
      ? Math.floor(rawTotal)
      : 200
    const management = draft.adminManagement || {}
    const claims = Array.isArray(management.rewardClaims)
      ? management.rewardClaims.slice()
      : []
    const existingIndex = claims.findIndex(item => item.participantKey === participantKey)

    if (existingIndex >= 0) {
      claims[existingIndex] = {
        ...claims[existingIndex],
        source: claims[existingIndex].source || 'invite-completion',
        inviteId: claims[existingIndex].inviteId || completedInvite.inviteId || '',
        friendClientId: claims[existingIndex].friendClientId || completedInvite.clientId || '',
        friendNickname: claims[existingIndex].friendNickname || completedInvite.nickname || '微信好友',
        friendAvatar: claims[existingIndex].friendAvatar || completedInvite.avatar || '',
        friendCompletedAt: claims[existingIndex].friendCompletedAt || completedInvite.invitedAt || ''
      }
    } else if (claims.length < totalQuota) {
      claims.unshift({
        id: claimId,
        participantKey,
        testRecordId: '',
        userId: ownerId,
        openid: '',
        nickname: '邀请用户',
        phone: '',
        identityName: '邀请好友完成测试',
        matchPercent: 0,
        claimedAt: formatDateTime(),
        rewardName: settings.rewardName || settings.title || '大明限定周边',
        status: '待发放',
        handler: '',
        remark: '好友完成身份测试后自动获得限量周边领取资格',
        processedAt: '',
        source: 'invite-completion',
        inviteId: completedInvite.inviteId || '',
        friendClientId: completedInvite.clientId || '',
        friendNickname: completedInvite.nickname || '微信好友',
        friendAvatar: completedInvite.avatar || '',
        friendCompletedAt: completedInvite.invitedAt || '',
        popupStatus: 'pending',
        popupCreatedAt: formatDateTime(),
        popupClaimedAt: ''
      })
    }

    draft.adminManagement = { ...management, rewardClaims: claims }
    return draft
  })

  const claim = (((saved.adminManagement || {}).rewardClaims) || [])
    .find(item => item.participantKey === participantKey) || null
  return { config: saved, claim }
}

const getRewardPopupPayload = (config = {}, claim = null, benefitOverride = null) => {
  if (!claim || claim.popupClaimedAt || claim.popupStatus === 'claimed') {
    return { visible: false }
  }
  const benefit = benefitOverride || getLimitedRewardState(config)
  return {
    visible: true,
    claim: {
      id: claim.id,
      title: '恭喜你！',
      subtitle: '你邀请的好友已完成身份测试',
      friendNickname: claim.friendNickname || '微信好友',
      friendAvatar: claim.friendAvatar || '',
      friendDesc: '刚刚完成了大明身份测试',
      rewardLead: '你获得了',
      rewardTitle: '限量周边领取资格',
      rewardName: claim.rewardName || benefit.title || '大明限定周边',
      rewardImage: benefit.rewardImage || '',
      remainingText: benefit.remainingCount > 0
        ? `剩余 ${benefit.remainingCount} ${benefit.unit || '份'}`
        : (benefit.soldOutText || '数量有限，先到先得'),
      buttonText: '立即领取周边',
      laterText: '稍后再说'
    }
  }
}

const publicAtlasItems = (details = {}) => Object.values(details || {})
  .filter(item => item && !item.deleted)
  .map(item => {
    const topSection = item.topSection || {}
    const tags = Array.isArray(topSection.tags) ? topSection.tags : []
    const images = Array.isArray(topSection.images) ? topSection.images : []
    const categoryKey = item.categoryKey || item.group || ''
    return {
      id: item.id,
      displayName: item.name || topSection.title || item.id,
      typeLabel: topSection.subtitle || tags[0] || '',
      ribbon: tags[0] || '',
      modeKey: item.modeKey || '',
      categoryKey,
      group: categoryKey,
      image: images[0] || '',
      visualClass: item.visualClass || ''
    }
  })

const publicAtlasConfig = (atlas = {}, details = {}) => ({
  ...clone(atlas || {}),
  modeFilters: (Array.isArray(atlas.modeFilters) ? atlas.modeFilters : [])
    .filter(item => item && item.key)
    .map(item => ({
      key: item.key,
      label: item.label || item.key,
      range: item.range || ''
    })),
  categoryFilters: (Array.isArray(atlas.categoryFilters) ? atlas.categoryFilters : [])
    .filter(item => item && item.key)
    .map(item => ({
      key: item.key,
      label: item.label || item.key,
      ...(item.parentKey ? { parentKey: item.parentKey } : {})
    })),
  items: publicAtlasItems(details)
})

const firstLegacyDetailPageImages = (details = {}) => (
  Object.values(details || {})
    .map(item => (
      item
      && item.pageImages
      && typeof item.pageImages === 'object'
      && !Array.isArray(item.pageImages)
        ? item.pageImages
        : {}
    ))
    .find(pageImages => Object.keys(pageImages).length) || {}
)

const globalDetailPageImages = (config = {}) => {
  const configured = (
    config.atlas
    && config.atlas.detailPageImages
    && typeof config.atlas.detailPageImages === 'object'
    && !Array.isArray(config.atlas.detailPageImages)
  )
    ? config.atlas.detailPageImages
    : {}

  return Object.keys(configured).length
    ? configured
    : firstLegacyDetailPageImages(config.details)
}

const handleMiniappApi = async ({ request, response, url }) => {
  const config = await store.read()

  if (url.pathname.startsWith('/api/miniapp/tryon/')) {
    const costumeId = String(url.searchParams.get('costumeId') || '').slice(0, 120)
    const garment = resolveGarment(config, costumeId, cosStorage.publicBaseUrl)
    const privateHeaders = { 'Cache-Control': 'private, no-store' }
    if (request.method === 'GET' && url.pathname === '/api/miniapp/tryon/config') {
      const enabled = tryOnService.enabled && Boolean(garment)
      sendJson(response, { code: 0, data: {
        enabled, message: enabled ? '' : !tryOnService.enabled
          ? '试穿服务准备中，请稍后再来' : '这套服饰的试穿素材还在准备中'
      } }, 200, privateHeaders)
      return true
    }
    if (request.method === 'POST' && url.pathname === '/api/miniapp/tryon/jobs') {
      if (!tryOnService.enabled) throw new HttpError(503, '试穿服务准备中，请稍后再来')
      if (!garment) throw new HttpError(400, '这套服饰的试穿素材还在准备中')
      if (request.headers['x-tryon-consent'] !== 'true') throw new HttpError(400, '请确认照片使用授权')
      const platform = request.headers['x-miniapp-platform']
      if (!['wechat', 'douyin'].includes(platform)) throw new HttpError(400, '平台参数无效')
      const loginCode = String(request.headers['x-tryon-login-code'] || '')
      if (!loginCode || loginCode.length > 512) throw new HttpError(401, '请重新登录后再试')
      let session
      try {
        session = await (platform === 'douyin' ? douyinCode2Session : wechatCode2Session)({
          ...(platform === 'douyin' ? getDouyinCredentials(config) : getWechatCredentials(config)), loginCode
        })
      } catch (error) { throw new HttpError(401, '平台登录验证失败，请重新进入小程序') }
      const bytes = await readBody(request, 5 * 1024 * 1024)
      const job = await tryOnService.create({
        owner: `${platform}:${session.openid}`, costumeId, garment, bytes, consent: true
      })
      sendJson(response, { code: 0, data: job }, 202, privateHeaders)
      return true
    }
    const match = url.pathname.match(/^\/api\/miniapp\/tryon\/jobs\/([a-f0-9-]{36})$/)
    if (match && ['GET', 'DELETE'].includes(request.method)) {
      const token = String(request.headers['x-tryon-token'] || '')
      const result = request.method === 'GET'
        ? await tryOnService.get(match[1], token) : await tryOnService.remove(match[1], token)
      sendJson(response, { code: 0, data: result }, 200, privateHeaders)
      return true
    }
  }

  if (request.method === 'POST' && url.pathname === '/api/miniapp/analytics/events') {
    const payload = await readJson(request)
    const result = await analyticsStore.append(
      Array.isArray(payload.events) ? payload.events : (payload.event || payload),
      requestIp(request)
    )
    sendJson(response, { code: 0, data: result })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/reward-popup') {
    const clientId = String(url.searchParams.get('clientId') || '').trim()
    if (!clientId) {
      sendJson(response, { code: 400, message: '缺少用户标识' }, 400)
      return true
    }
    if (businessStore.isAvailable) {
      const completedInvite = firstCompletedInvite(await analyticsStore.inviteRecords(clientId))
      const claim = completedInvite
        ? await businessStore.ensureInviteRewardClaim(clientId, completedInvite, config)
        : null
      const summary = await businessStore.rewardSummary(config)
      const benefit = {
        ...getLimitedRewardState(config),
        ...summary,
        visible: (((config.quiz || {}).limitedReward || {}).enabled !== false) && summary.remainingCount > 0
      }
      sendJson(response, { code: 0, data: getRewardPopupPayload(config, claim, benefit) })
      return true
    }
    const { config: savedConfig, claim } = await ensureInviteRewardClaim(clientId)
    sendJson(response, { code: 0, data: getRewardPopupPayload(savedConfig, claim) })
    return true
  }

  const rewardPopupClaimMatch = url.pathname.match(/^\/api\/miniapp\/reward-popup\/([^/]+)\/claim$/)
  if (rewardPopupClaimMatch && request.method === 'POST') {
    const id = decodeURIComponent(rewardPopupClaimMatch[1])
    const payload = await readJson(request)
    if (businessStore.isAvailable) {
      const claim = await businessStore.claimRewardPopup(id, payload)
      if (!claim) {
        sendJson(response, { code: 404, message: '领取记录不存在' }, 404)
        return true
      }
      sendJson(response, { code: 0, data: { claim } })
      return true
    }
    const clientId = String(payload.clientId || '').trim()
    const submittedAt = formatDateTime()
    const regionArray = Array.isArray(payload.regionArray)
      ? payload.regionArray.map(item => String(item || '').trim()).filter(Boolean).slice(0, 3)
      : []
    const shippingInfo = {
      recipientName: String(payload.recipientName || payload.receiver || '').trim().slice(0, 80),
      phone: String(payload.phone || '').trim().slice(0, 30),
      region: String(payload.region || regionArray.join(' ')).trim().slice(0, 120),
      regionArray,
      address: String(payload.address || payload.detailAddress || '').trim().slice(0, 240),
      remark: String(payload.remark || '').trim().slice(0, 300)
    }
    const hasShippingInfo = Boolean(
      shippingInfo.recipientName
      || shippingInfo.phone
      || shippingInfo.region
      || shippingInfo.address
      || shippingInfo.remark
    )
    const saved = await store.update((draft) => {
      const management = draft.adminManagement || {}
      const claims = Array.isArray(management.rewardClaims)
        ? management.rewardClaims.slice()
        : []
      const index = claims.findIndex(item => (
        item.id === id
        && (!clientId || item.participantKey === inviteRewardParticipantKey(clientId))
      ))
      if (index >= 0) {
        const nextShippingInfo = hasShippingInfo
          ? {
              ...((claims[index] || {}).shippingInfo || {}),
              ...shippingInfo,
              submittedAt
            }
          : ((claims[index] || {}).shippingInfo || {})
        claims[index] = {
          ...claims[index],
          recipientName: shippingInfo.recipientName || claims[index].recipientName || '',
          phone: shippingInfo.phone || claims[index].phone || '',
          shippingRegion: shippingInfo.region || claims[index].shippingRegion || '',
          shippingAddress: shippingInfo.address || claims[index].shippingAddress || '',
          shippingRemark: shippingInfo.remark || claims[index].shippingRemark || '',
          shippingInfo: nextShippingInfo,
          popupStatus: 'claimed',
          popupClaimedAt: claims[index].popupClaimedAt || submittedAt,
          claimedAt: claims[index].claimedAt || submittedAt
        }
      }
      draft.adminManagement = { ...management, rewardClaims: claims }
      return draft
    })
    const claim = (((saved.adminManagement || {}).rewardClaims) || []).find(item => item.id === id)
    if (!claim) {
      sendJson(response, { code: 404, message: '领取记录不存在' }, 404)
      return true
    }
    sendJson(response, { code: 0, data: { claim: claim || null } })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/invite-records') {
    const inviterId = String(url.searchParams.get('inviterId') || '').trim()
    if (!inviterId) {
      sendJson(response, { code: 400, message: '缺少邀请人标识' }, 400)
      return true
    }
    sendJson(response, {
      code: 0,
      data: {
        records: await analyticsStore.inviteRecords(inviterId)
      }
    })
    return true
  }

  if (request.method === 'POST' && url.pathname === '/api/miniapp/profile-avatar') {
    const { baseName } = safeUploadNameParts(url.searchParams.get('filename') || 'avatar')
    const bytes = await readBody(request, 5 * 1024 * 1024)
    const detectedType = detectImageType(bytes)
    if (!detectedType) throw new HttpError(400, '文件内容不是有效的图片格式')
    const ext = detectedType === 'jpeg' ? '.jpg' : `.${detectedType}`
    validateImageUpload({ bytes, extension: ext })

    const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${baseName}${ext}`
    const upload = await saveUploadFile({ folder: 'profile/avatar', filename, bytes })
    sendJson(response, {
      code: 0,
      data: {
        url: upload.url,
        path: upload.path,
        size: upload.size,
        originalSize: upload.originalSize,
        optimized: upload.optimized
      }
    })
    return true
  }

  if (request.method === 'POST' && url.pathname === '/api/miniapp/feedback-upload') {
    const { baseName, ext } = safeUploadNameParts(url.searchParams.get('filename') || 'feedback.jpg')
    const bytes = await readBody(request, 8 * 1024 * 1024)
    validateImageUpload({ bytes, extension: ext })

    const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${baseName}${ext}`
    const upload = await saveUploadFile({ folder: 'feedback', filename, bytes })
    sendJson(response, {
      code: 0,
      data: {
        url: upload.url,
        path: upload.path,
        size: upload.size,
        originalSize: upload.originalSize,
        optimized: upload.optimized
      }
    })
    return true
  }

  if (request.method === 'POST' && url.pathname === '/api/miniapp/feedbacks') {
    const payload = await readJson(request)
    const platform = normalizeMiniappPlatform(payload)
    const defaultSource = defaultSourceForPlatform(platform)
    const content = String(payload.content || '').trim().slice(0, 500)
    if (!content) {
      sendJson(response, { code: 400, message: '请填写反馈内容' }, 400)
      return true
    }

    const type = feedbackTypes.includes(payload.type) ? payload.type : '其他'
    const createdAt = formatDateTime()
    const record = {
      id: `fb-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      userId: String(payload.userId || payload.id || payload.openid || payload.clientId || ''),
      openid: String(payload.openid || ''),
      platform,
      nickname: String(payload.nickname || payload.name || ''),
      phone: String(payload.phone || payload.boundPhone || ''),
      type,
      content,
      images: (Array.isArray(payload.images) ? payload.images : []).filter(Boolean).slice(0, 3),
      contact: String(payload.contact || '').trim().slice(0, 100),
      status: '待处理',
      reply: '',
      handler: '',
      createdAt,
      updatedAt: createdAt,
      source: payload.source || defaultSource,
      ip: request.socket.remoteAddress || ''
    }

    if (businessStore.isAvailable) {
      const savedRecord = await businessStore.createFeedback(payload, request.socket.remoteAddress || '')
      sendJson(response, { code: 0, data: savedRecord || record })
      return true
    }

    const saved = await store.update((draft) => {
      const management = draft.adminManagement || {}
      const feedbacks = Array.isArray(management.feedbacks) ? management.feedbacks : []
      feedbacks.unshift(record)
      draft.adminManagement = {
        ...management,
        feedbacks: feedbacks.slice(0, 1000)
      }
      return draft
    })
    const savedRecord = ((saved.adminManagement || {}).feedbacks || []).find(item => item.id === record.id)
    sendJson(response, { code: 0, data: savedRecord || record })
    return true
  }

  if (request.method === 'POST' && url.pathname === '/api/miniapp/users/login') {
    const payload = await normalizeMiniappAuthPayload(await readJson(request), config)
    if (businessStore.isAvailable) {
      const syncedUser = await businessStore.upsertUser(payload)
      sendJson(response, { code: 0, data: syncedUser || {} })
      return true
    }
    const payloadPhone = payload.boundPhone || payload.phone || ''
    const payloadOpenid = payload.openid || ''
    const payloadUnionid = payload.unionid || ''
    const payloadPlatform = normalizeMiniappPlatform(payload)
    const defaultSource = defaultSourceForPlatform(payloadPlatform)
    const userId = payload.id
      || (payloadOpenid ? `${payloadPlatform}:${payloadOpenid}` : '')
      || (payloadPhone ? `${payloadPlatform}:${payloadPhone}` : '')
      || `u-${Date.now()}`

    const saved = await store.update((draft) => {
      const management = draft.adminManagement || {}
      const users = Array.isArray(management.users) ? management.users : []
      const userIndex = users.findIndex(user => sameMiniappUserIdentity({
        user,
        userId,
        openid: payloadOpenid,
        phone: payloadPhone,
        platform: payloadPlatform
      }))
      const current = userIndex >= 0 ? users[userIndex] : {}
      const nextUser = {
        ...current,
        id: current.id || userId,
        platform: payloadPlatform,
        openid: payloadOpenid || current.openid || '',
        nickname: payload.nickname || payload.name || current.nickname || '',
        phone: payloadPhone || current.phone || '',
        boundPhone: payloadPhone || current.boundPhone || current.phone || '',
        registeredAt: current.registeredAt || payload.registeredAt || payload.registerTime || formatDate(),
        favoriteCount: Number(payload.favoriteCount ?? current.favoriteCount ?? 0),
        quizCount: Number(payload.quizCount ?? payload.testCount ?? current.quizCount ?? 0),
        status: current.status || payload.status || '正常',
        lastActive: payload.lastActive || payload.lastActiveAt || formatDateTime(),
        identity: payload.identity || current.identity || '',
        role: current.role || payload.role || '普通用户',
        avatar: payload.avatar || current.avatar || '',
        signature: payload.signature || current.signature || '',
        unionid: payloadUnionid || current.unionid || '',
        authSource: payload.authSource || current.authSource || payloadPlatform,
        wechatAuthorizedAt: payload.wechatAuthorizedAt || current.wechatAuthorizedAt || '',
        douyinAuthorizedAt: payload.douyinAuthorizedAt || current.douyinAuthorizedAt || '',
        phoneAuthorizedAt: payload.phoneAuthorizedAt || current.phoneAuthorizedAt || '',
        profileCompletedAt: payload.profileCompletedAt || current.profileCompletedAt || '',
        phoneCountryCode: payload.phoneCountryCode || current.phoneCountryCode || '',
        source: payload.source || current.source || defaultSource,
        remark: payload.remark || current.remark || ''
      }

      if (userIndex >= 0) {
        users[userIndex] = nextUser
      } else {
        users.unshift(nextUser)
      }

      draft.adminManagement = {
        ...management,
        users,
        analytics: {
          ...((management || {}).analytics || {}),
          todayUsers: users.length
        }
      }
      return draft
    })

    const syncedUser = (saved.adminManagement.users || []).find(user => sameMiniappUserIdentity({
      user,
      userId,
      openid: payloadOpenid,
      phone: payloadPhone,
      platform: payloadPlatform
    }))
    sendJson(response, { code: 0, data: syncedUser || {} })
    return true
  }

  if (request.method === 'POST' && url.pathname === '/api/miniapp/test-records') {
    const payload = await readJson(request)
    if (businessStore.isAvailable) {
      const syncedRecord = await businessStore.saveTestRecord(payload, config)
      sendJson(response, { code: 0, data: syncedRecord || {} })
      return true
    }
    const payloadPlatform = normalizeMiniappPlatform(payload)
    const defaultSource = defaultSourceForPlatform(payloadPlatform)
    const payloadPhone = payload.boundPhone || payload.phone || ''
    const payloadOpenid = payload.openid || ''
    const payloadUnionid = payload.unionid || ''
    const userId = payload.userId
      || payload.id
      || (payloadOpenid ? `${payloadPlatform}:${payloadOpenid}` : '')
      || (payloadPhone ? `${payloadPlatform}:${payloadPhone}` : '')
      || `u-${Date.now()}`
    const createdAt = payload.createdAt || payload.finishedAt || payload.time || formatDateTime()
    const recordId = payload.recordId || `tr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`
    const answers = Array.isArray(payload.answers) ? payload.answers : []
    const payloadResult = payload.result || {}
    const identityName = payload.identityName
      || payload.identity
      || payload.resultName
      || (payloadResult && typeof payloadResult === 'object' ? (payloadResult.title || payloadResult.name) : '')
      || ''
    const identityType = payload.identityType || payload.type || payload.resultType || ''
    const duration = Number(payload.duration || payload.durationSeconds || 0)

    const saved = await store.update((draft) => {
      const management = draft.adminManagement || {}
      const users = Array.isArray(management.users) ? management.users : []
      const records = Array.isArray(management.testRecords) ? management.testRecords : []
      const record = {
        id: recordId,
        userId,
        openid: payloadOpenid,
        platform: payloadPlatform,
        nickname: payload.nickname || payload.name || '',
        phone: payloadPhone,
        boundPhone: payloadPhone,
        identityName,
        identityType,
        score: Number(payload.score ?? answers.length),
        answerCount: Number(payload.answerCount ?? answers.length),
        duration,
        durationText: payload.durationText || (duration ? `${duration}秒` : ''),
        status: payload.status || '有效',
        createdAt,
        source: payload.source || defaultSource,
        answers,
        result: payloadResult,
        remark: payload.remark || ''
      }

      const recordIndex = records.findIndex(item => item.id === recordId)
      if (recordIndex >= 0) {
        records[recordIndex] = { ...records[recordIndex], ...record }
      } else {
        records.unshift(record)
      }

      const userIndex = users.findIndex(user => sameMiniappUserIdentity({
        user,
        userId,
        openid: payloadOpenid,
        phone: payloadPhone,
        platform: payloadPlatform
      }))
      const current = userIndex >= 0 ? users[userIndex] : {}
      const userRecordCount = records.filter(item => (
        item.userId === (current.id || userId)
        || (payloadOpenid && item.openid === payloadOpenid && normalizeMiniappPlatform(item) === payloadPlatform)
        || (payloadPhone && normalizeMiniappPlatform(item) === payloadPlatform && (item.boundPhone === payloadPhone || item.phone === payloadPhone))
      )).length
      const nextUser = {
        ...current,
        id: current.id || userId,
        platform: payloadPlatform,
        openid: payloadOpenid || current.openid || '',
        nickname: payload.nickname || payload.name || current.nickname || '',
        phone: payloadPhone || current.phone || '',
        boundPhone: payloadPhone || current.boundPhone || current.phone || '',
        registeredAt: current.registeredAt || payload.registeredAt || payload.registerTime || formatDate(),
        favoriteCount: Number(payload.favoriteCount ?? current.favoriteCount ?? 0),
        quizCount: Number(payload.quizCount ?? payload.testCount ?? userRecordCount),
        status: current.status || payload.status || '正常',
        lastActive: createdAt,
        identity: identityName || current.identity || '',
        role: current.role || payload.role || '普通用户',
        avatar: payload.avatar || current.avatar || '',
        signature: payload.signature || current.signature || '',
        unionid: payloadUnionid || current.unionid || '',
        authSource: payload.authSource || current.authSource || payloadPlatform,
        wechatAuthorizedAt: payload.wechatAuthorizedAt || current.wechatAuthorizedAt || '',
        douyinAuthorizedAt: payload.douyinAuthorizedAt || current.douyinAuthorizedAt || '',
        phoneAuthorizedAt: payload.phoneAuthorizedAt || current.phoneAuthorizedAt || '',
        profileCompletedAt: payload.profileCompletedAt || current.profileCompletedAt || '',
        phoneCountryCode: payload.phoneCountryCode || current.phoneCountryCode || '',
        source: payload.source || current.source || defaultSource,
        remark: payload.remark || current.remark || ''
      }

      if (userIndex >= 0) {
        users[userIndex] = nextUser
      } else {
        users.unshift(nextUser)
      }

      draft.adminManagement = {
        ...management,
        users,
        testRecords: records,
        analytics: {
          ...((management || {}).analytics || {}),
          todayUsers: users.length,
          quizCompletions: records.length
        }
      }
      return syncRewardClaimsDraft(draft)
    })

    const syncedRecord = (saved.adminManagement.testRecords || []).find(record => record.id === recordId)
    sendJson(response, { code: 0, data: syncedRecord || {} })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/test-records') {
    const userId = url.searchParams.get('userId') || ''
    const openid = url.searchParams.get('openid') || ''
    const phone = url.searchParams.get('phone') || ''
    const platformParam = url.searchParams.get('platform') || ''
    const platform = platformParam ? normalizeMiniappPlatform({ platform: platformParam }) : ''
    if (!userId && !openid && !phone) {
      sendJson(response, { code: 400, message: '缺少用户标识' }, 400)
      return true
    }
    if (businessStore.isAvailable) {
      const records = await businessStore.listTestRecords({ userId, openid, phone, platform })
      sendJson(response, { code: 0, data: records })
      return true
    }
    const records = ((config.adminManagement || {}).testRecords || []).filter(item => {
      if (platform && normalizeMiniappPlatform(item) !== platform) return false
      return (
        (userId && item.userId === userId)
        || (openid && item.openid === openid)
        || (phone && (item.boundPhone === phone || item.phone === phone))
      )
    })
    sendJson(response, { code: 0, data: records })
    return true
  }

  if (request.method === 'DELETE' && url.pathname === '/api/miniapp/test-records') {
    const userId = url.searchParams.get('userId') || ''
    const openid = url.searchParams.get('openid') || ''
    const phone = url.searchParams.get('phone') || ''
    const platformParam = url.searchParams.get('platform') || ''
    const platform = platformParam ? normalizeMiniappPlatform({ platform: platformParam }) : ''

    if (!userId && !openid && !phone) {
      sendJson(response, { code: 400, message: '缺少用户标识' }, 400)
      return true
    }

    if (businessStore.isAvailable) {
      const records = await businessStore.deleteTestRecords({ userId, openid, phone, platform })
      sendJson(response, { code: 0, data: { records } })
      return true
    }

    const saved = await store.update((draft) => {
      const management = draft.adminManagement || {}
      const records = Array.isArray(management.testRecords) ? management.testRecords : []
      const nextRecords = records.filter(item => !(
        (!platform || normalizeMiniappPlatform(item) === platform) && (
        (userId && item.userId === userId)
        || (openid && item.openid === openid)
        || (phone && (item.boundPhone === phone || item.phone === phone))
        )
      ))
      draft.adminManagement = {
        ...management,
        testRecords: nextRecords,
        analytics: {
          ...((management || {}).analytics || {}),
          quizCompletions: nextRecords.length
        }
      }
      return syncRewardClaimsDraft(draft)
    })

    sendJson(response, {
      code: 0,
      data: {
        records: (saved.adminManagement || {}).testRecords || []
      }
    })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/atlas-config') {
    sendCacheableJson(request, response, { code: 0, data: await withResponseAssetVariants(publicAtlasConfig(config.atlas, config.details)) })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/quiz-config') {
    const quizConfig = await quizConfigForResponse(config)
    const limitedReward = await getLimitedRewardStateForResponse(config)
    if (url.searchParams.get('scope') === 'landing') {
      sendCacheableJson(request, response, {
        code: 0,
        data: await withResponseAssetVariants({
          landing: quizConfig.landing || {},
          limitedReward
        })
      })
      return true
    }

    sendCacheableJson(request, response, {
      code: 0,
      data: await withResponseAssetVariants({
        ...quizConfig,
        limitedReward
      })
    })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/login-config') {
    sendCacheableJson(request, response, { code: 0, data: await withResponseAssetVariants(config.login || {}) })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/mine-config') {
    sendCacheableJson(request, response, { code: 0, data: await withResponseAssetVariants(config.mine || {}) })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/legal-config') {
    const type = url.searchParams.get('type') || 'agreement'
    const legal = config.legal || {}
    sendCacheableJson(request, response, { code: 0, data: legal[type] || legal.agreement || {} })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/detail-config') {
    const id = url.searchParams.get('id') || 'mamian'
    const detail = (config.details[id] && !config.details[id].deleted)
      ? config.details[id]
      : { id, topSection: {}, pageImages: {} }
    sendCacheableJson(request, response, {
      code: 0,
      data: await withResponseAssetVariants({
        ...detail,
        pageImages: globalDetailPageImages(config)
      })
    })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/result-config') {
    const type = url.searchParams.get('type') || 'elegant'
    const profile = config.results.profiles[type] || { type, result: {} }
    sendCacheableJson(request, response, {
      code: 0,
      data: await withResponseAssetVariants({
        resultPage: withQrcodeApi(config.results.resultPage || {}),
        profiles: {
          [type]: profile
        }
      })
    })
    return true
  }

  if (request.method === 'POST' && url.pathname === '/api/miniapp/poster-qrcode') {
    const payload = await readJson(request)
    const platform = normalizeMiniappPlatform(payload)
    if (platform === 'douyin') {
      const qrcode = await createDouyinPosterQrcode({
        config: config.qrcode || {},
        requestPayload: payload,
        uploadRoot: UPLOAD_ROOT,
        publicBaseUrl: PUBLIC_BASE_URL,
        saveUploadFile
      })
      sendJson(response, { code: 0, data: { qrcode, platform } })
      return true
    }

    const qrcode = await createPosterQrcode({
      config: config.qrcode || {},
      requestPayload: payload,
      uploadRoot: UPLOAD_ROOT,
      publicBaseUrl: PUBLIC_BASE_URL,
      saveUploadFile
    })
    sendJson(response, { code: 0, data: { qrcode } })
    return true
  }

  return false
}

const handleAdminAuth = async ({ request, response, url }) => {
  if (request.method === 'POST' && url.pathname === '/api/admin/auth/login') {
    const payload = await readJson(request)
    const username = String(payload.username || '').trim()
    const password = String(payload.password || '')
    const ip = requestIp(request)
    const failureKey = `${ip}:${username.toLowerCase()}`
    const failure = loginFailures.get(failureKey)

    if (failure && failure.lockedUntil > Date.now()) {
      sendJson(response, { code: 429, message: '登录尝试过于频繁，请稍后再试' }, 429)
      return true
    }

    const config = await store.read()
    const management = config.adminManagement || {}
    const account = (management.accounts || []).find(item => item.username === username)
    const role = account && roleForAccount(management, account)
    const loginAllowed = account
      && account.status === '启用'
      && role
      && role.status === '启用'
      && (isSuperAdmin(account, role) || (role.permissions || []).length > 0)
      && verifyPassword(password, account)

    if (!loginAllowed) {
      const attempts = (failure && failure.attempts ? failure.attempts : 0) + 1
      loginFailures.set(failureKey, {
        attempts,
        lockedUntil: attempts >= 5 ? Date.now() + 10 * 60 * 1000 : 0
      })
      await appendAuditLog({
        account: account || { username: username || 'unknown' },
        module: '后台登录',
        action: '登录失败',
        ip,
        result: '失败'
      })
      sendJson(response, { code: 401, message: '账号或密码错误，或账号未启用/未分配权限' }, 401)
      return true
    }

    loginFailures.delete(failureKey)
    const token = crypto.randomBytes(32).toString('hex')
    adminSessions.set(token, {
      accountId: account.id,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS
    })

    await store.update((draft) => {
      const accounts = ((draft.adminManagement || {}).accounts || [])
      const target = accounts.find(item => item.id === account.id)
      if (target) target.lastLogin = formatDateTime()
      return draft
    })
    await appendAuditLog({ account, module: '后台登录', action: '登录成功', ip })

    sendJson(response, {
      code: 0,
      data: {
        token,
        expiresIn: Math.floor(SESSION_TTL_MS / 1000),
        ...authView(account, role)
      }
    })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/admin/auth/me') {
    const auth = await authenticateAdmin(request)
    if (!auth) {
      sendJson(response, { code: 401, message: '登录已过期，请重新登录' }, 401)
      return true
    }
    sendJson(response, { code: 0, data: authView(auth.account, auth.role) })
    return true
  }

  if (request.method === 'POST' && url.pathname === '/api/admin/auth/logout') {
    const auth = await authenticateAdmin(request)
    if (auth) {
      adminSessions.delete(auth.token)
      await appendAuditLog({
        account: auth.account,
        module: '后台登录',
        action: '退出登录',
        ip: requestIp(request)
      })
    }
    sendJson(response, { code: 0, data: { ok: true } })
    return true
  }

  return false
}

const sanitizeManagement = (management, auth) => {
  const source = management || {}
  const result = {
    dashboard: hasPermission(auth, '首页') ? clone(source.dashboard || {}) : {},
    analytics: hasPermission(auth, ['首页', '统计分析']) ? clone(source.analytics || {}) : {},
    users: hasPermission(auth, '用户管理') ? clone(source.users || []) : [],
    feedbacks: hasPermission(auth, '意见反馈') ? clone(source.feedbacks || []) : [],
    testRecords: hasPermission(auth, '测试记录') ? clone(source.testRecords || []) : [],
    rewardClaims: hasPermission(auth, '周边领取记录') ? clone(source.rewardClaims || []) : [],
    roles: hasPermission(auth, '权限和账号分配') ? clone(source.roles || []) : [],
    accounts: hasPermission(auth, '权限和账号分配')
      ? (source.accounts || []).map(safeAdminAccount)
      : [],
    logs: hasPermission(auth, ['首页', '操作日志']) ? clone(source.logs || []) : []
  }
  return result
}

const sanitizeConfig = (config, auth) => {
  if (hasPermission(auth, '系统配置')) {
    const result = clone(config)
    delete result.adminManagement
    return result
  }

  const result = {}
  if (hasPermission(auth, '图鉴管理')) {
    result.atlas = clone(config.atlas || {})
    result.details = clone(config.details || {})
  }
  if (hasPermission(auth, ['题目管理', '答题身份'])) {
    result.quiz = clone(config.quiz || {})
  }
  if (hasPermission(auth, '答题身份')) {
    result.results = {
      resultPage: {},
      profiles: clone(((config.results || {}).profiles) || {})
    }
  }
  return result
}

const normalizeAccountsForStorage = ({ incoming, existing, currentAccount }) => {
  const existingAccounts = Array.isArray(existing) ? existing : []
  const usernames = new Set()
  const normalized = (Array.isArray(incoming) ? incoming : []).map((raw) => {
    const current = existingAccounts.find(item => item.id === raw.id || item.username === raw.username)
    const username = String(raw.username || '').trim()
    if (!username) throw new Error('后台账号不能为空')
    if (usernames.has(username.toLowerCase())) throw new Error(`后台账号重复：${username}`)
    usernames.add(username.toLowerCase())

    const account = {
      ...(current || {}),
      id: raw.id || (current && current.id) || `account-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      username,
      displayName: String(raw.displayName || username).trim(),
      role: String(raw.role || '').trim(),
      roleId: String(raw.roleId || '').trim(),
      status: raw.status === '停用' ? '停用' : '启用',
      lastLogin: (current && current.lastLogin) || raw.lastLogin || '-'
    }

    const nextPassword = String(raw.newPassword || raw.password || '')
    if (nextPassword) {
      if (nextPassword.length < 8) throw new Error(`账号 ${username} 的密码不能少于 8 位`)
      Object.assign(account, passwordFields(nextPassword))
    } else if (!account.passwordHash || !account.passwordSalt) {
      throw new Error(`请为新账号 ${username} 设置至少 8 位登录密码`)
    }
    delete account.password
    delete account.newPassword
    delete account.hasPassword
    return account
  })

  if (currentAccount && !normalized.some(item => item.id === currentAccount.id)) {
    throw new Error('不能删除当前正在登录的账号')
  }
  const self = currentAccount && normalized.find(item => item.id === currentAccount.id)
  if (self && self.status !== '启用') throw new Error('不能停用当前正在登录的账号')
  return normalized
}

const requirePermission = (response, auth, labels) => {
  if (hasPermission(auth, labels)) return true
  sendJson(response, { code: 403, message: '当前账号没有此模块的操作权限' }, 403)
  return false
}

const handleAdminApi = async ({ request, response, url, auth }) => {
  if (['POST', 'PUT', 'DELETE'].includes(request.method)) {
    response.once('finish', () => {
      if (response.statusCode >= 200 && response.statusCode < 400) {
        appendAuditLog({
          account: auth.account,
          module: adminModuleForPath(url.pathname),
          action: `${request.method} ${url.pathname}`,
          ip: requestIp(request)
        }).catch(error => console.error('Failed to append audit log:', error))
      }
    })
  }

  if (request.method === 'GET' && url.pathname === '/api/admin/config') {
    if (!requirePermission(response, auth, ['系统配置', '图鉴管理', '题目管理', '答题身份'])) return true
    const config = await store.read()
    const data = sanitizeConfig(config, auth)
    if (data.quiz) data.quiz = await quizConfigForResponse({ ...config, quiz: data.quiz })
    sendJson(response, { code: 0, data })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/admin/analytics') {
    if (!requirePermission(response, auth, ['首页', '统计分析'])) return true
    const days = Number(url.searchParams.get('days') || 30)
    sendJson(response, { code: 0, data: await analyticsStore.report(days) })
    return true
  }

  if (request.method === 'PUT' && url.pathname === '/api/admin/config') {
    if (!requirePermission(response, auth, '系统配置')) return true
    const payload = await readJson(request)
    const saved = await store.update((config) => ({
      ...config,
      ...(payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {}),
      quiz: (payload && typeof payload === 'object' && !Array.isArray(payload) && payload.quiz)
        ? quizConfigForStorage(payload.quiz)
        : config.quiz,
      adminManagement: config.adminManagement
    }))
    const data = sanitizeConfig(saved, auth)
    if (data.quiz) data.quiz = await quizConfigForResponse({ ...saved, quiz: data.quiz })
    sendJson(response, { code: 0, data })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/admin/test-records') {
    if (!requirePermission(response, auth, '测试记录')) return true
    const config = await store.read()
    if (businessStore.isAvailable) {
      sendJson(response, { code: 0, data: await businessStore.listAllTestRecords() })
      return true
    }
    sendJson(response, { code: 0, data: (config.adminManagement || {}).testRecords || [] })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/admin/reward-claims') {
    if (!requirePermission(response, auth, '周边领取记录')) return true
    if (businessStore.isAvailable) {
      const config = await store.read()
      const items = await businessStore.listRewardClaims(config)
      const summary = await businessStore.rewardSummary(config)
      sendJson(response, { code: 0, data: { items, summary } })
      return true
    }
    const saved = await store.update(draft => syncRewardClaimsDraft(draft))
    const limitedReward = getLimitedRewardState(saved)
    sendJson(response, {
      code: 0,
      data: {
        items: (saved.adminManagement || {}).rewardClaims || [],
        summary: {
          totalQuota: limitedReward.totalQuota,
          claimedCount: limitedReward.claimedCount,
          remainingCount: limitedReward.remainingCount
        }
      }
    })
    return true
  }

  const rewardClaimMatch = url.pathname.match(/^\/api\/admin\/reward-claims\/([^/]+)$/)
  if (rewardClaimMatch && request.method === 'PUT') {
    if (!requirePermission(response, auth, '周边领取记录')) return true
    const id = decodeURIComponent(rewardClaimMatch[1])
    const payload = await readJson(request)
    if (businessStore.isAvailable) {
      const item = await businessStore.updateRewardClaim(id, payload)
      if (!item) {
        sendJson(response, { code: 404, message: '领取记录不存在' }, 404)
        return true
      }
      sendJson(response, { code: 0, data: item })
      return true
    }
    const saved = await store.update((draft) => {
      syncRewardClaimsDraft(draft)
      const management = draft.adminManagement || {}
      const claims = Array.isArray(management.rewardClaims) ? management.rewardClaims : []
      const index = claims.findIndex(item => item.id === id)
      if (index < 0) return draft
      const status = REWARD_CLAIM_STATUSES.includes(payload.status) ? payload.status : claims[index].status
      claims[index] = {
        ...claims[index],
        status,
        handler: String(payload.handler || '').slice(0, 80),
        remark: String(payload.remark || '').slice(0, 500),
        processedAt: status === '待发放' ? '' : (claims[index].processedAt || formatDateTime())
      }
      draft.adminManagement = { ...management, rewardClaims: claims }
      return draft
    })
    const item = ((saved.adminManagement || {}).rewardClaims || []).find(claim => claim.id === id)
    if (!item) {
      sendJson(response, { code: 404, message: '领取记录不存在' }, 404)
      return true
    }
    sendJson(response, { code: 0, data: item })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/admin/feedbacks') {
    if (!requirePermission(response, auth, '意见反馈')) return true
    if (businessStore.isAvailable) {
      sendJson(response, { code: 0, data: await businessStore.listFeedbacks() })
      return true
    }
    const config = await store.read()
    sendJson(response, { code: 0, data: (config.adminManagement || {}).feedbacks || [] })
    return true
  }

  const feedbackMatch = url.pathname.match(/^\/api\/admin\/feedbacks\/([^/]+)$/)
  if (feedbackMatch && request.method === 'PUT') {
    if (!requirePermission(response, auth, '意见反馈')) return true
    const id = decodeURIComponent(feedbackMatch[1])
    const payload = await readJson(request)
    if (businessStore.isAvailable) {
      const item = await businessStore.updateFeedback(id, payload)
      if (!item) {
        sendJson(response, { code: 404, message: '反馈记录不存在' }, 404)
        return true
      }
      sendJson(response, { code: 0, data: item })
      return true
    }
    const saved = await store.update((draft) => {
      const management = draft.adminManagement || {}
      const feedbacks = Array.isArray(management.feedbacks) ? management.feedbacks : []
      const index = feedbacks.findIndex(item => item.id === id)
      if (index < 0) return draft
      const status = feedbackStatuses.includes(payload.status) ? payload.status : feedbacks[index].status
      feedbacks[index] = {
        ...feedbacks[index],
        status,
        reply: String(payload.reply || '').slice(0, 1000),
        handler: String(payload.handler || '').slice(0, 80),
        updatedAt: formatDateTime(),
        processedAt: status === '已处理' || status === '已关闭'
          ? (feedbacks[index].processedAt || formatDateTime())
          : ''
      }
      draft.adminManagement = { ...management, feedbacks }
      return draft
    })
    const item = ((saved.adminManagement || {}).feedbacks || []).find(feedback => feedback.id === id)
    if (!item) {
      sendJson(response, { code: 404, message: '反馈记录不存在' }, 404)
      return true
    }
    sendJson(response, { code: 0, data: item })
    return true
  }

  if (url.pathname === '/api/admin/management') {
    if (request.method === 'GET') {
      const config = await store.read()
      const data = sanitizeManagement(config.adminManagement || {}, auth)
      if (businessStore.isAvailable) {
        if (hasPermission(auth, '用户管理')) data.users = await businessStore.listUsers()
        if (hasPermission(auth, '测试记录')) data.testRecords = await businessStore.listAllTestRecords()
        if (hasPermission(auth, '意见反馈')) data.feedbacks = await businessStore.listFeedbacks()
        if (hasPermission(auth, '周边领取记录')) data.rewardClaims = await businessStore.listRewardClaims(config)
      }
      sendJson(response, { code: 0, data })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const mutableSections = [
        ['dashboard', '首页'],
        ['users', '用户管理'],
        ['feedbacks', '意见反馈'],
        ['testRecords', '测试记录']
      ]
      const canManageAccounts = hasPermission(auth, '权限和账号分配')
      const canMutateAny = mutableSections.some(([, permission]) => hasPermission(auth, permission)) || canManageAccounts
      if (!canMutateAny) {
        sendJson(response, { code: 403, message: '当前账号没有管理数据的修改权限' }, 403)
        return true
      }

      let saved
      try {
        saved = await store.update(config => {
          const existing = config.adminManagement || {}
          const next = { ...existing }
          mutableSections.forEach(([key, permission]) => {
            if (hasPermission(auth, permission) && Object.prototype.hasOwnProperty.call(payload, key)) {
              next[key] = clone(payload[key])
            }
          })

          if (canManageAccounts) {
            if (Array.isArray(payload.roles)) {
              const roleIds = new Set()
              const roleNames = new Set()
              next.roles = payload.roles.map(role => {
                const id = String(role.id || `role-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`).trim()
                const name = String(role.name || '').trim()
                if (!name) throw new Error('角色名称不能为空')
                if (roleIds.has(id)) throw new Error(`角色 ID 重复：${id}`)
                if (roleNames.has(name.toLowerCase())) throw new Error(`角色名称重复：${name}`)
                roleIds.add(id)
                roleNames.add(name.toLowerCase())
                const permissions = id === 'super-admin'
                  ? [...ADMIN_PERMISSION_OPTIONS]
                  : Array.from(new Set((role.permissions || []).map(String).filter(permission => (
                      ADMIN_PERMISSION_OPTIONS.includes(permission)
                    ))))
                if (!permissions.length) throw new Error(`角色 ${name} 至少需要一个功能权限`)
                return {
                  ...role,
                  id,
                  name,
                  permissions,
                  status: id === 'super-admin' || role.status !== '停用' ? '启用' : '停用'
                }
              })
            }
            if (Array.isArray(payload.accounts)) {
              const normalizedAccounts = normalizeAccountsForStorage({
                incoming: payload.accounts,
                existing: existing.accounts,
                currentAccount: auth.account
              })
              const roles = next.roles || []
              next.accounts = normalizedAccounts.map(account => {
                const role = roles.find(item => (
                  item.id === account.roleId
                  || item.name === account.role
                  || item.id === account.role
                ))
                if (!role) throw new Error(`账号 ${account.username} 选择的角色不存在`)
                return { ...account, roleId: role.id, role: role.name }
              })
            }
            const roles = next.roles || []
            const accounts = next.accounts || []
            roles.forEach((role) => {
              role.accountCount = accounts.filter(account => (
                account.role === role.name || account.roleId === role.id || account.role === role.id
              )).length
            })
          }

          config.adminManagement = next
          return config
        })
      } catch (error) {
        sendJson(response, { code: 400, message: error.message || '管理数据保存失败' }, 400)
        return true
      }
      sendJson(response, {
        code: 0,
        data: sanitizeManagement(saved.adminManagement || {}, auth)
      })
      return true
    }
  }

  if (url.pathname === '/api/admin/atlas') {
    if (!requirePermission(response, auth, ['图鉴管理', '系统配置'])) return true
    if (request.method === 'GET') {
      const config = await store.read()
      sendJson(response, { code: 0, data: config.atlas })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const saved = await store.update(config => {
        config.atlas = payload
        return config
      })
      sendJson(response, { code: 0, data: saved.atlas })
      return true
    }
  }

  if (url.pathname === '/api/admin/quiz') {
    if (!requirePermission(response, auth, ['题目管理', '答题身份', '系统配置'])) return true
    if (request.method === 'GET') {
      const config = await store.read()
      sendJson(response, {
        code: 0,
        data: {
          ...(await quizConfigForResponse(config)),
          limitedReward: await getLimitedRewardStateForResponse(config)
        }
      })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const saved = await store.update(config => {
        const currentQuiz = config.quiz || {}
        if (hasPermission(auth, '系统配置')) {
          config.quiz = quizConfigForStorage(payload)
          return config
        }

        const nextQuiz = { ...currentQuiz }
        if (hasPermission(auth, '题目管理') && Array.isArray(payload.questions)) {
          nextQuiz.questions = clone(payload.questions)
        }
        if (hasPermission(auth, '答题身份') && Array.isArray(payload.identityCards)) {
          nextQuiz.identityCards = clone(payload.identityCards)
        }
        config.quiz = nextQuiz
        return config
      })
      sendJson(response, { code: 0, data: await quizConfigForResponse(saved) })
      return true
    }
  }

  if (url.pathname === '/api/admin/login') {
    if (!requirePermission(response, auth, '系统配置')) return true
    if (request.method === 'GET') {
      const config = await store.read()
      sendJson(response, { code: 0, data: config.login || {} })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const saved = await store.update(config => {
        config.login = payload
        return config
      })
      sendJson(response, { code: 0, data: saved.login || {} })
      return true
    }
  }

  if (request.method === 'GET' && url.pathname === '/api/admin/details') {
    if (!requirePermission(response, auth, ['图鉴管理', '系统配置'])) return true
    const config = await store.read()
    sendJson(response, {
      code: 0,
      data: Object.values(config.details)
        .filter(item => item && !item.deleted)
        .map(item => ({
          id: item.id,
          name: item.name || item.id
        }))
    })
    return true
  }

  const detailMatch = url.pathname.match(/^\/api\/admin\/details\/([^/]+)$/)
  if (detailMatch) {
    if (!requirePermission(response, auth, ['图鉴管理', '系统配置'])) return true
    const id = decodeURIComponent(detailMatch[1])
    if (request.method === 'GET') {
      const config = await store.read()
      const detail = config.details[id]
      sendJson(response, {
        code: 0,
        data: detail && !detail.deleted ? detail : { id, name: id, topSection: {}, pageImages: {} }
      })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const saved = await store.update(config => {
        config.details[id] = { ...payload, id, deleted: false }
        return config
      })
      sendJson(response, { code: 0, data: saved.details[id] })
      return true
    }
    if (request.method === 'DELETE') {
      const saved = await store.update(config => {
        const current = config.details[id] || { id }
        config.details[id] = { ...current, id, deleted: true }
        return config
      })
      sendJson(response, { code: 0, data: saved.details[id] || { id, deleted: true } })
      return true
    }
  }

  if (request.method === 'GET' && url.pathname === '/api/admin/results') {
    if (!requirePermission(response, auth, '系统配置')) return true
    const config = await store.read()
    sendJson(response, { code: 0, data: config.results })
    return true
  }

  if (url.pathname === '/api/admin/results/page') {
    if (!requirePermission(response, auth, '系统配置')) return true
    if (request.method === 'GET') {
      const config = await store.read()
      sendJson(response, { code: 0, data: config.results.resultPage })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const saved = await store.update(config => {
        config.results.resultPage = payload
        return config
      })
      sendJson(response, { code: 0, data: saved.results.resultPage })
      return true
    }
  }

  const resultMatch = url.pathname.match(/^\/api\/admin\/results\/([^/]+)$/)
  if (resultMatch) {
    if (!requirePermission(response, auth, ['系统配置', '答题身份'])) return true
    const type = decodeURIComponent(resultMatch[1])
    if (request.method === 'GET') {
      const config = await store.read()
      sendJson(response, {
        code: 0,
        data: config.results.profiles[type] || { type, result: {} }
      })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const saved = await store.update(config => {
        config.results.profiles[type] = { ...payload, type }
        return config
      })
      sendJson(response, { code: 0, data: saved.results.profiles[type] })
      return true
    }
  }

  if (url.pathname === '/api/admin/qrcode') {
    if (!requirePermission(response, auth, '系统配置')) return true
    if (request.method === 'GET') {
      const config = await store.read()
      sendJson(response, { code: 0, data: config.qrcode })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const saved = await store.update(config => {
        config.qrcode = payload
        return config
      })
      sendJson(response, { code: 0, data: saved.qrcode })
      return true
    }
  }

  if (url.pathname === '/api/admin/mine') {
    if (!requirePermission(response, auth, '系统配置')) return true
    if (request.method === 'GET') {
      const config = await store.read()
      sendJson(response, { code: 0, data: config.mine || {} })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const saved = await store.update(config => {
        config.mine = payload
        return config
      })
      sendJson(response, { code: 0, data: saved.mine })
      return true
    }
  }

  if (url.pathname === '/api/admin/legal') {
    if (!requirePermission(response, auth, '系统配置')) return true
    if (request.method === 'GET') {
      const config = await store.read()
      sendJson(response, { code: 0, data: config.legal || {} })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const saved = await store.update(config => {
        config.legal = payload
        return config
      })
      sendJson(response, { code: 0, data: saved.legal || {} })
      return true
    }
  }

  if (request.method === 'POST' && url.pathname === '/api/admin/upload') {
    if (!requirePermission(response, auth, ['系统配置', '图鉴管理', '题目管理', '答题身份'])) return true
    const folder = safeSegment(url.searchParams.get('folder') || 'common')
    const { baseName, ext } = safeUploadNameParts(
      url.searchParams.get('filename')
      || request.headers['x-file-name']
      || 'asset'
    )
    const bytes = await readBody(request, 20 * 1024 * 1024)
    validateImageUpload({ bytes, extension: ext })
    const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${baseName}${ext}`
    const upload = await saveUploadFile({ folder, filename, bytes })
    sendJson(response, {
      code: 0,
      data: {
        url: upload.url,
        path: upload.path,
        size: upload.size,
        originalSize: upload.originalSize,
        optimized: upload.optimized
      }
    })
    return true
  }

  return false
}

const server = http.createServer(async (request, response) => {
  try {
    if (request.method === 'OPTIONS') {
      send(response, 204, '')
      return
    }

    const url = new URL(request.url, PUBLIC_BASE_URL)

    if (url.pathname === '/') {
      send(response, 302, '', { Location: '/admin/' })
      return
    }

    if (url.pathname === '/api/health') {
      sendJson(response, {
        code: 0,
        data: {
          ok: true,
          publicBaseUrl: PUBLIC_BASE_URL,
          database: database.status(),
          storage: {
            cosEnabled: cosStorage.enabled,
            cdnPublicUrlEnabled: cosStorage.usesCdnPublicUrl
          }
        }
      })
      return
    }

    if (await handleMiniappApi({ request, response, url })) return
    if (await handleAdminAuth({ request, response, url })) return

    if (url.pathname.startsWith('/api/admin/')) {
      const auth = await authenticateAdmin(request)
      if (!auth) {
        sendJson(response, { code: 401, message: '登录已失效，请重新登录' }, 401)
        return
      }
      if (await handleAdminApi({ request, response, url, auth })) return
    }

    if (url.pathname === '/admin' || url.pathname === '/admin/') {
      await serveFile(response, PUBLIC_ROOT, 'index.html', { request })
      return
    }

    if (url.pathname.startsWith('/admin/')) {
      await serveFile(response, PUBLIC_ROOT, url.pathname.replace(/^\/admin\/?/, ''), { request })
      return
    }

    if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/subpkg/assets/')) {
      if (await tryServeFile(response, STATIC_ASSET_ROOT, url.pathname, { request })) return
      if (await tryServeFile(response, STATIC_FALLBACK_ROOT, url.pathname, { request })) return
      await serveFile(response, PROJECT_ROOT, url.pathname, { request })
      return
    }

    if (url.pathname.startsWith('/uploads/static/')) {
      const staticPath = url.pathname.replace(/^\/uploads\/static\/?/, '')
      if (await tryServeFile(response, STATIC_ASSET_ROOT, staticPath, { request })) return
      if (await tryServeFile(response, STATIC_FALLBACK_ROOT, staticPath, { request })) return
      if (staticPath.startsWith('assets/') || staticPath.startsWith('subpkg/')) {
        if (await tryServeFile(response, PROJECT_ROOT, staticPath, { request })) return
      }
      await serveFile(response, STATIC_ASSET_ROOT, staticPath, { request })
      return
    }

    if (url.pathname.startsWith('/uploads/')) {
      await serveFile(response, UPLOAD_ROOT, url.pathname.replace(/^\/uploads\/?/, ''), { request })
      return
    }

    sendJson(response, { code: 404, message: 'Not found' }, 404)
  } catch (error) {
    const statusCode = Number(error && error.statusCode) || 500
    if (statusCode >= 500) console.error(error)
    sendJson(response, {
      code: statusCode,
      message: error.message || (statusCode >= 500 ? 'Server error' : '请求失败')
    }, statusCode)
  }
})

Promise.resolve()
  .then(() => database.ensure())
  .then(async () => {
    if (database.isAvailable && process.env.DB_AUTO_SCHEMA !== 'false') {
      await applySchemaFile(database)
    }
  })
  .then(() => Promise.all([store.ensure(), analyticsStore.ensure()]))
  .then(ensureAdminCredentials)
  .then(syncStaticAssets)
  .then(() => {
  server.listen(PORT, HOST, () => {
    console.log(`Admin backend: ${PUBLIC_BASE_URL}`)
    console.log(`Vue admin: ${PUBLIC_BASE_URL}/admin/`)
  })
})
