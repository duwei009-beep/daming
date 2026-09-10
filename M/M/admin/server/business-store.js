const crypto = require('crypto')

const pad = value => String(value).padStart(2, '0')

const safeText = (value, maxLength = 255) => String(value || '').trim().slice(0, maxLength)
const number = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}
const json = value => JSON.stringify(value === undefined ? null : value)
const parseJson = value => {
  if (!value) return null
  if (typeof value === 'object') return value
  try {
    return JSON.parse(value)
  } catch (error) {
    return null
  }
}

const stableUuid = (value) => {
  const hex = crypto.createHash('sha1').update(String(value || crypto.randomUUID())).digest('hex').slice(0, 32)
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32)
  ].join('-')
}

const normalizeId = (value, prefix = 'id') => {
  const text = safeText(value, 120)
  if (text && text.length <= 36) return text
  return stableUuid(`${prefix}:${text || crypto.randomUUID()}`)
}

const mysqlDateTime = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value || Date.now())
  const safe = Number.isNaN(date.getTime()) ? new Date() : date
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())} ${pad(safe.getHours())}:${pad(safe.getMinutes())}:${pad(safe.getSeconds())}.${String(safe.getMilliseconds()).padStart(3, '0')}`
}

const displayDate = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value || Date.now())
  const safe = Number.isNaN(date.getTime()) ? new Date() : date
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}`
}

const displayDateTime = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value || Date.now())
  const safe = Number.isNaN(date.getTime()) ? new Date() : date
  return `${displayDate(safe)} ${pad(safe.getHours())}:${pad(safe.getMinutes())}`
}

const rewardStatusToDb = value => {
  const status = safeText(value, 40)
  if (['已发放', '宸插彂鏀?'].includes(status)) return 'completed'
  if (['无法发放', '鏃犳硶鍙戞斁', '已拒绝'].includes(status)) return 'rejected'
  if (['待发货'].includes(status)) return 'to_ship'
  if (['已发货'].includes(status)) return 'shipped'
  if (['已领取', '已提交'].includes(status)) return 'address_submitted'
  return 'pending_address'
}

const rewardStatusFromDb = value => {
  if (value === 'completed' || value === 'shipped') return '已发放'
  if (value === 'rejected' || value === 'cancelled') return '无法发放'
  return '待发放'
}

const feedbackStatusToDb = value => {
  const status = safeText(value, 40)
  if (['处理中', '澶勭悊涓?'].includes(status)) return 'processing'
  if (['已处理', '宸插鐞?'].includes(status)) return 'resolved'
  if (['已关闭', '宸插叧闂?'].includes(status)) return 'ignored'
  return 'pending'
}

const feedbackStatusFromDb = value => {
  if (value === 'processing') return '处理中'
  if (value === 'resolved') return '已处理'
  if (value === 'ignored') return '已关闭'
  return '待处理'
}

const first = rows => (Array.isArray(rows) && rows.length ? rows[0] : null)

const normalizeMiniappPlatform = (payload = {}) => {
  const source = String(
    payload.platform
    || payload.authSource
    || payload.source
    || ''
  ).toLowerCase()
  if (/douyin|toutiao|\btt\b/.test(source)) return 'douyin'
  return 'wechat'
}

const defaultSourceForPlatform = platform => `miniapp-${platform || 'wechat'}`

const inferUserPlatform = (row = {}, profile = {}) => normalizeMiniappPlatform({
  platform: row.platform || profile.platform || '',
  authSource: profile.authSource || '',
  source: row.source || ''
})

class BusinessStore {
  constructor({ database }) {
    this.database = database
  }

  get isAvailable() {
    return Boolean(this.database && this.database.isAvailable)
  }

  async ensure() {
    return this.database ? this.database.ensure() : false
  }

  async ensureIdentity(tx, code, name = '') {
    const identityCode = safeText(code, 32)
    if (!identityCode) return null
    await tx.execute(`
      INSERT INTO identity_types (code, name, short_name, enabled)
      VALUES (?, ?, ?, 1)
      ON DUPLICATE KEY UPDATE
        name = IF(name = '' OR name IS NULL, VALUES(name), name),
        updated_at = CURRENT_TIMESTAMP(3)
    `, [identityCode, safeText(name || identityCode, 80), safeText(name || identityCode, 80)])
    return identityCode
  }

  async findUser(tx, { id, openid, unionid, phone, platform }) {
    const clauses = []
    const params = []
    const platformText = safeText(platform, 40)
    if (id) {
      if (platformText) {
        clauses.push('(id = ? AND platform = ?)')
        params.push(normalizeId(id, 'user'), platformText)
      } else {
        clauses.push('id = ?')
        params.push(normalizeId(id, 'user'))
      }
    }
    if (openid) {
      if (platformText) {
        clauses.push('(platform = ? AND openid = ?)')
        params.push(platformText, openid)
      } else {
        clauses.push('openid = ?')
        params.push(openid)
      }
    }
    if (unionid) {
      if (platformText) {
        clauses.push('(platform = ? AND unionid = ?)')
        params.push(platformText, unionid)
      } else {
        clauses.push('unionid = ?')
        params.push(unionid)
      }
    }
    if (phone) {
      if (platformText) {
        clauses.push('(platform = ? AND phone = ?)')
        params.push(platformText, phone)
      } else {
        clauses.push('phone = ?')
        params.push(phone)
      }
    }
    if (!clauses.length) return null
    return first(await tx.query(`
      SELECT * FROM users
      WHERE deleted_at IS NULL AND (${clauses.join(' OR ')})
      ORDER BY updated_at DESC
      LIMIT 1
    `, params))
  }

