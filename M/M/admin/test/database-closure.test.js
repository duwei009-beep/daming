const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const test = require('node:test')
const { BusinessStore } = require('../server/business-store')

const projectRoot = path.resolve(__dirname, '..')

class FakeDatabase {
  constructor(kind) {
    this.kind = kind
    this.executed = []
    this.queries = []
  }

  get isAvailable() {
    return true
  }

  async transaction(callback) {
    return callback(this)
  }

  async execute(sql, params = []) {
    this.executed.push({ sql, params })
    return { affectedRows: 1 }
  }

  async query(sql, params = []) {
    this.queries.push({ sql, params })
    if (/SELECT \* FROM users\s+WHERE id = \?/.test(sql)) {
      return [{
        id: params[0],
        openid: 'openid-1',
        platform: 'wechat',
        nickname: 'tester',
        avatar_url: '',
        phone: '13800000000',
        signature: '愿看山河',
        status: 'normal',
        source: 'miniapp',
        remark: '',
        profile_json: '{}',
        registered_at: new Date(),
        last_active_at: new Date(),
        created_at: new Date()
      }]
    }
    if (/SELECT id FROM reward_claims/.test(sql)) return [{ id: 'claim-1' }]
    if (/FROM reward_claims c/.test(sql)) {
      return [{
        id: 'claim-1',
        participant_key: 'user:user-1',
        campaign_id: 'campaign-1',
        user_id: 'user-1',
        quiz_run_id: 'record-1',
        reward_name: 'reward',
        identity_name: 'identity',
        match_percent: 88,
        status: 'completed',
        popup_status: 'claimed',
        handler: 'tester',
        handler_text: 'tester',
        remark: 'done',
        metadata_json: '{}',
        address_json: '{}',
        created_at: new Date()
      }]
    }
    if (/SELECT id FROM feedbacks/.test(sql)) return [{ id: 'feedback-1' }]
    if (/FROM feedbacks f/.test(sql)) {
      return [{
        id: 'feedback-1',
        user_id: 'user-1',
        openid: 'openid-1',
        nickname: 'tester',
        phone: '13800000000',
        category: 'bug',
        content: 'feedback content',
        contact: 'contact',
        status: 'resolved',
        handler: 'tester',
        handler_text: 'tester',
        reply_text: 'fixed',
        client_ip: '127.0.0.1',
        source_page: 'miniapp',
        created_at: new Date(),
        updated_at: new Date()
      }]
    }
    if (/FROM feedback_attachments/.test(sql)) return []
    return []
  }
}

