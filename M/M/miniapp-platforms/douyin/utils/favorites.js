const { assetUrl } = require('./assets')

const STORAGE_KEY = 'dm_favorites'
const HIDDEN_STORAGE_KEY = 'dm_favorites_hidden_ids'
const MAX_FAVORITE_COUNT = 100

const pad = value => String(value).padStart(2, '0')

const nowText = () => {
  const date = new Date()
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const formatDateKey = value => {
  const date = toDate(value)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const toDate = value => {
  if (!value) return new Date()
  const date = new Date(String(value).replace(/-/g, '/'))
  return Number.isNaN(date.getTime()) ? new Date() : date
}

const normalizeTags = value => {
  const source = Array.isArray(value)
    ? value
    : String(value || '').split(/[、,，/]/)

  return source
    .map(item => String(item || '').trim())
    .filter(Boolean)
    .slice(0, 2)
}

const readStorage = (key, fallback) => {
  try {
    if (typeof tt === 'undefined' || typeof tt.getStorageSync !== 'function') return fallback
    const value = tt.getStorageSync(key)
    return value === undefined || value === null || value === '' ? fallback : value
  } catch (error) {
    return fallback
  }
}

const writeStorage = (key, value) => {
  try {
    if (typeof tt === 'undefined' || typeof tt.setStorageSync !== 'function') return
    tt.setStorageSync(key, value)
  } catch (error) {
    console.warn('保存收藏数据失败', error)
  }
}

const normalizeFavoriteItem = item => {
  if (!item || typeof item !== 'object') return null

  const id = String(
    item.id
    || item.costumeId
    || item.targetId
    || item.targetKey
    || item.key
    || ''
  ).trim()
  if (!id) return null

  const favoritedAt = item.favoritedAt || item.collectedAt || item.createdAt || item.time || nowText()
  const tags = normalizeTags(item.tags || item.keywords || [item.category, item.dynasty])

  return {
    ...item,
    id,
    name: String(item.name || item.title || item.label || '未命名图鉴').trim(),
    image: assetUrl(item.image || item.cover || item.coverImage || item.heroImage || item.thumbnail || ''),
    imageClass: item.imageClass || id,
    tags,
    date: item.date || formatDateKey(favoritedAt),
    favoritedAt,
    timestamp: toDate(favoritedAt).getTime()
  }
}

const dedupeFavorites = list => {
  const result = []
  const seen = new Set()

  ;(Array.isArray(list) ? list : []).forEach(item => {
    const normalized = normalizeFavoriteItem(item)
    if (!normalized || seen.has(normalized.id)) return
    seen.add(normalized.id)
    result.push(normalized)
  })

  return result
}

const readFavorites = () => {
  const list = dedupeFavorites(readStorage(STORAGE_KEY, []))
  list.sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0))
  return list
}

const writeFavorites = list => {
  writeStorage(STORAGE_KEY, dedupeFavorites(list).slice(0, MAX_FAVORITE_COUNT))
}

const readHiddenFavoriteIds = () => {
  const list = readStorage(HIDDEN_STORAGE_KEY, [])
  if (!Array.isArray(list)) return []
  return list.map(id => String(id || '').trim()).filter(Boolean)
}

const writeHiddenFavoriteIds = list => {
  writeStorage(HIDDEN_STORAGE_KEY, Array.from(new Set(
    (Array.isArray(list) ? list : [])
      .map(id => String(id || '').trim())
      .filter(Boolean)
  )))
}

const saveFavorite = item => {
  const normalized = normalizeFavoriteItem({
    ...item,
    favoritedAt: item && item.favoritedAt ? item.favoritedAt : nowText()
  })
  if (!normalized) return null

  const rest = readFavorites().filter(favorite => favorite.id !== normalized.id)
  writeFavorites([normalized, ...rest])
  writeHiddenFavoriteIds(readHiddenFavoriteIds().filter(id => id !== normalized.id))
  return normalized
}

const removeFavorite = id => {
  const favoriteId = String(id || '').trim()
  if (!favoriteId) return []

  const nextFavorites = readFavorites().filter(item => item.id !== favoriteId)
  writeFavorites(nextFavorites)
  writeHiddenFavoriteIds([...readHiddenFavoriteIds(), favoriteId])
  return nextFavorites
}

const isFavorite = id => {
  const favoriteId = String(id || '').trim()
  if (!favoriteId) return false
  return readFavorites().some(item => item.id === favoriteId)
}

const mergeFavoriteLists = (baseList = [], storedList = readFavorites()) => {
  const hiddenIds = new Set(readHiddenFavoriteIds())
  const baseMap = dedupeFavorites(baseList).reduce((result, item) => {
    result[item.id] = item
    return result
  }, {})

  const result = []
  const seen = new Set()
  const append = (item, preferBase = false) => {
    const normalized = normalizeFavoriteItem(preferBase && baseMap[item.id]
      ? { ...item, ...baseMap[item.id] }
      : { ...(baseMap[item.id] || {}), ...item })
    if (!normalized || seen.has(normalized.id)) return
    if (hiddenIds.has(normalized.id) && !isFavorite(normalized.id)) return
    seen.add(normalized.id)
    result.push(normalized)
  }

  dedupeFavorites(storedList).forEach(item => append(item))
  dedupeFavorites(baseList).forEach(item => append(item, true))
  return result
}

const getFavoriteCount = () => readFavorites().length

module.exports = {
  STORAGE_KEY,
  HIDDEN_STORAGE_KEY,
  normalizeFavoriteItem,
  readFavorites,
  writeFavorites,
  saveFavorite,
  removeFavorite,
  isFavorite,
  mergeFavoriteLists,
  getFavoriteCount,
  readHiddenFavoriteIds
}
