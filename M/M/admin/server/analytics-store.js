const fs = require('fs/promises')
const path = require('path')
const crypto = require('crypto')

const EVENT_NAMES = new Set([
  'session_start',
  'home_view',
  'quiz_start',
  'quiz_complete',
  'result_view',
  'result_leave',
  'poster_save',
  'share_click',
  'invite_share',
  'invite_open',
  'detail_view',
  'atlas_favorite_add'
])

const MAX_EVENTS = 100000
const RETENTION_DAYS = 180
const MAX_BATCH_SIZE = 50
const pad = value => String(value).padStart(2, '0')
const dateKey = (date = new Date()) => [
  date.getFullYear(),
  pad(date.getMonth() + 1),
  pad(date.getDate())
].join('-')

const parseDateKey = value => {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? null : date
}

const shiftDateKey = (value, days) => {
  const date = parseDateKey(value)
  if (!date) return ''
  date.setDate(date.getDate() + days)
  return dateKey(date)
}

const text = (value, maxLength = 160) => String(value || '').trim().slice(0, maxLength)
const number = (value, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return 0
  return Math.min(max, Math.max(min, parsed))
}

const sanitizeMetadata = value => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.keys(value).slice(0, 20).reduce((result, key) => {
    const safeKey = text(key, 48)
    const item = value[key]
    if (!safeKey) return result
    if (typeof item === 'string') result[safeKey] = text(item, 240)
    else if (typeof item === 'number' && Number.isFinite(item)) result[safeKey] = item
    else if (typeof item === 'boolean') result[safeKey] = item
    return result
  }, {})
}