test('database schema and startup compatibility migrations preserve admin handling fields', async () => {
  const schema = await fs.readFile(path.join(projectRoot, 'database', 'schema.mysql.sql'), 'utf8')
  assert.match(schema, /CREATE TABLE IF NOT EXISTS users[\s\S]*signature VARCHAR\(500\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS users[\s\S]*platform VARCHAR\(40\) NOT NULL DEFAULT 'wechat'/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS users[\s\S]*UNIQUE KEY uk_users_platform_openid \(platform, openid\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS identity_types[\s\S]*collection_rarity ENUM\('common', 'rare', 'legendary'\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS identity_types[\s\S]*thumbnail_url VARCHAR\(800\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS identity_types[\s\S]*reveal_image_url VARCHAR\(800\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS identity_types[\s\S]*card_image_url VARCHAR\(800\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS identity_types[\s\S]*poster_image_url VARCHAR\(800\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS identity_types[\s\S]*scene_image_url VARCHAR\(800\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS identity_types[\s\S]*character_image_url VARCHAR\(800\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS quiz_questions[\s\S]*prologue_text VARCHAR\(500\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS quiz_options[\s\S]*identity_scores_json JSON/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS quiz_option_identity_scores/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS atlas_categories[\s\S]*parent_id CHAR\(36\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS atlas_categories[\s\S]*filter_type ENUM\('primary', 'secondary', 'tag'\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS atlas_items[\s\S]*primary_category_id CHAR\(36\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS atlas_items[\s\S]*secondary_category_id CHAR\(36\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS atlas_item_sections/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS reward_claims[\s\S]*handler_text VARCHAR\(80\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS feedbacks[\s\S]*handler_text VARCHAR\(80\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS feedbacks[\s\S]*reply_text VARCHAR\(1000\)/)
  assert.match(schema, /CREATE TABLE IF NOT EXISTS feedbacks[\s\S]*client_ip VARCHAR\(96\)/)

  const dbSource = await fs.readFile(path.join(projectRoot, 'server', 'db.js'), 'utf8')
  for (const expected of [
    'users',
    'platform',
    'uk_users_platform_openid',
    'signature',
    'identity_types',
    'collection_rarity',
    'quiz_questions',
    'prologue_text',
    'quiz_options',
    'identity_scores_json',
    'atlas_categories',
    'parent_id',
    'atlas_items',
    'secondary_category_id',
    'reward_claims',
    'feedbacks',
    'handler_text',
    'reply_text',
    'client_ip'
  ]) {
    assert.match(dbSource, new RegExp(expected))
  }
})

test('database user profile form stores signature as a first-class user field', async () => {
  const database = new FakeDatabase()
  const store = new BusinessStore({ database })
  const user = await store.upsertUser({
    id: 'user-1',
    nickname: 'tester',
    phone: '13800000000',
    signature: '愿看山河',
    source: 'settings-page'
  })

  const insert = database.executed.find(entry => /INSERT INTO users/.test(entry.sql))
  assert.ok(insert)
  assert.match(insert.sql, /signature/)
  assert.match(insert.sql, /platform/)
  assert.equal(insert.params[1], 'wechat')
  assert.equal(insert.params[7], '愿看山河')
  assert.equal(user.signature, '愿看山河')
})

test('database user login stores Douyin users as a separate platform source', async () => {
  const database = new FakeDatabase()
  const store = new BusinessStore({ database })
  await store.upsertUser({
    openid: 'douyin-openid',
    nickname: '抖音用户',
    platform: 'douyin',
    authSource: 'douyin'
  })

  const findQuery = database.queries.find(entry => /FROM users/.test(entry.sql) && /platform = \? AND openid = \?/.test(entry.sql))
  assert.ok(findQuery)
  assert.ok(findQuery.params.includes('douyin'))
  const insert = database.executed.find(entry => /INSERT INTO users/.test(entry.sql))
  assert.ok(insert)
  assert.equal(insert.params[1], 'douyin')
  assert.equal(insert.params[8], 'miniapp-douyin')
})

test('database user list query stays compatible with MySQL only_full_group_by', async () => {
  const database = new FakeDatabase()
  const store = new BusinessStore({ database })

  await store.listUsers()

  const query = database.queries.find(entry => /FROM users u/.test(entry.sql))
  assert.ok(query)
  assert.doesNotMatch(query.sql, /GROUP BY\s+u\.id/i)
  assert.match(query.sql, /SELECT user_id, COUNT\(DISTINCT id\) AS quizCount[\s\S]*GROUP BY user_id/i)
  assert.match(query.sql, /SELECT user_id, COUNT\(DISTINCT id\) AS favoriteCount[\s\S]*GROUP BY user_id/i)
  assert.match(query.sql, /SELECT t\.name[\s\S]*ORDER BY qr\.created_at DESC[\s\S]*LIMIT 1/i)
})

test('database reward claim updates round-trip handler and remark fields', async () => {
  const database = new FakeDatabase()
  const store = new BusinessStore({ database })
  const item = await store.updateRewardClaim('claim-1', {
    status: 'completed',
    handler: 'tester',
    remark: 'done'
  })

  const update = database.executed.find(entry => /UPDATE reward_claims/.test(entry.sql))
  assert.ok(update)
  assert.match(update.sql, /handler_text = \?/)
  assert.equal(update.params[1], 'tester')
  assert.equal(update.params[2], 'done')
  assert.equal(item.handler, 'tester')
  assert.equal(item.remark, 'done')
})

test('database feedback submission and processing keep user, reply, handler and IP separate', async () => {
  const database = new FakeDatabase()
  const store = new BusinessStore({ database })

  await store.createFeedback({
    userId: 'user-1',
    clientId: 'client-1',
    content: 'feedback content',
    contact: 'contact'
  }, '127.0.0.1')

  const userInsert = database.executed.find(entry => /INSERT INTO users/.test(entry.sql))
  assert.ok(userInsert, 'feedback submissions with a user identifier should upsert a user first')
  const feedbackInsert = database.executed.find(entry => /INSERT INTO feedbacks/.test(entry.sql))
  assert.ok(feedbackInsert)
  assert.match(feedbackInsert.sql, /reply_text/)
  assert.match(feedbackInsert.sql, /client_ip/)
  assert.equal(feedbackInsert.params[10], '127.0.0.1')

  const item = await store.updateFeedback('feedback-1', {
    status: 'resolved',
    handler: 'tester',
    reply: 'fixed'
  })
  const feedbackUpdate = database.executed.find(entry => /UPDATE feedbacks/.test(entry.sql))
  assert.ok(feedbackUpdate)
  assert.match(feedbackUpdate.sql, /reply_text = \?/)
  assert.equal(feedbackUpdate.params[1], 'tester')
  assert.equal(feedbackUpdate.params[2], 'fixed')
  assert.equal(item.handler, 'tester')
  assert.equal(item.reply, 'fixed')
  assert.equal(item.ip, '127.0.0.1')
})