  mapUser(row, extra = {}) {
    if (!row) return null
    const profile = parseJson(row.profile_json) || {}
    const platform = inferUserPlatform(row, profile)
    return {
      id: row.id,
      platform,
      openid: row.openid || '',
      unionid: row.unionid || '',
      nickname: row.nickname || '',
      name: row.nickname || '',
      phone: row.phone || '',
      boundPhone: row.phone || '',
      registeredAt: displayDate(row.registered_at || row.created_at),
      favoriteCount: number(profile.favoriteCount, extra.favoriteCount || 0),
      quizCount: number(profile.quizCount, extra.quizCount || 0),
      status: row.status === 'normal' ? '正常' : row.status,
      lastActive: row.last_active_at ? displayDateTime(row.last_active_at) : '',
      identity: profile.identity || extra.identity || '',
      role: profile.role || '普通用户',
      avatar: row.avatar_url || '',
      avatarUrl: row.avatar_url || '',
      source: row.source || defaultSourceForPlatform(platform),
      authSource: profile.authSource || platform,
      wechatAuthorizedAt: profile.wechatAuthorizedAt || '',
      douyinAuthorizedAt: profile.douyinAuthorizedAt || '',
      phoneAuthorizedAt: profile.phoneAuthorizedAt || '',
      profileCompletedAt: profile.profileCompletedAt || '',
      phoneCountryCode: profile.phoneCountryCode || '',
      remark: row.remark || '',
      signature: row.signature || profile.signature || ''
    }
  }

  async upsertUser(payload = {}) {
    return this.database.transaction(async (tx) => {
      const platform = normalizeMiniappPlatform(payload)
      const defaultSource = defaultSourceForPlatform(platform)
      const payloadPhone = safeText(payload.boundPhone || payload.phone, 30)
      const payloadOpenid = safeText(payload.openid, 128)
      const payloadUnionid = safeText(payload.unionid, 128)
      const requestedId = payload.id
        || (payloadOpenid ? `${platform}:${payloadOpenid}` : '')
        || (payloadPhone ? `${platform}:${payloadPhone}` : '')
        || `u-${Date.now()}`
      const existing = await this.findUser(tx, {
        id: requestedId,
        openid: payloadOpenid,
        unionid: payloadUnionid,
        phone: payloadPhone,
        platform
      })
      const userId = existing ? existing.id : normalizeId(requestedId, 'user')
      const existingProfile = parseJson(existing && existing.profile_json) || {}
      const profile = {
        ...existingProfile,
        platform,
        favoriteCount: number(payload.favoriteCount, number(existingProfile.favoriteCount, 0)),
        quizCount: number(payload.quizCount ?? payload.testCount, number(existingProfile.quizCount, 0)),
        identity: safeText(payload.identity || existingProfile.identity, 120),
        role: safeText(payload.role || existingProfile.role || '普通用户', 80),
        signature: safeText(payload.signature || existingProfile.signature, 500),
        authSource: safeText(payload.authSource || existingProfile.authSource || platform, 40),
        wechatAuthorizedAt: safeText(payload.wechatAuthorizedAt || existingProfile.wechatAuthorizedAt || '', 40),
        douyinAuthorizedAt: safeText(payload.douyinAuthorizedAt || existingProfile.douyinAuthorizedAt || '', 40),
        phoneAuthorizedAt: safeText(payload.phoneAuthorizedAt || existingProfile.phoneAuthorizedAt || '', 40),
        profileCompletedAt: safeText(payload.profileCompletedAt || existingProfile.profileCompletedAt || '', 40),
        phoneCountryCode: safeText(payload.phoneCountryCode || existingProfile.phoneCountryCode || '', 12)
      }
      const registeredAt = mysqlDateTime(payload.registeredAt || payload.registerTime || existing?.registered_at || new Date())
      const lastActiveAt = mysqlDateTime(payload.lastActive || payload.lastActiveAt || new Date())

      if (existing) {
        await tx.execute(`
          UPDATE users
          SET
            platform = ?,
            openid = COALESCE(NULLIF(?, ''), openid),
            unionid = COALESCE(NULLIF(?, ''), unionid),
            nickname = ?,
            avatar_url = ?,
            phone = COALESCE(NULLIF(?, ''), phone),
            signature = ?,
            source = ?,
            remark = ?,
            profile_json = ?,
            last_active_at = ?,
            updated_at = CURRENT_TIMESTAMP(3)
          WHERE id = ?
        `, [
          platform,
          payloadOpenid,
          payloadUnionid,
          safeText(payload.nickname || payload.name || existing.nickname || '', 80),
          safeText(payload.avatar || payload.avatarUrl || existing.avatar_url || '', 800),
          payloadPhone,
          safeText(payload.signature || existing.signature || profile.signature || '', 500),
          safeText(payload.source || existing.source || defaultSource, 80),
          safeText(payload.remark || existing.remark || '', 500),
          json(profile),
          lastActiveAt,
          userId
        ])
      } else {
        await tx.execute(`
          INSERT INTO users (
            id, platform, openid, unionid, nickname, avatar_url, phone, signature, status, source, remark,
            profile_json, registered_at, last_active_at
          ) VALUES (?, ?, NULLIF(?, ''), NULLIF(?, ''), ?, ?, ?, ?, 'normal', ?, ?, ?, ?, ?)
        `, [
          userId,
          platform,
          payloadOpenid,
          payloadUnionid,
          safeText(payload.nickname || payload.name || '', 80),
          safeText(payload.avatar || payload.avatarUrl || '', 800),
          payloadPhone,
          safeText(payload.signature || '', 500),
          safeText(payload.source || defaultSource, 80),
          safeText(payload.remark || '', 500),
          json(profile),
          registeredAt,
          lastActiveAt
        ])
      }

      if (payload.clientId) {
        await tx.execute(`
          INSERT INTO user_devices (id, user_id, client_id, platform, last_seen_at)
          VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP(3))
          ON DUPLICATE KEY UPDATE
            user_id = VALUES(user_id),
            platform = VALUES(platform),
            last_seen_at = CURRENT_TIMESTAMP(3),
            updated_at = CURRENT_TIMESTAMP(3)
        `, [normalizeId(`device:${payload.clientId}`, 'device'), userId, safeText(payload.clientId, 128), platform])
      }

      const row = first(await tx.query('SELECT * FROM users WHERE id = ?', [userId]))
      return this.mapUser(row, profile)
    })
  }

