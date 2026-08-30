#!/usr/bin/env node

const fs = require('fs/promises')
const path = require('path')
const crypto = require('crypto')
const { Database, applySchemaFile } = require('../server/db')
const { BusinessStore, normalizeId, mysqlDateTime, stableUuid } = require('../server/business-store')
const { loadServerEnv } = require('../server/env')

const ROOT = path.resolve(__dirname, '..')
loadServerEnv({ cwd: ROOT })

const CONFIG_FILE = process.env.CONFIG_DATA_FILE
  ? path.resolve(process.env.CONFIG_DATA_FILE)
  : path.join(ROOT, 'data', 'config.json')
const ANALYTICS_FILE = process.env.ANALYTICS_DATA_FILE
  ? path.resolve(process.env.ANALYTICS_DATA_FILE)
  : path.join(ROOT, 'data', 'analytics.json')

const readJsonFile = async (file, fallback) => {
  try {
    const raw = await fs.readFile(file, 'utf8')
    return raw.trim() ? JSON.parse(raw) : fallback
  } catch (error) {
    if (error.code === 'ENOENT') return fallback
    throw error
  }
}

const safeText = (value, maxLength = 255) => String(value || '').trim().slice(0, maxLength)
const number = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}
const json = value => JSON.stringify(value === undefined ? null : value)

const migrateIdentitiesAndQuiz = async (database, config) => {
  const quiz = config.quiz || {}
  const identities = Array.isArray(quiz.identityCards) ? quiz.identityCards : []
  for (let index = 0; index < identities.length; index += 1) {
    const item = identities[index] || {}
    if (!item.type) continue
    await database.execute(`
      INSERT INTO identity_types (
        code, name, short_name, image_url, theme_json, sort_order, enabled
      ) VALUES (?, ?, ?, ?, ?, ?, 1)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        short_name = VALUES(short_name),
        image_url = VALUES(image_url),
        theme_json = VALUES(theme_json),
        sort_order = VALUES(sort_order),
        updated_at = CURRENT_TIMESTAMP(3)
    `, [
      safeText(item.type, 32),
      safeText(item.title || item.name || item.type, 80),
      safeText(item.title || item.name || item.type, 80),
      safeText(item.image, 800),
      json(item.theme || {}),
      index
    ])
  }

  const versionId = stableUuid('quiz-version:1')
  await database.execute(`
    INSERT INTO quiz_versions (id, version_no, title, description, status, published_at)
    VALUES (?, 1, ?, ?, 'published', CURRENT_TIMESTAMP(3))
    ON DUPLICATE KEY UPDATE
      title = VALUES(title),
      description = VALUES(description),
      status = 'published',
      updated_at = CURRENT_TIMESTAMP(3)
  `, [versionId, '默认身份测试题库', '从 config.json 迁移的八道身份测试题'])

  const questions = Array.isArray(quiz.questions) ? quiz.questions : []
  for (let qIndex = 0; qIndex < questions.length; qIndex += 1) {
    const question = questions[qIndex] || {}
    const questionKey = safeText(question.id || `q${qIndex + 1}`, 32)
    const questionId = stableUuid(`quiz-question:1:${questionKey}`)
    await database.execute(`
      INSERT INTO quiz_questions (
        id, quiz_version_id, question_key, title, title_lines_json,
        tip_title, tip_text, sort_order, enabled
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
      ON DUPLICATE KEY UPDATE
        title = VALUES(title),
        title_lines_json = VALUES(title_lines_json),
        tip_title = VALUES(tip_title),
        tip_text = VALUES(tip_text),
        sort_order = VALUES(sort_order),
        updated_at = CURRENT_TIMESTAMP(3)
    `, [
      questionId,
      versionId,
      questionKey,
      safeText(question.title, 500),
      json(question.titleLines || []),
      safeText(question.tipTitle, 80),
      safeText(question.tipText, 500),
      qIndex
    ])

    const options = Array.isArray(question.options) ? question.options : []
    for (let oIndex = 0; oIndex < options.length; oIndex += 1) {
      const option = options[oIndex] || {}
      const identityCode = safeText(option.type, 32)
      if (identityCode) {
        await database.execute(`
          INSERT INTO identity_types (code, name, short_name, enabled)
          VALUES (?, ?, ?, 1)
          ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP(3)
        `, [identityCode, identityCode, identityCode])
      }
      await database.execute(`
        INSERT INTO quiz_options (
          id, question_id, option_label, option_text, image_url,
          identity_code, score_weight, sort_order, enabled
        ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, 1)
        ON DUPLICATE KEY UPDATE
          option_text = VALUES(option_text),
          image_url = VALUES(image_url),
          identity_code = VALUES(identity_code),
          sort_order = VALUES(sort_order),
          updated_at = CURRENT_TIMESTAMP(3)
      `, [
        stableUuid(`quiz-option:1:${questionKey}:${option.label || oIndex}`),
        questionId,
        safeText(option.label || String.fromCharCode(65 + oIndex), 8),
        safeText(option.text, 300),
        safeText(option.image, 800),
        identityCode,
        oIndex
      ])
    }
  }

  return { identities: identities.length, questions: questions.length }
}

