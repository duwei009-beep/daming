const { assetUrl } = require('./assets')

const STORAGE_KEY = 'dm_test_records'
const MAX_RECORD_COUNT = 100

const IDENTITY_FALLBACKS = {
  elegant: {
    name: '江南士族小姐',
    avatar: '/assets/images/quiz/identity-elegant.png',
    outfit: '马面裙',
    feature: '温婉端庄，典雅大方'
  },
  formal: {
    name: '宫廷贵女',
    avatar: '/assets/images/quiz/identity-formal.png',
    outfit: '圆领袍',
    feature: '华贵典雅，气度不凡'
  },
  scholar: {
    name: '文人士子',
    avatar: '/assets/images/quiz/identity-scholar.png',
    outfit: '直裾',
    feature: '清新淡雅，文气十足'
  },
  heroic: {
    name: '武职少年',
    avatar: '/assets/images/quiz/identity-heroic.png',
    outfit: '圆领袍',
    feature: '飒爽英姿，利落干练'
  },
  bright: {
    name: '金陵织造少主',
    avatar: '/assets/images/quiz/identity-elegant.png',
    outfit: '马面裙',
    feature: '明艳大方，自带焦点'
  },
  artisan: {
    name: '苏州绣坊掌事',
    avatar: '/assets/images/quiz/identity-elegant.png',
    outfit: '比甲',
    feature: '巧思细致，懂纹样之美'
  },
  official: {
    name: '礼部清贵之后',
    avatar: '/assets/images/quiz/identity-formal.png',
    outfit: '礼服',
    feature: '端庄守礼，清贵自成'
  },
  merchant: {
    name: '秦淮商号少东',
    avatar: '/assets/images/quiz/identity-scholar.png',
    outfit: '袄裙',
    feature: '阔朗灵动，善于经营'
  }
}

const pad = value => String(value).padStart(2, '0')

const nowText = () => {
  const date = new Date()
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const toDate = value => {
  if (!value) return new Date()
  const date = new Date(String(value).replace(/-/g, '/'))
  return Number.isNaN(date.getTime()) ? new Date() : date
}

const readTestRecords = () => {
  try {
    const list = tt.getStorageSync(STORAGE_KEY)
    return Array.isArray(list) ? list : []
  } catch (error) {
    return []
  }
}

const writeTestRecords = list => {
  try {
    tt.setStorageSync(STORAGE_KEY, Array.isArray(list) ? list : [])
  } catch (error) {
    console.warn('保存测试记录失败', error)
  }
}

const getMatchPercent = record => {
  const direct = Number(
    record.matchPercent
    ?? record.match
    ?? record.percent
    ?? ((record.result || {}).matchPercent)
  )
  if (direct > 0) return Math.min(99, Math.max(1, Math.round(direct)))

  const answers = Array.isArray(record.answers) ? record.answers : []
  if (answers.length) {
    const scores = answers.reduce((result, answer) => {
      const type = answer && typeof answer === 'object' ? answer.type : answer
      if (type) result[type] = (result[type] || 0) + 1
      return result
    }, {})
    const top = Math.max(0, ...Object.keys(scores).map(key => scores[key]))
    return Math.min(92, Math.max(42, Math.round(42 + (top / answers.length) * 50)))
  }

  const score = Number(record.score || 0)
  const answerCount = Number(record.answerCount || 0)
  if (score > 0 && answerCount > 0 && score !== answerCount) {
    return Math.min(99, Math.max(1, Math.round(score / answerCount * 100)))
  }

  return 92
}

const resolveIdentityCard = (identityType, options = {}) => {
  const source = Array.isArray(options)
    ? options
    : (options.identityCards || options.identityMap || [])

  if (Array.isArray(source)) {
    return source.find(item => item && item.type === identityType) || null
  }

  if (source && typeof source === 'object') {
    return source[identityType] || null
  }

  return null
}

const normalizeTestRecord = (record, options = {}) => {
  const identityType = record.identityType || record.type || record.resultType || (record.result || {}).type || 'elegant'
  const identityCard = resolveIdentityCard(identityType, options) || {}
  const fallback = IDENTITY_FALLBACKS[identityType] || IDENTITY_FALLBACKS.elegant
  const createdAt = record.createdAt || record.finishedAt || record.time || nowText()
  const date = toDate(createdAt)
  const id = record.id || record.recordId || `tr-${date.getTime()}`
  const result = record.result || {}
  const configuredAvatar = identityCard.image || identityCard.avatar || (identityCard.result || {}).avatar

  return {
    ...record,
    id,
    recordId: record.recordId || id,
    identityType,
    identityName: identityCard.title || identityCard.name || record.identityName || record.identity || result.title || fallback.name,
    avatar: assetUrl(configuredAvatar || record.avatar || record.image || result.avatar || fallback.avatar),
    outfit: identityCard.costume || record.outfit || record.costume || result.outfit || fallback.outfit,
    feature: record.feature || record.features || result.feature || fallback.feature,
    status: record.status || '已完成',
    matchPercent: getMatchPercent(record),
    createdAt,
    timestamp: date.getTime(),
    dateText: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    timeText: `${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
}

const saveTestRecord = (record, options = {}) => {
  if (!record) return null
  const normalized = normalizeTestRecord(record, options)
  const rest = readTestRecords().filter(item => (
    item.id !== normalized.id
    && item.recordId !== normalized.recordId
  ))
  writeTestRecords([normalized, ...rest].slice(0, MAX_RECORD_COUNT))
  return normalized
}

const mergeTestRecords = (records, options = {}) => {
  const source = Array.isArray(records) ? records : []
  const merged = [...source, ...readTestRecords()].reduce((result, item) => {
    const normalized = normalizeTestRecord(item, options)
    if (!result.some(record => record.id === normalized.id || record.recordId === normalized.recordId)) {
      result.push(normalized)
    }
    return result
  }, [])
  merged.sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0))
  writeTestRecords(merged.slice(0, MAX_RECORD_COUNT))
  return merged
}

const clearTestRecords = () => writeTestRecords([])

const getTestRecordCount = () => readTestRecords().length

module.exports = {
  readTestRecords,
  writeTestRecords,
  saveTestRecord,
  mergeTestRecords,
  clearTestRecords,
  getTestRecordCount,
  normalizeTestRecord
}