  async listUsers() {
    const rows = await this.database.query(`
      SELECT
        u.*,
        COALESCE(q.quizCount, 0) AS quizCount,
        COALESCE(f.favoriteCount, 0) AS favoriteCount,
        COALESCE((
          SELECT t.name
          FROM quiz_runs qr
          LEFT JOIN identity_types t ON t.code = qr.result_identity_code
          WHERE qr.user_id = u.id AND qr.deleted_at IS NULL AND qr.result_identity_code IS NOT NULL
          ORDER BY qr.created_at DESC
          LIMIT 1
        ), '') AS identity
      FROM users u
      LEFT JOIN (
        SELECT user_id, COUNT(DISTINCT id) AS quizCount
        FROM quiz_runs
        WHERE deleted_at IS NULL
        GROUP BY user_id
      ) q ON q.user_id = u.id
      LEFT JOIN (
        SELECT user_id, COUNT(DISTINCT id) AS favoriteCount
        FROM user_favorites
        WHERE deleted_at IS NULL
        GROUP BY user_id
      ) f ON f.user_id = u.id
      WHERE u.deleted_at IS NULL
      ORDER BY COALESCE(u.last_active_at, u.created_at) DESC
      LIMIT 1000
    `)
    return rows.map(row => this.mapUser(row, {
      quizCount: row.quizCount,
      favoriteCount: row.favoriteCount,
      identity: row.identity
    }))
  }