const migrateConfigEntries = async (database, config) => {
  const entries = [
    ['quiz.landing', 'quiz', (config.quiz || {}).landing || {}],
    ['quiz.answerPage', 'quiz', (config.quiz || {}).answerPage || {}],
    ['quiz.limitedReward', 'reward', (config.quiz || {}).limitedReward || {}],
    ['results.resultPage', 'result', (config.results || {}).resultPage || {}],
    ['atlas', 'atlas', config.atlas || {}],
    ['mine', 'mine', config.mine || {}],
    ['legal', 'legal', config.legal || {}],
    ['qrcode', 'qrcode', config.qrcode || {}]
  ]

  for (const [key, module, value] of entries) {
    await database.execute(`
      INSERT INTO app_config_entries (id, module, config_key, value_json, description)
      VALUES (?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        value_json = VALUES(value_json),
        description = VALUES(description),
        updated_at = CURRENT_TIMESTAMP(3)
    `, [stableUuid(`config:${key}`), module, key, json(value), `Migrated from config.json: ${key}`])
  }

  const profiles = ((config.results || {}).profiles) || {}
  for (const [type, profile] of Object.entries(profiles)) {
    const result = (profile || {}).result || {}
    const identityCode = safeText(type, 32)
    await database.execute(`
      INSERT INTO identity_types (code, name, short_name, enabled)
      VALUES (?, ?, ?, 1)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        short_name = VALUES(short_name),
        updated_at = CURRENT_TIMESTAMP(3)
    `, [identityCode, safeText(profile.name || result.title || type, 80), safeText(result.title || profile.name || type, 80)])
    await database.execute(`
      INSERT INTO identity_result_profiles (
        id, identity_code, version_no, title, subtitle, scene_label,
        hero_image_url, character_image_url, share_portrait_url,
        interpretation_json, poster_json, reveal_json, extra_json, status
      ) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')
      ON DUPLICATE KEY UPDATE
        title = VALUES(title),
        subtitle = VALUES(subtitle),
        scene_label = VALUES(scene_label),
        hero_image_url = VALUES(hero_image_url),
        character_image_url = VALUES(character_image_url),
        share_portrait_url = VALUES(share_portrait_url),
        interpretation_json = VALUES(interpretation_json),
        poster_json = VALUES(poster_json),
        reveal_json = VALUES(reveal_json),
        extra_json = VALUES(extra_json),
        updated_at = CURRENT_TIMESTAMP(3)
    `, [
      stableUuid(`identity-profile:${identityCode}:1`),
      identityCode,
      safeText(result.title || profile.name || identityCode, 100),
      safeText(result.subtitle, 255),
      safeText(result.sceneLabel, 120),
      safeText(result.heroImage, 800),
      safeText(result.characterImage, 800),
      safeText(result.sharePortrait, 800),
      json(result.interpretation || []),
      json(result.poster || {}),
      json(((config.results || {}).resultPage || {}).revealComplete || {}),
      json(result)
    ])
  }

  return { entries: entries.length, profiles: Object.keys(profiles).length }
}

const migrateUsersAndRecords = async (businessStore, config) => {
  const management = config.adminManagement || {}
  const users = Array.isArray(management.users) ? management.users : []
  for (const user of users) {
    await businessStore.upsertUser({
      id: user.id,
      openid: user.openid,
      nickname: user.nickname,
      boundPhone: user.boundPhone || user.phone,
      avatar: user.avatar,
      identity: user.identity,
      signature: user.signature,
      source: user.source || 'migration',
      remark: user.remark,
      registeredAt: user.registeredAt,
      lastActive: user.lastActive,
      favoriteCount: user.favoriteCount,
      quizCount: user.quizCount
    })
  }

  const records = Array.isArray(management.testRecords) ? management.testRecords : []
  for (const record of records) {
    await businessStore.saveTestRecord({
      ...record,
      recordId: record.id || record.recordId,
      source: record.source || 'migration'
    }, config)
  }

  return { users: users.length, testRecords: records.length }
}

const migrateFeedbacks = async (businessStore, config) => {
  const feedbacks = Array.isArray((config.adminManagement || {}).feedbacks)
    ? config.adminManagement.feedbacks
    : []
  for (const feedback of feedbacks) {
    await businessStore.createFeedback({
      ...feedback,
      type: feedback.type || feedback.category,
      source: feedback.source || 'migration'
    }, feedback.ip || '')
  }
  return { feedbacks: feedbacks.length }
}

