const http = require('http')
const fs = require('fs/promises')
const path = require('path')
const crypto = require('crypto')
const { URL } = require('url')
const { ConfigStore, clone } = require('./store')
const { createPosterQrcode } = require('./wechat-qrcode')
const { AnalyticsStore } = require('./analytics-store')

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

const adminSessions = new Map()
const loginFailures = new Map()

const store = new ConfigStore({
  dataFile: DATA_FILE,
  publicBaseUrl: PUBLIC_BASE_URL
})
const analyticsStore = new AnalyticsStore({ dataFile: ANALYTICS_FILE })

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
  '.svg': 'image/svg+xml'
}

const send = (response, statusCode, body, headers = {}) => {
  response.writeHead(statusCode, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-File-Name,Authorization',
    ...headers
  })
  response.end(body)
}

const sendJson = (response, payload, statusCode = 200) => {
  send(response, statusCode, JSON.stringify(payload, null, 2), {
    'Content-Type': 'application/json; charset=utf-8'
  })
}

const readBody = request => new Promise((resolve, reject) => {
  const chunks = []
  request.on('data', chunk => chunks.push(chunk))
  request.on('end', () => resolve(Buffer.concat(chunks)))
  request.on('error', reject)
})

const readJson = async request => {
  const body = await readBody(request)
  if (!body.length) return {}
  return JSON.parse(body.toString('utf8'))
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
  '首页', '用户管理', '意见反馈', '测试记录', '题目管理', '答题身份',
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

const safeSegment = value => String(value || '')
  .replace(/[\\/]/g, '-')
  .replace(/[^a-zA-Z0-9._-]/g, '-')
  .replace(/-+/g, '-')
  .replace(/^-|-$/g, '') || 'file'

const feedbackTypes = ['功能异常', '体验建议', '内容纠错', '界面问题', '其他']
const feedbackStatuses = ['待处理', '处理中', '已处理', '已关闭']

const tryServeFile = async (response, root, requestPath) => {
  const relative = decodeURIComponent(requestPath).replace(/^\/+/, '')
  const filePath = path.resolve(root, relative || 'index.html')
  if (!filePath.startsWith(root)) {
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
    return tryServeFile(response, root, path.join(relative, 'index.html'))
  }

  const ext = path.extname(filePath).toLowerCase()
  const content = await fs.readFile(filePath)
  send(response, 200, content, {
    'Content-Type': mimeTypes[ext] || 'application/octet-stream'
  })
  return true
}

const serveFile = async (response, root, requestPath) => {
  const served = await tryServeFile(response, root, requestPath)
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

const handleMiniappApi = async ({ request, response, url }) => {
  const config = await store.read()

  if (request.method === 'POST' && url.pathname === '/api/miniapp/analytics/events') {
    const payload = await readJson(request)
    const result = await analyticsStore.append(
      Array.isArray(payload.events) ? payload.events : (payload.event || payload),
      requestIp(request)
    )
    sendJson(response, { code: 0, data: result })
    return true
  }

  if (request.method === 'POST' && url.pathname === '/api/miniapp/feedback-upload') {
    const originalName = safeSegment(url.searchParams.get('filename') || 'feedback.jpg')
    const originalExt = path.extname(originalName).toLowerCase()
    const ext = ['.png', '.jpg', '.jpeg', '.webp'].includes(originalExt) ? originalExt : '.jpg'
    const bytes = await readBody(request)

    if (!bytes.length) {
      sendJson(response, { code: 400, message: '未读取到图片内容' }, 400)
      return true
    }
    if (bytes.length > 8 * 1024 * 1024) {
      sendJson(response, { code: 413, message: '单张图片不能超过 8MB' }, 413)
      return true
    }

    const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`
    const targetFolder = path.join(UPLOAD_ROOT, 'feedback')
    await fs.mkdir(targetFolder, { recursive: true })
    await fs.writeFile(path.join(targetFolder, filename), bytes)
    sendJson(response, {
      code: 0,
      data: {
        url: `${PUBLIC_BASE_URL}/uploads/feedback/${filename}`,
        path: `/uploads/feedback/${filename}`,
        size: bytes.length
      }
    })
    return true
  }

  if (request.method === 'POST' && url.pathname === '/api/miniapp/feedbacks') {
    const payload = await readJson(request)
    const content = String(payload.content || '').trim().slice(0, 500)
    if (!content) {
      sendJson(response, { code: 400, message: '请填写反馈内容' }, 400)
      return true
    }

    const type = feedbackTypes.includes(payload.type) ? payload.type : '其他'
    const createdAt = formatDateTime()
    const record = {
      id: `fb-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      userId: String(payload.userId || payload.id || 'local-miniapp-user'),
      openid: String(payload.openid || ''),
      nickname: String(payload.nickname || payload.name || '小程序用户'),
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
      source: payload.source || 'miniapp',
      ip: request.socket.remoteAddress || ''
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
    const payload = await readJson(request)
    const payloadPhone = payload.boundPhone || payload.phone || ''
    const payloadOpenid = payload.openid || payload.unionid || ''
    const userId = payload.id || payloadOpenid || payloadPhone || `u-${Date.now()}`

    const saved = await store.update((draft) => {
      const management = draft.adminManagement || {}
      const users = Array.isArray(management.users) ? management.users : []
      const userIndex = users.findIndex(user => (
        user.id === userId
        || (payloadOpenid && user.openid === payloadOpenid)
        || (payloadPhone && (user.boundPhone === payloadPhone || user.phone === payloadPhone))
      ))
      const current = userIndex >= 0 ? users[userIndex] : {}
      const nextUser = {
        ...current,
        id: current.id || userId,
        openid: payloadOpenid || current.openid || '',
        nickname: payload.nickname || payload.name || current.nickname || '小程序用户',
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
        source: payload.source || current.source || 'miniapp',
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

    const syncedUser = (saved.adminManagement.users || []).find(user => (
      user.id === userId
      || (payloadOpenid && user.openid === payloadOpenid)
      || (payloadPhone && (user.boundPhone === payloadPhone || user.phone === payloadPhone))
    ))
    sendJson(response, { code: 0, data: syncedUser || {} })
    return true
  }

  if (request.method === 'POST' && url.pathname === '/api/miniapp/test-records') {
    const payload = await readJson(request)
    const payloadPhone = payload.boundPhone || payload.phone || ''
    const payloadOpenid = payload.openid || payload.unionid || ''
    const userId = payload.userId || payload.id || payloadOpenid || payloadPhone || `u-${Date.now()}`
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
        source: payload.source || 'miniapp',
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

      const userIndex = users.findIndex(user => (
        user.id === userId
        || (payloadOpenid && user.openid === payloadOpenid)
        || (payloadPhone && (user.boundPhone === payloadPhone || user.phone === payloadPhone))
      ))
      const current = userIndex >= 0 ? users[userIndex] : {}
      const userRecordCount = records.filter(item => (
        item.userId === (current.id || userId)
        || (payloadOpenid && item.openid === payloadOpenid)
        || (payloadPhone && (item.boundPhone === payloadPhone || item.phone === payloadPhone))
      )).length
      const nextUser = {
        ...current,
        id: current.id || userId,
        openid: payloadOpenid || current.openid || '',
        nickname: payload.nickname || payload.name || current.nickname || '小程序用户',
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
        source: payload.source || current.source || 'miniapp',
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
      return draft
    })

    const syncedRecord = (saved.adminManagement.testRecords || []).find(record => record.id === recordId)
    sendJson(response, { code: 0, data: syncedRecord || {} })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/test-records') {
    const userId = url.searchParams.get('userId') || ''
    const openid = url.searchParams.get('openid') || ''
    const phone = url.searchParams.get('phone') || ''
    const records = ((config.adminManagement || {}).testRecords || []).filter(item => {
      if (!userId && !openid && !phone) return true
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

    if (!userId && !openid && !phone) {
      sendJson(response, { code: 400, message: '缺少用户标识' }, 400)
      return true
    }

    const saved = await store.update((draft) => {
      const management = draft.adminManagement || {}
      const records = Array.isArray(management.testRecords) ? management.testRecords : []
      const nextRecords = records.filter(item => !(
        (userId && item.userId === userId)
        || (openid && item.openid === openid)
        || (phone && (item.boundPhone === phone || item.phone === phone))
      ))
      draft.adminManagement = {
        ...management,
        testRecords: nextRecords,
        analytics: {
          ...((management || {}).analytics || {}),
          quizCompletions: nextRecords.length
        }
      }
      return draft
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
    sendJson(response, { code: 0, data: config.atlas })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/quiz-config') {
    sendJson(response, { code: 0, data: config.quiz || {} })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/mine-config') {
    sendJson(response, { code: 0, data: config.mine || {} })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/legal-config') {
    const type = url.searchParams.get('type') || 'agreement'
    const legal = config.legal || {}
    sendJson(response, { code: 0, data: legal[type] || legal.agreement || {} })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/detail-config') {
    const id = url.searchParams.get('id') || 'mamian'
    const detail = (config.details[id] && !config.details[id].deleted)
      ? config.details[id]
      : { id, topSection: {}, pageImages: {} }
    sendJson(response, { code: 0, data: detail })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/miniapp/result-config') {
    const type = url.searchParams.get('type') || 'elegant'
    const profile = config.results.profiles[type] || { type, result: {} }
    sendJson(response, {
      code: 0,
      data: {
        resultPage: withQrcodeApi(config.results.resultPage || {}),
        profiles: {
          [type]: profile
        }
      }
    })
    return true
  }

  if (request.method === 'POST' && url.pathname === '/api/miniapp/poster-qrcode') {
    const payload = await readJson(request)
    const qrcode = await createPosterQrcode({
      config: config.qrcode || {},
      requestPayload: payload,
      uploadRoot: UPLOAD_ROOT,
      publicBaseUrl: PUBLIC_BASE_URL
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
    roles: hasPermission(auth, '权限和账号分配') ? clone(source.roles || []) : [],
    accounts: hasPermission(auth, '权限和账号分配')
      ? (source.accounts || []).map(safeAdminAccount)
      : [],
    logs: hasPermission(auth, ['首页', '操作日志']) ? clone(source.logs || []) : []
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
    sendJson(response, { code: 0, data: await store.read() })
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
    sendJson(response, { code: 0, data: await store.write(payload) })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/admin/test-records') {
    if (!requirePermission(response, auth, '测试记录')) return true
    const config = await store.read()
    sendJson(response, { code: 0, data: (config.adminManagement || {}).testRecords || [] })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/admin/feedbacks') {
    if (!requirePermission(response, auth, '意见反馈')) return true
    const config = await store.read()
    sendJson(response, { code: 0, data: (config.adminManagement || {}).feedbacks || [] })
    return true
  }

  const feedbackMatch = url.pathname.match(/^\/api\/admin\/feedbacks\/([^/]+)$/)
  if (feedbackMatch && request.method === 'PUT') {
    if (!requirePermission(response, auth, '意见反馈')) return true
    const id = decodeURIComponent(feedbackMatch[1])
    const payload = await readJson(request)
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
      sendJson(response, { code: 0, data: sanitizeManagement(config.adminManagement || {}, auth) })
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
      sendJson(response, { code: 0, data: config.quiz || {} })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const saved = await store.update(config => {
        config.quiz = payload
        return config
      })
      sendJson(response, { code: 0, data: saved.quiz })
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
    if (!requirePermission(response, auth, '系统配置')) return true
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
    if (!requirePermission(response, auth, ['系统配置', '图鉴管理', '答题身份'])) return true
    const folder = safeSegment(url.searchParams.get('folder') || 'common')
    const originalName = safeSegment(
      url.searchParams.get('filename')
      || request.headers['x-file-name']
      || 'asset'
    )
    const ext = path.extname(originalName) || '.bin'
    const baseName = path.basename(originalName, ext)
    const bytes = await readBody(request)
    const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${baseName}${ext}`
    const targetFolder = path.join(UPLOAD_ROOT, folder)
    await fs.mkdir(targetFolder, { recursive: true })
    await fs.writeFile(path.join(targetFolder, filename), bytes)
    sendJson(response, {
      code: 0,
      data: {
        url: `${PUBLIC_BASE_URL}/uploads/${folder}/${filename}`,
        path: `/uploads/${folder}/${filename}`,
        size: bytes.length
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
      sendJson(response, { code: 0, data: { ok: true, publicBaseUrl: PUBLIC_BASE_URL } })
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
      await serveFile(response, PUBLIC_ROOT, 'index.html')
      return
    }

    if (url.pathname.startsWith('/admin/')) {
      await serveFile(response, PUBLIC_ROOT, url.pathname.replace(/^\/admin\/?/, ''))
      return
    }

    if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/subpkg/assets/')) {
      if (await tryServeFile(response, STATIC_ASSET_ROOT, url.pathname)) return
      if (await tryServeFile(response, STATIC_FALLBACK_ROOT, url.pathname)) return
      await serveFile(response, PROJECT_ROOT, url.pathname)
      return
    }

    if (url.pathname.startsWith('/uploads/static/')) {
      const staticPath = url.pathname.replace(/^\/uploads\/static\/?/, '')
      if (await tryServeFile(response, STATIC_ASSET_ROOT, staticPath)) return
      if (await tryServeFile(response, STATIC_FALLBACK_ROOT, staticPath)) return
      await serveFile(response, STATIC_ASSET_ROOT, staticPath)
      return
    }

    if (url.pathname.startsWith('/uploads/')) {
      await serveFile(response, UPLOAD_ROOT, url.pathname.replace(/^\/uploads\/?/, ''))
      return
    }

    sendJson(response, { code: 404, message: 'Not found' }, 404)
  } catch (error) {
    console.error(error)
    sendJson(response, { code: 500, message: error.message || 'Server error' }, 500)
  }
})

Promise.all([store.ensure(), analyticsStore.ensure()]).then(ensureAdminCredentials).then(() => {
  server.listen(PORT, HOST, () => {
    console.log(`Admin backend: ${PUBLIC_BASE_URL}`)
    console.log(`Vue admin: ${PUBLIC_BASE_URL}/admin/`)
  })
})