  async saveTestRecord(payload = {}, config = {}) {
    return this.database.transaction(async (tx) => {
      const platform = normalizeMiniappPlatform(payload)
      const defaultSource = defaultSourceForPlatform(platform)
      const answers = Array.isArray(payload.answers) ? payload.answers : []
      const payloadPhone = safeText(payload.boundPhone || payload.phone, 30)
      const payloadOpenid = safeText(payload.openid, 128)
      const requestedUserId = payload.userId
        || payload.id
        || (payloadOpenid ? `${platform}:${payloadOpenid}` : '')
        || (payloadPhone ? `${platform}:${payloadPhone}` : '')
        || `u-${Date.now()}`
      const createdAt = mysqlDateTime(payload.createdAt || payload.finishedAt || payload.time || new Date())
      const recordId = normalizeId(payload.recordId || payload.id || `tr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`, 'quiz-run')
      const payloadResult = payload.result || {}
      const identityName = safeText(
        payload.identityName
        || payload.identity
        || payload.resultName
        || (payloadResult && typeof payloadResult === 'object' ? (payloadResult.title || payloadResult.name) : '')
        || '',
        120
      )
      const identityType = safeText(payload.identityType || payload.type || payload.resultType || payloadResult.type || '', 32)
      if (identityType) await this.ensureIdentity(tx, identityType, identityName || identityType)
      const user = await this.upsertUser({
        id: requestedUserId,
        openid: payloadOpenid,
        boundPhone: payloadPhone,
        nickname: payload.nickname || payload.name,
        avatar: payload.avatar,
        identity: identityName,
        platform,
        authSource: payload.authSource || platform,
        source: payload.source || defaultSource,
        remark: payload.remark,
        clientId: payload.clientId
      })
      const duration = number(payload.duration || payload.durationSeconds, 0)
      const answerCount = number(payload.answerCount, answers.length)
      const score = number(payload.score, answers.length)
      const matchPercent = Math.max(0, Math.min(100, number(payload.matchPercent ?? payloadResult.matchPercent, 0)))

      await tx.execute(`
        INSERT INTO quiz_runs (
          id, run_id, user_id, client_id, status, started_at, completed_at,
          duration_seconds, answer_count, score, result_identity_code,
          match_percent, source, raw_result_json, remark, created_at
        ) VALUES (?, ?, ?, ?, 'completed', ?, ?, ?, ?, ?, NULLIF(?, ''), ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          user_id = VALUES(user_id),
          client_id = VALUES(client_id),
          status = 'completed',
          completed_at = VALUES(completed_at),
          duration_seconds = VALUES(duration_seconds),
          answer_count = VALUES(answer_count),
          score = VALUES(score),
          result_identity_code = VALUES(result_identity_code),
          match_percent = VALUES(match_percent),
          source = VALUES(source),
          raw_result_json = VALUES(raw_result_json),
          remark = VALUES(remark),
          updated_at = CURRENT_TIMESTAMP(3),
          deleted_at = NULL
      `, [
        recordId,
        safeText(payload.runId || payload.recordId || recordId, 128),
        user.id,
        safeText(payload.clientId || '', 128),
        createdAt,
        createdAt,
        duration,
        answerCount,
        score,
        identityType,
        matchPercent,
        safeText(payload.source || defaultSource, 80),
        json(payloadResult),
        safeText(payload.remark || '', 500),
        createdAt
      ])

      await tx.execute('DELETE FROM quiz_answers WHERE quiz_run_id = ?', [recordId])
      for (let index = 0; index < answers.length; index += 1) {
        const answer = answers[index] || {}
        const answerIdentity = safeText(answer.type || answer.identityType || '', 32)
        if (answerIdentity) await this.ensureIdentity(tx, answerIdentity, answerIdentity)
        await tx.execute(`
          INSERT INTO quiz_answers (
            id, quiz_run_id, question_key, question_text, option_label,
            answer_text, identity_code, score_weight, answered_at
          ) VALUES (?, ?, ?, ?, ?, ?, NULLIF(?, ''), ?, ?)
        `, [
          normalizeId(`${recordId}:answer:${index}`, 'quiz-answer'),
          recordId,
          safeText(answer.questionId || answer.questionKey || `q${index + 1}`, 32),
          safeText(answer.question || answer.title || '', 500),
          safeText(answer.label || answer.optionLabel || '', 8),
          safeText(answer.answer || answer.text || '', 300),
          answerIdentity,
          number(answer.weight || answer.scoreWeight, 1),
          createdAt
        ])
      }

      await this.ensureRewardClaimForTestRecord(tx, config, {
        id: recordId,
        userId: user.id,
        openid: payloadOpenid,
        nickname: payload.nickname || payload.name || user.nickname,
        phone: payloadPhone,
        identityName,
        identityType,
        matchPercent,
        createdAt,
        result: payloadResult,
        source: payload.source || defaultSource
      })

      return this.getTestRecordById(recordId, tx)
    })
  }

  mapTestRecord(row, answers = []) {
    const rawResult = parseJson(row.raw_result_json) || {}
    return {
      id: row.id,
      userId: row.user_id || '',
      openid: row.openid || '',
      nickname: row.nickname || '',
      phone: row.phone || '',
      boundPhone: row.phone || '',
      identityName: row.identity_name || rawResult.title || rawResult.name || '',
      identityType: row.result_identity_code || rawResult.type || '',
      score: number(row.score, answers.length),
      answerCount: number(row.answer_count, answers.length),
      duration: number(row.duration_seconds, 0),
      durationText: row.duration_seconds ? `${row.duration_seconds}秒` : '',
      status: row.status === 'completed' ? '已完成' : row.status,
      createdAt: displayDateTime(row.created_at || row.completed_at),
      platform: row.platform || inferUserPlatform(row, rawResult),
      source: row.source || '',
      answers,
      result: rawResult,
      remark: row.remark || ''
    }
  }

  async getTestRecordById(id, tx = this.database) {
    const row = first(await tx.query(`
      SELECT
        r.*,
        u.openid,
        u.platform,
        u.nickname,
        u.phone,
        COALESCE(t.name, '') AS identity_name
      FROM quiz_runs r
      LEFT JOIN users u ON u.id = r.user_id
      LEFT JOIN identity_types t ON t.code = r.result_identity_code
      WHERE r.id = ? AND r.deleted_at IS NULL
      LIMIT 1
    `, [id]))
    if (!row) return null
    const answers = await tx.query(`
      SELECT
        question_key AS questionId,
        question_text AS question,
        answer_text AS answer,
        identity_code AS type
      FROM quiz_answers
      WHERE quiz_run_id = ?
      ORDER BY answered_at ASC, id ASC
    `, [id])
    return this.mapTestRecord(row, answers)
  }

  async listTestRecords({ userId = '', openid = '', phone = '', platform = '' } = {}) {
    const clauses = ['r.deleted_at IS NULL']
    const params = []
    const platformText = safeText(platform, 40)
    if (userId) {
      clauses.push('r.user_id = ?')
      params.push(normalizeId(userId, 'user'))
    }
    if (openid) {
      clauses.push('u.openid = ?')
      params.push(openid)
    }
    if (phone) {
      clauses.push('u.phone = ?')
      params.push(phone)
    }
    if (platformText) {
      clauses.push('u.platform = ?')
      params.push(platformText)
    }
    const rows = await this.database.query(`
      SELECT
        r.*,
        u.openid,
        u.platform,
        u.nickname,
        u.phone,
        COALESCE(t.name, '') AS identity_name
      FROM quiz_runs r
      LEFT JOIN users u ON u.id = r.user_id
      LEFT JOIN identity_types t ON t.code = r.result_identity_code
      WHERE ${clauses.join(' AND ')}
      ORDER BY r.created_at DESC
      LIMIT 1000
    `, params)
    return Promise.all(rows.map(row => this.getTestRecordById(row.id)))
  }

