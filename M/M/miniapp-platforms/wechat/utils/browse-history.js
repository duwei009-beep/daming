const { assetUrl } = require('./assets')

const STORAGE_KEY = 'dm_browse_history'
const MAX_HISTORY_COUNT = 50

const pad = value => String(value).padStart(2, '0')

const toDate = value => {
  const date = value ? new Date(value) : new Date()
  return Number.isNaN(date.getTime()) ? new Date() : date
}

const formatDateKey = date => (
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
)

const formatTimeText = date => `${pad(date.getHours())}:${pad(date.getMinutes())}`

const formatDateTitle = dateKey => {
  const today = new Date()
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000)
  const todayKey = formatDateKey(today)
  const yesterdayKey = formatDateKey(yesterday)

  if (dateKey === todayKey) return '今天'
  if (dateKey === yesterdayKey) return '昨天'

  const [, month, day] = String(dateKey || '').split('-')
  if (month && day) return `${Number(month)}月${Number(day)}日`
  return '更早'
}

const readBrowseHistory = () => {
  try {
    const list = wx.getStorageSync(STORAGE_KEY)
    return Array.isArray(list) ? list : []
  } catch (error) {
    return []
  }
}

const writeBrowseHistory = list => {
  try {
    wx.setStorageSync(STORAGE_KEY, Array.isArray(list) ? list : [])
  } catch (error) {
    console.warn('保存浏览历史失败', error)
  }
}

const normalizeTags = item => {
  const tags = Array.isArray(item.tags) ? item.tags.filter(Boolean) : []
  const result = tags.length ? tags : ['服饰', item.dynasty || '明制']
  return result.slice(0, 2)
}

const normalizeHistoryItem = item => {
  const date = toDate(item.visitedAt)
  const image = item.image || item.heroImage || item.atlasImage || ''

  return {
    id: item.id || `history-${Date.now()}`,
    name: item.name || '未命名图鉴',
    image: assetUrl(image),
    category: item.category || '服饰',
    dynasty: item.dynasty || '明制',
    tags: normalizeTags(item),
    visitedAt: date.getTime(),
    dateKey: formatDateKey(date),
    timeText: formatTimeText(date)
  }
}

const saveBrowseHistory = item => {
  if (!item || !item.id) return
  const normalized = normalizeHistoryItem(item)
  const rest = readBrowseHistory().filter(history => history.id !== normalized.id)
  writeBrowseHistory([normalized, ...rest].slice(0, MAX_HISTORY_COUNT))
}

const clearBrowseHistory = () => writeBrowseHistory([])

const getBrowseHistoryCount = () => readBrowseHistory().length

const groupBrowseHistory = (list = readBrowseHistory()) => {
  const sorted = [...list].sort((a, b) => Number(b.visitedAt || 0) - Number(a.visitedAt || 0))
  const groups = []

  sorted.forEach(item => {
    const normalized = normalizeHistoryItem(item)
    const last = groups[groups.length - 1]
    if (!last || last.key !== normalized.dateKey) {
      groups.push({
        key: normalized.dateKey,
        title: formatDateTitle(normalized.dateKey),
        items: [normalized]
      })
      return
    }
    last.items.push(normalized)
  })

  return groups
}

module.exports = {
  readBrowseHistory,
  saveBrowseHistory,
  clearBrowseHistory,
  getBrowseHistoryCount,
  groupBrowseHistory
}
