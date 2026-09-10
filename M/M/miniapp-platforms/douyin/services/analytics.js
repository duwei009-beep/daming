const CLIENT_ID_KEY = 'daming_analytics_client_id'
const EVENT_QUEUE_KEY = 'daming_analytics_event_queue'
const MAX_QUEUE_SIZE = 100

let sessionId = ''
let sending = false

const makeId = prefix => `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`

const getClientId = () => {
  let clientId = tt.getStorageSync(CLIENT_ID_KEY)
  if (!clientId) {
    clientId = makeId('client')
    tt.setStorageSync(CLIENT_ID_KEY, clientId)
  }
  return clientId
}

const getApiBase = () => {
  const app = getApp()
  return app && app.globalData ? (app.globalData.apiBase || '') : ''
}

const request = events => new Promise((resolve, reject) => {
  const apiBase = getApiBase()
  if (!apiBase) {
    reject(new Error('统计接口未配置'))
    return
  }
  tt.request({
    url: `${apiBase}/analytics/events`,
    method: 'POST',
    data: { events },
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response.data)
        return
      }
      reject(new Error(`统计上报失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const getQueue = () => {
  const queue = tt.getStorageSync(EVENT_QUEUE_KEY)
  return Array.isArray(queue) ? queue : []
}

const saveQueue = queue => tt.setStorageSync(EVENT_QUEUE_KEY, queue.slice(-MAX_QUEUE_SIZE))

const enqueue = event => saveQueue(getQueue().concat(event))

const flushEvents = async () => {
  if (sending) return
  const queue = getQueue()
  if (!queue.length) return
  const batch = queue.slice(0, 50)
  sending = true
  try {
    await request(batch)
    const sentIds = new Set(batch.map(item => item && item.id).filter(Boolean))
    const latestQueue = getQueue()
    saveQueue(latestQueue.filter((item, index) => {
      if (item && item.id) return !sentIds.has(item.id)
      return index >= batch.length
    }))
    if (getQueue().length) setTimeout(flushEvents, 50)
  } catch (error) {
    console.warn('统计事件将在网络恢复后重试', error)
  } finally {
    sending = false
  }
}

const trackEvent = (name, options = {}) => {
  const now = new Date()
  const event = {
    id: options.id || makeId('evt'),
    name,
    clientId: getClientId(),
    userId: options.userId || '',
    sessionId: options.sessionId || sessionId,
    runId: options.runId || '',
    entityId: options.entityId || '',
    inviteId: options.inviteId || '',
    inviterId: options.inviterId || '',
    durationMs: Number(options.durationMs || 0),
    metadata: options.metadata || {},
    date: [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')
    ].join('-'),
    timestamp: now.toISOString()
  }
  request([event]).catch(() => enqueue(event))
  return event
}

const beginSession = (options = {}) => {
  sessionId = makeId('session')
  flushEvents()
  trackEvent('session_start', {
    metadata: {
      scene: options.scene || '',
      path: options.path || '',
      referrerAppId: options.referrerAppId || ''
    }
  })

  if ((options.inviteId || options.inviterId) && (!options.inviterId || options.inviterId !== getClientId())) {
    trackEvent('invite_open', {
      inviteId: options.inviteId,
      inviterId: options.inviterId
    })
  }
  return sessionId
}

module.exports = {
  beginSession,
  createEventId: makeId,
  createInviteId: () => makeId('invite'),
  flushEvents,
  getClientId,
  trackEvent
}