  async deleteTestRecords({ userId = '', openid = '', phone = '', platform = '' } = {}) {
    const records = await this.listTestRecords({ userId, openid, phone, platform })
    if (records.length) {
      await this.database.execute(
        `UPDATE quiz_runs SET deleted_at = CURRENT_TIMESTAMP(3), status = 'deleted' WHERE id IN (${records.map(() => '?').join(',')})`,
        records.map(item => item.id)
      )
    }
    return this.listAllTestRecords()
  }

  async listAllTestRecords() {
    return this.listTestRecords({})
  }

  async completedQuizRunCount() {
    const row = first(await this.database.query(`
      SELECT COUNT(*) AS count
      FROM quiz_runs
      WHERE deleted_at IS NULL AND status = 'completed'
    `))
    return number(row && row.count, 0)
  }

  async ensureRewardCampaign(tx, config = {}) {
    const settings = (((config || {}).quiz || {}).limitedReward) || {}
    const campaignId = stableUuid('reward-campaign:limited-reward')
    const totalQuota = Math.max(0, Math.floor(number(settings.totalQuota, 200)))
    await tx.execute(`
      INSERT INTO reward_campaigns (
        id, campaign_key, name, title, description, total_quota,
        rules_json, popup_config_json, status
      ) VALUES (?, 'limited-reward', ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        title = VALUES(title),
        description = VALUES(description),
        total_quota = VALUES(total_quota),
        rules_json = VALUES(rules_json),
        popup_config_json = VALUES(popup_config_json),
        status = VALUES(status),
        updated_at = CURRENT_TIMESTAMP(3)
    `, [
      campaignId,
      safeText(settings.rewardName || settings.title || '大明限定周边', 120),
      safeText(settings.title || '限量周边', 160),
      safeText(settings.highlight || settings.heading || '', 500),
      totalQuota,
      json(settings),
      json(settings),
      settings.enabled === false ? 'disabled' : 'enabled'
    ])
    return { campaignId, totalQuota, settings }
  }

  async rewardClaimCount(tx, campaignId) {
    const row = first(await tx.query(`
      SELECT COUNT(*) AS count
      FROM reward_claims
      WHERE campaign_id = ? AND status <> 'cancelled'
    `, [campaignId]))
    return number(row && row.count, 0)
  }

  async ensureRewardClaimForTestRecord(tx, config = {}, record = {}) {
    const { campaignId, totalQuota, settings } = await this.ensureRewardCampaign(tx, config)
    if (settings.enabled === false || totalQuota <= 0) return null
    const participantKey = record.userId
      ? `user:${record.userId}`
      : (record.openid ? `openid:${record.openid}` : `record:${record.id}`)
    const existing = first(await tx.query('SELECT * FROM reward_claims WHERE participant_key = ? LIMIT 1', [participantKey]))
    if (existing) return existing
    if (await this.rewardClaimCount(tx, campaignId) >= totalQuota) return null
    const claimId = normalizeId(`claim-${record.id}`, 'reward-claim')
    await tx.execute(`
      INSERT INTO reward_claims (
        id, claim_no, participant_key, campaign_id, user_id, client_id,
        quiz_run_id, eligibility_source, reward_name, identity_name,
        match_percent, status, popup_status, claimed_at, remark, metadata_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'beta_benefit', ?, ?, ?, 'pending_address', 'pending', ?, '', ?)
    `, [
      claimId,
      `RC${Date.now()}${crypto.randomBytes(2).toString('hex')}`,
      participantKey,
      campaignId,
      record.userId || null,
      '',
      record.id,
      safeText(settings.rewardName || settings.title || '大明限定周边', 160),
      safeText(record.identityName || '', 120),
      number(record.matchPercent, 0),
      record.createdAt || mysqlDateTime(),
      json({
        source: record.source || 'quiz-record',
        openid: record.openid || '',
        nickname: record.nickname || '',
        phone: record.phone || '',
        identityType: record.identityType || ''
      })
    ])
    return first(await tx.query('SELECT * FROM reward_claims WHERE id = ?', [claimId]))
  }

