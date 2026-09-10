const fs = require('fs/promises')
const path = require('path')

const truthy = value => ['1', 'true', 'yes', 'on'].includes(String(value || '').trim().toLowerCase())

const parseDatabaseUrl = (value) => {
  if (!value) return {}
  const url = new URL(value)
  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : undefined,
    user: decodeURIComponent(url.username || ''),
    password: decodeURIComponent(url.password || ''),
    database: url.pathname.replace(/^\//, '') || undefined
  }
}

const createConfigFromEnv = (env = process.env) => {
  const fromUrl = parseDatabaseUrl(env.DATABASE_URL || '')
  return {
    host: env.DB_HOST || fromUrl.host || '127.0.0.1',
    port: Number(env.DB_PORT || fromUrl.port || 3306),
    user: env.DB_USER || fromUrl.user || 'root',
    password: env.DB_PASSWORD ?? fromUrl.password ?? '',
    database: env.DB_NAME || fromUrl.database || 'ming_identity',
    waitForConnections: true,
    connectionLimit: Number(env.DB_POOL_MAX || 10),
    queueLimit: 0,
    multipleStatements: false,
    charset: 'utf8mb4'
  }
}

class Database {
  constructor({ env = process.env } = {}) {
    this.env = env
    this.enabled = truthy(env.DB_ENABLED) || Boolean(env.DATABASE_URL)
    this.required = truthy(env.DB_REQUIRED)
    this.config = createConfigFromEnv(env)
    this.pool = null
    this.available = false
    this.error = ''
    this.mysql = null
  }

  get isAvailable() {
    return Boolean(this.enabled && this.available && this.pool)
  }

  status() {
    return {
      enabled: this.enabled,
      available: this.isAvailable,
      database: this.config.database,
      host: this.config.host,
      port: this.config.port,
      error: this.error
    }
  }

  async ensure() {
    if (!this.enabled) return false
    if (this.pool && this.available) return true

    try {
      if (!this.mysql) {
        // Optional dependency: local JSON mode can still run without mysql2.
        // eslint-disable-next-line global-require, import/no-extraneous-dependencies
        this.mysql = require('mysql2/promise')
      }
      this.pool = this.mysql.createPool(this.config)
      const connection = await this.pool.getConnection()
      try {
        await connection.ping()
      } finally {
        connection.release()
      }
      this.available = true
      this.error = ''
      return true
    } catch (error) {
      this.available = false
      this.error = error && error.message ? error.message : String(error)
      if (this.required) throw error
      console.warn(`MySQL database is not available, falling back to JSON store: ${this.error}`)
      return false
    }
  }

  async query(sql, params = []) {
    await this.ensure()
    if (!this.isAvailable) throw new Error('Database is not available')
    const [rows] = await this.pool.query(sql, params)
    return rows
  }

  async execute(sql, params = []) {
    await this.ensure()
    if (!this.isAvailable) throw new Error('Database is not available')
    const [result] = await this.pool.execute(sql, params)
    return result
  }

  async transaction(callback) {
    await this.ensure()
    if (!this.isAvailable) throw new Error('Database is not available')
    const connection = await this.pool.getConnection()
    try {
      await connection.beginTransaction()
      const tx = {
        query: async (sql, params = []) => {
          const [rows] = await connection.query(sql, params)
          return rows
        },
        execute: async (sql, params = []) => {
          const [result] = await connection.execute(sql, params)
          return result
        }
      }
      const result = await callback(tx)
      await connection.commit()
      return result
    } catch (error) {
      await connection.rollback()
      throw error
    } finally {
      connection.release()
    }
  }

  async close() {
    if (!this.pool) return
    await this.pool.end()
    this.pool = null
    this.available = false
  }
}

const splitSqlStatements = sql => String(sql || '')
  .replace(/^\s*--.*$/gm, '')
  .split(/;\s*(?:\r?\n|$)/)
  .map(statement => statement.trim())
  .filter(Boolean)

const ensureColumn = async (database, tableName, columnName, columnSql, afterColumn = '') => {
  const rows = await database.query(`
    SELECT COUNT(*) AS count
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?
  `, [database.config.database, tableName, columnName])
  const exists = Number((rows[0] || {}).count || 0) > 0
  if (exists) return false

  const after = afterColumn ? ` AFTER \`${afterColumn}\`` : ''
  await database.execute(`ALTER TABLE \`${tableName}\` ADD COLUMN ${columnSql}${after}`)
  return true
}