const formatTimestamp = (value) => {
  const date = new Date(value || '')
  if (Number.isNaN(date.getTime())) return ''
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate())
  ].join('-') + ` ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const uniqueCount = (events, keyBuilder) => new Set(
  events.map(keyBuilder).filter(Boolean)
).size

const metric = ({ key, label, value, unit = '%', numerator = 0, denominator = 0, description }) => ({
  key,
  label,
  value: Number(value.toFixed(1)),
  unit,
  numerator: Number(numerator.toFixed ? numerator.toFixed(1) : numerator),
  denominator,
  hasSample: denominator > 0,
  description
})

const ratioMetric = ({ key, label, numerator, denominator, description }) => metric({
  key,
  label,
  value: denominator > 0 ? numerator / denominator * 100 : 0,
  numerator,
  denominator,
  description
})

class AnalyticsStore {
  constructor({ dataFile, database = null }) {
    this.dataFile = dataFile
    this.database = database
    this.writeQueue = Promise.resolve()
  }

  get hasDatabase() {
    return Boolean(this.database && this.database.isAvailable)
  }

  async ensure() {
    if (this.hasDatabase) return
    await fs.mkdir(path.dirname(this.dataFile), { recursive: true })
    try {
      await fs.access(this.dataFile)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      await fs.writeFile(this.dataFile, JSON.stringify({ version: 1, events: [] }, null, 2), 'utf8')
    }
  }

  async readRaw() {
    if (this.hasDatabase) {
      const rows = await this.database.query(`
        SELECT
          id,
          name,
          client_id AS clientId,
          user_id AS userId,
          session_id AS sessionId,
          run_id AS runId,
          entity_id AS entityId,
          invite_id AS inviteId,
          inviter_id AS inviterId,
          duration_ms AS durationMs,
          metadata_json AS metadata,
          event_date AS date,
          occurred_at AS timestamp,
          received_at AS receivedAt,
          ip
        FROM analytics_events
        WHERE occurred_at >= DATE_SUB(NOW(3), INTERVAL ? DAY)
        ORDER BY occurred_at ASC
        LIMIT ?
      `, [RETENTION_DAYS, MAX_EVENTS])
      return {
        version: 1,
        events: rows.map(row => ({
          ...row,
          metadata: typeof row.metadata === 'string'
            ? JSON.parse(row.metadata || '{}')
            : (row.metadata || {}),
          date: row.date instanceof Date ? dateKey(row.date) : String(row.date || ''),
          timestamp: row.timestamp instanceof Date ? row.timestamp.toISOString() : String(row.timestamp || ''),
          receivedAt: row.receivedAt instanceof Date ? row.receivedAt.toISOString() : String(row.receivedAt || '')
        }))
      }
    }

    await this.ensure()
    const content = await fs.readFile(this.dataFile, 'utf8')
    const parsed = JSON.parse(content || '{}')
    return {
      version: 1,
      events: Array.isArray(parsed.events) ? parsed.events : []
    }
  }

  normalizeEvent(input, ip) {
    const name = text(input && (input.name || input.eventName), 64)
    const clientId = text(input && input.clientId, 120)
    if (!EVENT_NAMES.has(name) || !clientId) return null

    const now = new Date()
    const suppliedTime = new Date(input.timestamp || input.occurredAt || '')
    const timestamp = Number.isNaN(suppliedTime.getTime())
      || suppliedTime.getTime() > now.getTime() + 5 * 60 * 1000
      || suppliedTime.getTime() < now.getTime() - RETENTION_DAYS * 86400000
      ? now
      : suppliedTime
    const suppliedDate = parseDateKey(input.date)

    return {
      id: text(input.id, 120) || `evt-${Date.now()}-${crypto.randomBytes(5).toString('hex')}`,
      name,
      clientId,
      userId: text(input.userId, 120),
      sessionId: text(input.sessionId, 120),
      runId: text(input.runId, 120),
      entityId: text(input.entityId, 160),
      inviteId: text(input.inviteId, 160),
      inviterId: text(input.inviterId, 120),
      durationMs: number(input.durationMs, 0, 24 * 60 * 60 * 1000),
      metadata: sanitizeMetadata(input.metadata),
      date: suppliedDate ? dateKey(suppliedDate) : dateKey(timestamp),
      timestamp: timestamp.toISOString(),
      receivedAt: now.toISOString(),
      ip: text(ip, 96)
    }
  }

  async append(inputs, ip = '') {
    const batch = (Array.isArray(inputs) ? inputs : [inputs])
      .slice(0, MAX_BATCH_SIZE)
      .map(input => this.normalizeEvent(input, ip))
      .filter(Boolean)

    if (!batch.length) return { accepted: 0 }

    if (this.hasDatabase) {
      let accepted = 0
      for (const item of batch) {
        const result = await this.database.execute(`
          INSERT IGNORE INTO analytics_events (
            id,
            name,
            client_id,
            user_id,
            session_id,
            run_id,
            entity_id,
            invite_id,
            inviter_id,
            duration_ms,
            metadata_json,
            event_date,
            occurred_at,
            received_at,
            ip
          ) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          item.id,
          item.name,
          item.clientId,
          item.sessionId,
          item.runId,
          item.entityId,
          item.inviteId,
          item.inviterId,
          item.durationMs,
          JSON.stringify(item.metadata || {}),
          item.date,
          item.timestamp.slice(0, 23).replace('T', ' '),
          item.receivedAt.slice(0, 23).replace('T', ' '),
          item.ip
        ])
        accepted += result.affectedRows || 0
      }
      return { accepted }
    }

    const operation = this.writeQueue.then(async () => {
      const data = await this.readRaw()
      const knownIds = new Set(data.events.map(item => item.id))
      const fresh = batch.filter(item => !knownIds.has(item.id))
      const cutoff = Date.now() - RETENTION_DAYS * 86400000
      const events = data.events
        .concat(fresh)
        .filter(item => new Date(item.timestamp || item.receivedAt || 0).getTime() >= cutoff)
        .slice(-MAX_EVENTS)
      await fs.writeFile(this.dataFile, JSON.stringify({ version: 1, events }, null, 2), 'utf8')
      return fresh.length
    })
    this.writeQueue = operation.catch(() => {})

    const accepted = await operation
    return { accepted }
  }

  async inviteRecords(inviterId) {
    await this.writeQueue
    const ownerId = text(inviterId, 120)
    if (!ownerId) return []

    const data = await this.readRaw()
    const sharedInviteIds = new Set(data.events
      .filter(item => (
        item.name === 'invite_share'
        && item.inviteId
        && (item.clientId === ownerId || item.inviterId === ownerId)
      ))
      .map(item => item.inviteId))
    const completedClients = new Set(data.events
      .filter(item => item.name === 'quiz_complete' && item.clientId)
      .map(item => item.clientId))
    const byClient = new Map()

    data.events
      .filter(item => (
        item.name === 'invite_open'
        && item.clientId
        && item.clientId !== ownerId
        && (
          item.inviterId === ownerId
          || (item.inviteId && sharedInviteIds.has(item.inviteId))
        )
      ))
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
      .forEach((item) => {
        if (byClient.has(item.clientId)) return
        const completed = completedClients.has(item.clientId)
        byClient.set(item.clientId, {
          id: `invite-${item.inviteId || item.clientId}`,
          clientId: item.clientId,
          inviteId: item.inviteId || '',
          nickname: text((item.metadata || {}).nickname || (item.metadata || {}).name, 60) || '微信好友',
          avatar: text((item.metadata || {}).avatar, 500),
          invitedAt: formatTimestamp(item.timestamp || item.receivedAt),
          completed,
          status: completed ? '已完成测试' : '已加入'
        })
      })

    const records = Array.from(byClient.values())
    return records
  }

  async report(days = 30) {
    await this.writeQueue
    const data = await this.readRaw()
    const safeDays = [7, 30, 90].includes(Number(days)) ? Number(days) : 30
    const today = dateKey()
    const from = shiftDateKey(today, -(safeDays - 1))
    const events = data.events.filter(item => item.date >= from && item.date <= today)
    const byName = name => events.filter(item => item.name === name)
    const eventKey = item => item.runId || item.sessionId || item.clientId
    const homeViews = uniqueCount(byName('home_view'), item => item.sessionId || item.clientId)
    const quizStartSessions = uniqueCount(byName('quiz_start'), item => item.sessionId || item.clientId)
    const quizStarts = uniqueCount(byName('quiz_start'), eventKey)
    const quizCompletes = uniqueCount(byName('quiz_complete'), eventKey)
    const resultViews = uniqueCount(byName('result_view'), eventKey)
    const posterSaves = uniqueCount(byName('poster_save'), eventKey)
    const shareEvents = byName('share_click')
    const shareClicks = uniqueCount(shareEvents, eventKey)
    const shareCount = uniqueCount(shareEvents, item => item.inviteId || item.id)
    const detailViews = uniqueCount(byName('detail_view'), item => `${item.clientId}:${item.entityId}`)
    const favoriteAdds = uniqueCount(byName('atlas_favorite_add'), item => `${item.clientId}:${item.entityId}`)
    const resultLeaves = byName('result_leave').filter(item => item.durationMs > 0)
    const totalResultDurationMs = resultLeaves.reduce((sum, item) => sum + item.durationMs, 0)

    const activeByDate = new Map()
    byName('session_start').forEach((item) => {
      if (!activeByDate.has(item.date)) activeByDate.set(item.date, new Set())
      activeByDate.get(item.date).add(item.clientId)
    })

    const retention = offset => {
      let denominator = 0
      let numerator = 0
      activeByDate.forEach((clients, day) => {
        const returnDay = shiftDateKey(day, offset)
        if (!returnDay || returnDay > today || returnDay < from) return
        const returned = activeByDate.get(returnDay) || new Set()
        denominator += clients.size
        clients.forEach((clientId) => {
          if (returned.has(clientId)) numerator += 1
        })
      })
      return { numerator, denominator }
    }

    const nextDay = retention(1)
    const sevenDay = retention(7)
    const inviteShares = new Map()
    byName('invite_share').forEach((item) => {
      if (item.inviteId) inviteShares.set(item.inviteId, item.clientId)
    })
    const convertedInvites = new Set()
    byName('invite_open').forEach((item) => {
      const owner = inviteShares.get(item.inviteId)
      if (owner && owner !== item.clientId) convertedInvites.add(item.inviteId)
    })

    const metrics = [
      ratioMetric({
        key: 'homeToQuizRate', label: '首页进入测试率', numerator: quizStartSessions,
        denominator: homeViews, description: '进入测试的会话数 / 首页曝光会话数'
      }),
      ratioMetric({
        key: 'quizCompletionRate', label: '测试完成率', numerator: quizCompletes,
        denominator: quizStarts, description: '完成测试次数 / 开始测试次数'
      }),
      metric({
        key: 'resultStayDuration', label: '结果页平均停留时长',
        value: resultLeaves.length ? totalResultDurationMs / resultLeaves.length / 1000 : 0,
        unit: '秒', numerator: totalResultDurationMs / 1000, denominator: resultLeaves.length,
        description: '结果页离开事件记录的平均停留秒数'
      }),
      ratioMetric({
        key: 'posterSaveRate', label: '身份卡保存率', numerator: posterSaves,
        denominator: resultViews, description: '成功保存身份海报次数 / 结果页访问次数'
      }),
      ratioMetric({
        key: 'shareClickRate', label: '分享点击率', numerator: shareClicks,
        denominator: resultViews, description: '结果页分享次数 / 结果页访问次数'
      }),
      ratioMetric({
        key: 'atlasFavoriteRate', label: '图鉴收藏率', numerator: favoriteAdds,
        denominator: detailViews, description: '新增图鉴收藏数 / 图鉴详情访问数'
      }),
      ratioMetric({
        key: 'nextDayRetentionRate', label: '次日回访率', ...nextDay,
        description: '首日活跃且次日再次活跃的客户端占比'
      }),
      ratioMetric({
        key: 'sevenDayRetentionRate', label: '7日回访率', ...sevenDay,
        description: '首日活跃且第 7 日再次活跃的客户端占比'
      }),
      ratioMetric({
        key: 'inviteConversionRate', label: '邀请好友转化率', numerator: convertedInvites.size,
        denominator: inviteShares.size, description: '被新客户端打开的邀请数 / 发出的邀请数'
      })
    ]

    const trendStart = shiftDateKey(today, -6)
    const trend = Array.from({ length: 7 }, (_, index) => {
      const day = shiftDateKey(trendStart, index)
      const dayEvents = events.filter(item => item.date === day)
      const count = name => uniqueCount(dayEvents.filter(item => item.name === name), eventKey)
      return {
        date: day,
        activeUsers: uniqueCount(dayEvents.filter(item => item.name === 'session_start'), item => item.clientId),
        quizStarts: count('quiz_start'),
        quizCompletions: count('quiz_complete')
      }
    })

    return {
      days: safeDays,
      from,
      to: today,
      generatedAt: new Date().toISOString(),
      summary: {
        todayActiveUsers: (activeByDate.get(today) || new Set()).size,
        periodActiveUsers: uniqueCount(byName('session_start'), item => item.clientId),
        quizCompletions: quizCompletes,
        posterSaves,
        favoriteAdds,
        shareClicks: shareCount,
        totalEvents: events.length
      },
      metrics,
      trend
    }
  }
}

module.exports = {
  AnalyticsStore,
  EVENT_NAMES
}