  async ensureInviteRewardClaim(clientId, completedInvite, config = {}) {
    if (!clientId || !completedInvite) return null
    if (completedInvite.source === 'poster-save-test') return null
    return this.database.transaction(async (tx) => {
      const { campaignId, totalQuota, settings } = await this.ensureRewardCampaign(tx, config)
      if (settings.enabled === false || totalQuota <= 0) return null
      const participantKey = `invite-reward:${clientId}`
      const existing = first(await tx.query('SELECT * FROM reward_claims WHERE participant_key = ? LIMIT 1', [participantKey]))
      const metadata = {
        source: 'invite-completion',
        inviteId: completedInvite.inviteId || '',
        friendClientId: completedInvite.clientId || '',
        friendNickname: completedInvite.nickname || '微信好友',
        friendAvatar: completedInvite.avatar || '',
        friendCompletedAt: completedInvite.invitedAt || ''
      }
      if (existing) {
        const oldMetadata = parseJson(existing.metadata_json) || {}
        await tx.execute(`
          UPDATE reward_claims
          SET
            metadata_json = ?,
            updated_at = CURRENT_TIMESTAMP(3)
          WHERE id = ?
        `, [json({ ...oldMetadata, ...metadata }), existing.id])
        return this.getRewardClaimById(existing.id, tx)
      }
      if (await this.rewardClaimCount(tx, campaignId) >= totalQuota) return null
      const claimId = normalizeId(`claim-invite-${crypto.createHash('sha1').update(clientId).digest('hex').slice(0, 16)}`, 'reward-claim')
      await tx.execute(`
        INSERT INTO reward_claims (
          id, claim_no, participant_key, campaign_id, user_id, client_id,
          eligibility_source, reward_name, identity_name, match_percent,
          status, popup_status, claimed_at, remark, metadata_json
        ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, 0, 'pending_address', 'pending', CURRENT_TIMESTAMP(3), ?, ?)
      `, [
        claimId,
        `RC${Date.now()}${crypto.randomBytes(2).toString('hex')}`,
        participantKey,
        campaignId,
        clientId,
        'invite_completion',
        safeText(settings.rewardName || settings.title || '大明限定周边', 160),
        '邀请好友完成测试',
        '好友完成身份测试后自动获得限量周边领取资格',
        json(metadata)
      ])
      return this.getRewardClaimById(claimId, tx)
    })
  }

  mapRewardClaim(row) {
    if (!row) return null
    const metadata = parseJson(row.metadata_json) || {}
    const address = parseJson(row.address_json) || {}
    return {
      id: row.id,
      participantKey: row.participant_key,
      testRecordId: row.quiz_run_id || '',
      userId: row.user_id || row.client_id || '',
      openid: metadata.openid || '',
      nickname: metadata.nickname || '邀请用户',
      phone: address.phone || metadata.phone || '',
      identityName: row.identity_name || '',
      matchPercent: number(row.match_percent, 0),
      claimedAt: row.claimed_at ? displayDateTime(row.claimed_at) : displayDateTime(row.created_at),
      rewardName: row.reward_name || '',
      status: rewardStatusFromDb(row.status),
      handler: row.handler || row.handler_text || '',
      remark: row.remark || '',
      processedAt: row.processed_at ? displayDateTime(row.processed_at) : '',
      source: metadata.source || row.eligibility_source || '',
      inviteId: metadata.inviteId || '',
      friendClientId: metadata.friendClientId || '',
      friendNickname: metadata.friendNickname || '',
      friendAvatar: metadata.friendAvatar || '',
      friendCompletedAt: metadata.friendCompletedAt || '',
      posterSaveTestEventId: metadata.posterSaveTestEventId || '',
      popupStatus: row.popup_status || 'pending',
      popupCreatedAt: row.created_at ? displayDateTime(row.created_at) : '',
      popupClaimedAt: row.claimed_at && row.popup_status === 'claimed' ? displayDateTime(row.claimed_at) : '',
      recipientName: address.receiverName || '',
      shippingRegion: [address.province, address.city, address.district].filter(Boolean).join(' ') || address.region || '',
      shippingAddress: address.detailAddress || '',
      shippingRemark: address.remark || '',
      shippingInfo: address.receiverName ? {
        recipientName: address.receiverName || '',
        phone: address.phone || '',
        region: [address.province, address.city, address.district].filter(Boolean).join(' ') || address.region || '',
        regionArray: [address.province, address.city, address.district].filter(Boolean),
        address: address.detailAddress || '',
        remark: address.remark || '',
        submittedAt: address.submittedAt || ''
      } : undefined
    }
  }

  async getRewardClaimById(id, tx = this.database) {
    const row = first(await tx.query(`
      SELECT
        c.*,
        a.receiver_name,
        a.phone AS address_phone,
        a.province,
        a.city,
        a.district,
        a.detail_address,
        a.remark AS address_remark,
        JSON_OBJECT(
          'receiverName', a.receiver_name,
          'phone', a.phone,
          'province', a.province,
          'city', a.city,
          'district', a.district,
          'detailAddress', a.detail_address,
          'remark', a.remark,
          'submittedAt', DATE_FORMAT(c.address_submitted_at, '%Y-%m-%d %H:%i')
        ) AS address_json,
        COALESCE(NULLIF(adm.display_name, ''), c.handler_text) AS handler
      FROM reward_claims c
      LEFT JOIN reward_claim_addresses a ON a.claim_id = c.id
      LEFT JOIN admin_accounts adm ON adm.id = c.handler_admin_id
      WHERE c.id = ?
      LIMIT 1
    `, [id]))
    return this.mapRewardClaim(row)
  }