const getTableIndexes = async (database, tableName) => {
  const rows = await database.query(`
    SELECT INDEX_NAME, COLUMN_NAME, SEQ_IN_INDEX, NON_UNIQUE
    FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
    ORDER BY INDEX_NAME ASC, SEQ_IN_INDEX ASC
  `, [database.config.database, tableName])
  return rows.reduce((result, row) => {
    const indexName = row.INDEX_NAME || row.index_name
    if (!indexName) return result
    if (!result[indexName]) {
      result[indexName] = {
        name: indexName,
        unique: Number(row.NON_UNIQUE ?? row.non_unique ?? 1) === 0,
        columns: []
      }
    }
    result[indexName].columns.push(row.COLUMN_NAME || row.column_name)
    return result
  }, {})
}

const ensureIndex = async (database, tableName, indexName, indexSql) => {
  const indexes = await getTableIndexes(database, tableName)
  if (indexes[indexName]) return false
  await database.execute(`ALTER TABLE \`${tableName}\` ADD ${indexSql}`)
  return true
}

const removeSingleColumnUniqueIndexes = async (database, tableName, columnName, exceptNames = []) => {
  const indexes = await getTableIndexes(database, tableName)
  const except = new Set(['PRIMARY', ...exceptNames])
  const removable = Object.values(indexes).filter(index => (
    index.unique
    && !except.has(index.name)
    && index.columns.length === 1
    && index.columns[0] === columnName
  ))

  for (const index of removable) {
    await database.execute(`ALTER TABLE \`${tableName}\` DROP INDEX \`${index.name}\``)
  }
  return removable.length
}

const ensureUserPlatformCompatibility = async (database) => {
  await ensureColumn(
    database,
    'users',
    'platform',
    "`platform` VARCHAR(40) NOT NULL DEFAULT 'wechat'",
    'id'
  )
  await database.execute(`
    UPDATE users
    SET platform = CASE
      WHEN LOWER(CONCAT_WS(
        ' ',
        source,
        JSON_UNQUOTE(JSON_EXTRACT(profile_json, '$.platform')),
        JSON_UNQUOTE(JSON_EXTRACT(profile_json, '$.authSource'))
      )) REGEXP 'douyin|toutiao|(^|[^a-z])tt([^a-z]|$)' THEN 'douyin'
      ELSE 'wechat'
    END
    WHERE platform IS NULL OR platform = '' OR platform NOT IN ('wechat', 'douyin')
  `)
  await removeSingleColumnUniqueIndexes(database, 'users', 'openid', ['uk_users_platform_openid'])
  await ensureIndex(
    database,
    'users',
    'uk_users_platform_openid',
    'UNIQUE KEY `uk_users_platform_openid` (`platform`, `openid`)'
  )
  await ensureIndex(
    database,
    'users',
    'idx_users_platform_last_active',
    'KEY `idx_users_platform_last_active` (`platform`, `last_active_at`)'
  )
}

