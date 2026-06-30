const http = require('http')
const fs = require('fs/promises')
const path = require('path')
const crypto = require('crypto')
const { URL } = require('url')
const { ConfigStore, clone } = require('./store')
const { createPosterQrcode } = require('./wechat-qrcode')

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
const DATA_FILE = path.join(ROOT, 'data', 'config.json')

const store = new ConfigStore({
  dataFile: DATA_FILE,
  publicBaseUrl: PUBLIC_BASE_URL
})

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
    'Access-Control-Allow-Headers': 'Content-Type,X-File-Name',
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

const safeSegment = value => String(value || '')
  .replace(/[\\/]/g, '-')
  .replace(/[^a-zA-Z0-9._-]/g, '-')
  .replace(/-+/g, '-')
  .replace(/^-|-$/g, '') || 'file'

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

const handleAdminApi = async ({ request, response, url }) => {
  if (request.method === 'GET' && url.pathname === '/api/admin/config') {
    sendJson(response, { code: 0, data: await store.read() })
    return true
  }

  if (request.method === 'PUT' && url.pathname === '/api/admin/config') {
    const payload = await readJson(request)
    sendJson(response, { code: 0, data: await store.write(payload) })
    return true
  }

  if (request.method === 'GET' && url.pathname === '/api/admin/test-records') {
    const config = await store.read()
    sendJson(response, { code: 0, data: (config.adminManagement || {}).testRecords || [] })
    return true
  }

  if (url.pathname === '/api/admin/management') {
    if (request.method === 'GET') {
      const config = await store.read()
      sendJson(response, { code: 0, data: config.adminManagement || {} })
      return true
    }
    if (request.method === 'PUT') {
      const payload = await readJson(request)
      const saved = await store.update(config => {
        config.adminManagement = payload
        return config
      })
      sendJson(response, { code: 0, data: saved.adminManagement || {} })
      return true
    }
  }

  if (url.pathname === '/api/admin/atlas') {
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
    const config = await store.read()
    sendJson(response, { code: 0, data: config.results })
    return true
  }

  if (url.pathname === '/api/admin/results/page') {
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

  if (request.method === 'POST' && url.pathname === '/api/admin/upload') {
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
    if (await handleAdminApi({ request, response, url })) return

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
      await serveFile(response, PROJECT_ROOT, url.pathname)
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

store.ensure().then(() => {
  server.listen(PORT, HOST, () => {
    console.log(`Admin backend: ${PUBLIC_BASE_URL}`)
    console.log(`Vue admin: ${PUBLIC_BASE_URL}/admin/`)
  })
})