  async listRewardClaims(config = {}) {
    await this.database.transaction(tx => this.ensureRewardCampaign(tx, config))
    const rows = await this.database.query(`
      SELECT
        c.*,
        JSON_OBJECT(
          'receiverName', a.receiver_name,
          'phone', a.phone,
          'province', a.province,
          'city', a.city,
          'district', a.district,
          'detailAddress', a.detail_address,
          'remark', a.remark,
          'submittedAt', DATE_FORMAT(c.address_submitted_at, '%Y-%m-%d %H:%i')
        ) AS address_json,
        COALESCE(NULLIF(adm.display_name, ''), c.handler_text) AS handler
      FROM reward_claims c
      LEFT JOIN reward_claim_addresses a ON a.claim_id = c.id
      LEFT JOIN admin_accounts adm ON adm.id = c.handler_admin_id
      ORDER BY c.created_at DESC
      LIMIT 1000
    `)
    return rows.map(row => this.mapRewardClaim(row))
  }

  async rewardSummary(config = {}) {
    const { campaignId, totalQuota } = await this.database.transaction(tx => this.ensureRewardCampaign(tx, config))
    const claimedCount = await this.rewardClaimCount(this.database, campaignId)
    return {
      totalQuota,
      claimedCount: Math.min(totalQuota, claimedCount),
      remainingCount: Math.max(0, totalQuota - claimedCount)
    }
  }

  async claimRewardPopup(id, payload = {}) {
    const clientId = safeText(payload.clientId, 128)
    const shippingInfo = {
      receiverName: safeText(payload.recipientName || payload.receiver, 80),
      phone: safeText(payload.phone, 30),
      region: safeText(payload.region, 120),
      regionArray: Array.isArray(payload.regionArray)
        ? payload.regionArray.map(item => safeText(item, 80)).filter(Boolean).slice(0, 3)
        : [],
      detailAddress: safeText(payload.address || payload.detailAddress, 500),
      remark: safeText(payload.remark, 500)
    }
    return this.database.transaction(async (tx) => {
      const claim = first(await tx.query(`
        SELECT * FROM reward_claims
        WHERE id = ? AND (? = '' OR participant_key = ? OR client_id = ?)
        LIMIT 1
      `, [id, clientId, `invite-reward:${clientId}`, clientId]))
      if (!claim) return null
      const hasAddress = Boolean(shippingInfo.receiverName || shippingInfo.phone || shippingInfo.region || shippingInfo.detailAddress || shippingInfo.remark)
      if (hasAddress) {
        await tx.execute(`
          INSERT INTO reward_claim_addresses (
            id, claim_id, receiver_name, phone, province, city, district, detail_address, remark
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            receiver_name = VALUES(receiver_name),
            phone = VALUES(phone),
            province = VALUES(province),
            city = VALUES(city),
            district = VALUES(district),
            detail_address = VALUES(detail_address),
            remark = VALUES(remark),
            updated_at = CURRENT_TIMESTAMP(3)
        `, [
          normalizeId(`address:${id}`, 'claim-address'),
          id,
          shippingInfo.receiverName,
          shippingInfo.phone,
          shippingInfo.regionArray[0] || '',
          shippingInfo.regionArray[1] || '',
          shippingInfo.regionArray[2] || shippingInfo.region,
          shippingInfo.detailAddress,
          shippingInfo.remark
        ])
      }
      await tx.execute(`
        UPDATE reward_claims
        SET
          popup_status = 'claimed',
          status = IF(?, 'address_submitted', status),
          claimed_at = COALESCE(claimed_at, CURRENT_TIMESTAMP(3)),
          address_submitted_at = IF(?, CURRENT_TIMESTAMP(3), address_submitted_at),
          updated_at = CURRENT_TIMESTAMP(3)
        WHERE id = ?
      `, [hasAddress ? 1 : 0, hasAddress ? 1 : 0, id])
      return this.getRewardClaimById(id, tx)
    })
  }

  async updateRewardClaim(id, payload = {}) {
    const status = rewardStatusToDb(payload.status)
    return this.database.transaction(async (tx) => {
      const existing = first(await tx.query('SELECT id FROM reward_claims WHERE id = ? LIMIT 1', [id]))
      if (!existing) return null
      await tx.execute(`
        UPDATE reward_claims
        SET
          status = ?,
          handler_text = ?,
          remark = ?,
          processed_at = IF(? = 'pending_address', NULL, COALESCE(processed_at, CURRENT_TIMESTAMP(3))),
          updated_at = CURRENT_TIMESTAMP(3)
        WHERE id = ?
      `, [status, safeText(payload.handler, 80), safeText(payload.remark, 1000), status, id])
      return this.getRewardClaimById(id, tx)
    })
  }