const ensureCompatibilityColumns = async (database) => {
  await ensureUserPlatformCompatibility(database)
  await ensureColumn(
    database,
    'users',
    'signature',
    "`signature` VARCHAR(500) NOT NULL DEFAULT ''",
    'phone'
  )
  await ensureColumn(
    database,
    'identity_types',
    'thumbnail_url',
    "`thumbnail_url` VARCHAR(800) NOT NULL DEFAULT ''",
    'image_url'
  )
  await ensureColumn(
    database,
    'identity_types',
    'reveal_image_url',
    "`reveal_image_url` VARCHAR(800) NOT NULL DEFAULT ''",
    'thumbnail_url'
  )
  await ensureColumn(
    database,
    'identity_types',
    'card_image_url',
    "`card_image_url` VARCHAR(800) NOT NULL DEFAULT ''",
    'reveal_image_url'
  )
  await ensureColumn(
    database,
    'identity_types',
    'poster_image_url',
    "`poster_image_url` VARCHAR(800) NOT NULL DEFAULT ''",
    'card_image_url'
  )
  await ensureColumn(
    database,
    'identity_types',
    'scene_image_url',
    "`scene_image_url` VARCHAR(800) NOT NULL DEFAULT ''",
    'poster_image_url'
  )
  await ensureColumn(
    database,
    'identity_types',
    'character_image_url',
    "`character_image_url` VARCHAR(800) NOT NULL DEFAULT ''",
    'scene_image_url'
  )
  await ensureColumn(
    database,
    'identity_types',
    'collection_group',
    "`collection_group` VARCHAR(80) NOT NULL DEFAULT ''",
    'character_image_url'
  )
  await ensureColumn(
    database,
    'identity_types',
    'collection_rarity',
    "`collection_rarity` ENUM('common', 'rare', 'legendary') NOT NULL DEFAULT 'common'",
    'collection_group'
  )
  await ensureColumn(
    database,
    'identity_types',
    'card_theme',
    "`card_theme` VARCHAR(40) NOT NULL DEFAULT ''",
    'collection_rarity'
  )
  await ensureColumn(
    database,
    'identity_types',
    'outfit_types_json',
    '`outfit_types_json` JSON NULL',
    'card_theme'
  )
  await ensureColumn(
    database,
    'identity_types',
    'keywords_json',
    '`keywords_json` JSON NULL',
    'outfit_types_json'
  )
  await ensureColumn(
    database,
    'quiz_questions',
    'prologue_text',
    "`prologue_text` VARCHAR(500) NOT NULL DEFAULT ''",
    'title_lines_json'
  )
  await ensureColumn(
    database,
    'quiz_questions',
    'guide_text',
    "`guide_text` VARCHAR(800) NOT NULL DEFAULT ''",
    'prologue_text'
  )
  await ensureColumn(
    database,
    'quiz_options',
    'score_tags_json',
    '`score_tags_json` JSON NULL',
    'score_weight'
  )
  await ensureColumn(
    database,
    'quiz_options',
    'identity_scores_json',
    '`identity_scores_json` JSON NULL',
    'score_tags_json'
  )
  await ensureColumn(
    database,
    'atlas_categories',
    'parent_id',
    '`parent_id` CHAR(36) NULL',
    'category_key'
  )
  await ensureColumn(
    database,
    'atlas_categories',
    'level',
    '`level` TINYINT NOT NULL DEFAULT 1',
    'parent_id'
  )
  await ensureColumn(
    database,
    'atlas_categories',
    'filter_type',
    "`filter_type` ENUM('primary', 'secondary', 'tag') NOT NULL DEFAULT 'primary'",
    'level'
  )
  await ensureColumn(
    database,
    'atlas_items',
    'primary_category_id',
    '`primary_category_id` CHAR(36) NULL',
    'category_id'
  )
  await ensureColumn(
    database,
    'atlas_items',
    'secondary_category_id',
    '`secondary_category_id` CHAR(36) NULL',
    'primary_category_id'
  )
  await ensureColumn(
    database,
    'atlas_items',
    'category_path_json',
    '`category_path_json` JSON NULL',
    'content_json'
  )
  await ensureColumn(
    database,
    'reward_claims',
    'handler_text',
    "`handler_text` VARCHAR(80) NOT NULL DEFAULT ''",
    'handler_admin_id'
  )
  await ensureColumn(
    database,
    'feedbacks',
    'handler_text',
    "`handler_text` VARCHAR(80) NOT NULL DEFAULT ''",
    'handler_admin_id'
  )
  await ensureColumn(
    database,
    'feedbacks',
    'reply_text',
    "`reply_text` VARCHAR(1000) NOT NULL DEFAULT ''",
    'processed_at'
  )
  await ensureColumn(
    database,
    'feedbacks',
    'client_ip',
    "`client_ip` VARCHAR(96) NOT NULL DEFAULT ''",
    'reply_text'
  )
}

const applySchemaFile = async (database, schemaFile = path.join(__dirname, '..', 'database', 'schema.mysql.sql')) => {
  await database.ensure()
  if (!database.isAvailable) throw new Error('Database is not available')
  const sql = await fs.readFile(schemaFile, 'utf8')
  const statements = splitSqlStatements(sql)
    .filter(statement => !/^CREATE DATABASE\b/i.test(statement) && !/^USE\b/i.test(statement))

  for (const statement of statements) {
    await database.execute(statement)
  }
  await ensureCompatibilityColumns(database)
  return { statements: statements.length }
}

module.exports = {
  Database,
  applySchemaFile,
  createConfigFromEnv
}