const migrateRewardClaims = async (database, businessStore, config) => {
  const claims = Array.isArray((config.adminManagement || {}).rewardClaims)
    ? config.adminManagement.rewardClaims
    : []
  const { campaignId } = await database.transaction(tx => businessStore.ensureRewardCampaign(tx, config))
  let migratedRewardClaims = 0
  for (const claim of claims) {
    if (claim.source === 'poster-save-test') continue
    const id = normalizeId(claim.id || `claim-${claim.participantKey}`, 'reward-claim')
    const metadata = {
      source: claim.source || '',
      inviteId: claim.inviteId || '',
      friendClientId: claim.friendClientId || '',
      friendNickname: claim.friendNickname || '',
      friendAvatar: claim.friendAvatar || '',
      friendCompletedAt: claim.friendCompletedAt || '',
      posterSaveTestEventId: claim.posterSaveTestEventId || '',
      openid: claim.openid || '',
      nickname: claim.nickname || '',
      phone: claim.phone || ''
    }
    await database.execute(`
      INSERT INTO reward_claims (
        id, claim_no, participant_key, campaign_id, user_id, client_id,
        quiz_run_id, eligibility_source, reward_name, identity_name,
        match_percent, status, popup_status, claimed_at, processed_at,
        remark, handler_text, metadata_json
      ) VALUES (?, ?, ?, ?, NULL, ?, NULLIF(?, ''), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        reward_name = VALUES(reward_name),
        identity_name = VALUES(identity_name),
        match_percent = VALUES(match_percent),
        status = VALUES(status),
        popup_status = VALUES(popup_status),
        processed_at = VALUES(processed_at),
        remark = VALUES(remark),
        handler_text = VALUES(handler_text),
        metadata_json = VALUES(metadata_json),
        updated_at = CURRENT_TIMESTAMP(3)
    `, [
      id,
      claim.claimNo || `RC${Date.now()}${crypto.randomBytes(2).toString('hex')}`,
      claim.participantKey || `legacy:${id}`,
      campaignId,
      claim.userId || '',
      claim.testRecordId || '',
      claim.source === 'invite-completion' ? 'invite_completion' : 'manual',
      safeText(claim.rewardName, 160),
      safeText(claim.identityName, 120),
      number(claim.matchPercent, 0),
      claim.status && String(claim.status).includes('已') ? 'completed' : 'pending_address',
      claim.popupStatus || 'pending',
      claim.claimedAt ? mysqlDateTime(claim.claimedAt) : mysqlDateTime(),
      claim.processedAt ? mysqlDateTime(claim.processedAt) : null,
      safeText(claim.remark, 1000),
      safeText(claim.handler, 80),
      json(metadata)
    ])
    migratedRewardClaims += 1
  }
  return { rewardClaims: migratedRewardClaims }
}

const migrateAnalytics = async (database) => {
  const data = await readJsonFile(ANALYTICS_FILE, { events: [] })
  const events = Array.isArray(data.events) ? data.events : []
  let imported = 0
  for (const event of events) {
    if (!event.id || !event.name || !event.clientId) continue
    const occurredAt = mysqlDateTime(event.timestamp || event.receivedAt || new Date())
    const eventDate = safeText(event.date || occurredAt.slice(0, 10), 10)
    const result = await database.execute(`
      INSERT IGNORE INTO analytics_events (
        id, name, client_id, user_id, session_id, run_id, entity_id,
        invite_id, inviter_id, duration_ms, metadata_json, event_date,
        occurred_at, received_at, ip
      ) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      safeText(event.id, 120),
      safeText(event.name, 64),
      safeText(event.clientId, 128),
      safeText(event.sessionId, 128),
      safeText(event.runId, 128),
      safeText(event.entityId, 160),
      safeText(event.inviteId, 160),
      safeText(event.inviterId, 128),
      number(event.durationMs, 0),
      json(event.metadata || {}),
      eventDate,
      occurredAt,
      mysqlDateTime(event.receivedAt || event.timestamp || new Date()),
      safeText(event.ip, 96)
    ])
    imported += result.affectedRows || 0
  }
  return { analyticsEvents: imported }
}

const main = async () => {
  const database = new Database({
    env: {
      ...process.env,
      DB_ENABLED: 'true',
      DB_REQUIRED: 'true'
    }
  })
  const businessStore = new BusinessStore({ database })
  await database.ensure()
  const schema = await applySchemaFile(database)
  const config = await readJsonFile(CONFIG_FILE, {})

  const results = {
    schema,
    identitiesAndQuiz: await migrateIdentitiesAndQuiz(database, config),
    configEntries: await migrateConfigEntries(database, config),
    usersAndRecords: await migrateUsersAndRecords(businessStore, config),
    feedbacks: await migrateFeedbacks(businessStore, config),
    rewardClaims: await migrateRewardClaims(database, businessStore, config),
    analytics: await migrateAnalytics(database)
  }

  await database.close()
  console.log(JSON.stringify({ ok: true, results }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