  async createFeedback(payload = {}, ip = '') {
    const platform = normalizeMiniappPlatform(payload)
    const defaultSource = defaultSourceForPlatform(platform)
    const content = safeText(payload.content, 500)
    const id = normalizeId(`fb-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`, 'feedback')
    const payloadOpenid = safeText(payload.openid || '', 128)
    const rawUserId = safeText(
      payload.userId
      || payload.id
      || (payloadOpenid ? `${platform}:${payloadOpenid}` : '')
      || payload.clientId,
      128
    )
    const userId = rawUserId ? normalizeId(rawUserId, 'user') : null
    return this.database.transaction(async (tx) => {
      if (userId) {
        await tx.execute(`
          INSERT INTO users (
            id, platform, openid, nickname, avatar_url, phone, status, source, remark,
            profile_json, registered_at, last_active_at
          ) VALUES (?, ?, NULLIF(?, ''), ?, ?, ?, 'normal', ?, '', ?, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))
          ON DUPLICATE KEY UPDATE
            openid = COALESCE(NULLIF(VALUES(openid), ''), openid),
            platform = VALUES(platform),
            nickname = COALESCE(NULLIF(VALUES(nickname), ''), nickname),
            avatar_url = COALESCE(NULLIF(VALUES(avatar_url), ''), avatar_url),
            phone = COALESCE(NULLIF(VALUES(phone), ''), phone),
            last_active_at = CURRENT_TIMESTAMP(3),
            updated_at = CURRENT_TIMESTAMP(3)
        `, [
          userId,
          platform,
          payloadOpenid,
          safeText(payload.nickname || payload.name || '', 80),
          safeText(payload.avatar || payload.avatarUrl || '', 800),
          safeText(payload.boundPhone || payload.phone || '', 30),
          safeText(payload.source || defaultSource, 80),
          json({ role: 'miniapp', platform, authSource: platform })
        ])
      }
      await tx.execute(`
      INSERT INTO feedbacks (
        id, user_id, client_id, category, content, contact, source_page,
        status, handler_text, reply_text, client_ip, remark, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(3))
    `, [
      id,
      userId,
      safeText(payload.clientId, 128),
      safeText(payload.type || payload.category || '其他', 80),
      content,
      safeText(payload.contact, 120),
      safeText(payload.source || defaultSource, 120),
      feedbackStatusToDb(payload.status),
      safeText(payload.handler, 80),
      safeText(payload.reply, 1000),
      safeText(ip, 96),
      safeText(payload.remark, 1000)
    ])
    const images = (Array.isArray(payload.images) ? payload.images : []).filter(Boolean).slice(0, 3)
    for (let index = 0; index < images.length; index += 1) {
      await tx.execute(`
        INSERT INTO feedback_attachments (id, feedback_id, url, sort_order)
        VALUES (?, ?, ?, ?)
      `, [normalizeId(`${id}:image:${index}`, 'feedback-attachment'), id, safeText(images[index], 800), index])
    }
      return this.getFeedbackById(id, tx)
    })
  }

  mapFeedback(row, images = []) {
    if (!row) return null
    return {
      id: row.id,
      userId: row.user_id || '',
      openid: row.openid || '',
      nickname: row.nickname || '',
      phone: row.phone || '',
      platform: row.platform || inferUserPlatform(row),
      type: row.category || '其他',
      content: row.content || '',
      images,
      contact: row.contact || '',
      status: feedbackStatusFromDb(row.status),
      reply: row.reply || row.reply_text || row.remark || '',
      handler: row.handler || row.handler_text || '',
      createdAt: displayDateTime(row.created_at),
      updatedAt: displayDateTime(row.updated_at || row.created_at),
      processedAt: row.processed_at ? displayDateTime(row.processed_at) : '',
      source: row.source_page || '',
      ip: row.client_ip || ''
    }
  }

  async getFeedbackById(id, tx = this.database) {
    const row = first(await tx.query(`
      SELECT f.*, u.openid, u.platform, u.nickname, u.phone, COALESCE(NULLIF(adm.display_name, ''), f.handler_text) AS handler
      FROM feedbacks f
      LEFT JOIN users u ON u.id = f.user_id
      LEFT JOIN admin_accounts adm ON adm.id = f.handler_admin_id
      WHERE f.id = ?
      LIMIT 1
    `, [id]))
    if (!row) return null
    const images = (await tx.query('SELECT url FROM feedback_attachments WHERE feedback_id = ? ORDER BY sort_order ASC', [id]))
      .map(item => item.url)
    return this.mapFeedback(row, images)
  }

  async listFeedbacks() {
    const rows = await this.database.query(`
      SELECT f.*, u.openid, u.platform, u.nickname, u.phone, COALESCE(NULLIF(adm.display_name, ''), f.handler_text) AS handler
      FROM feedbacks f
      LEFT JOIN users u ON u.id = f.user_id
      LEFT JOIN admin_accounts adm ON adm.id = f.handler_admin_id
      ORDER BY f.created_at DESC
      LIMIT 1000
    `)
    return Promise.all(rows.map(row => this.getFeedbackById(row.id)))
  }

  async updateFeedback(id, payload = {}) {
    const status = feedbackStatusToDb(payload.status)
    return this.database.transaction(async (tx) => {
      const existing = first(await tx.query('SELECT id FROM feedbacks WHERE id = ? LIMIT 1', [id]))
      if (!existing) return null
      await tx.execute(`
        UPDATE feedbacks
        SET
          status = ?,
          handler_text = ?,
          reply_text = ?,
          remark = ?,
          processed_at = IF(? IN ('resolved', 'ignored'), COALESCE(processed_at, CURRENT_TIMESTAMP(3)), NULL),
          updated_at = CURRENT_TIMESTAMP(3)
        WHERE id = ?
      `, [
        status,
        safeText(payload.handler, 80),
        safeText(payload.reply, 1000),
        safeText(payload.remark, 1000),
        status,
        id
      ])
      return this.getFeedbackById(id, tx)
    })
  }
}

module.exports = {
  BusinessStore,
  stableUuid,
  normalizeId,
  mysqlDateTime
}
