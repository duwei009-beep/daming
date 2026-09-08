const STORAGE_PREFIX = 'ming_config_cache_'
const DEFAULT_TIMEOUT_MS = 2500
const DEFAULT_BACKGROUND_REFRESH_MS = 30 * 1000

const memoryCache = {}
const inflightRequests = {}

const now = () => Date.now()

const isPlainObject = value => (
  value
  && typeof value === 'object'
  && !Array.isArray(value)
)

const safeKey = value => String(value || '')
  .replace(/[^a-zA-Z0-9_-]/g, '_')
  .slice(0, 96)

const buildStorageKey = (cacheKey, url) => `${STORAGE_PREFIX}${safeKey(cacheKey)}_${safeKey(url)}`

const getPayload = response => {
  const body = response && response.data
  if (!body || typeof body !== 'object') return {}
  return body.data && typeof body.data === 'object' ? body.data : body
}

const readStorage = storageKey => {
  try {
    if (typeof wx === 'undefined' || typeof wx.getStorageSync !== 'function') return null
    const cached = wx.getStorageSync(storageKey)
    if (!cached || typeof cached !== 'object') return null
    if (!isPlainObject(cached.data) && !Array.isArray(cached.data)) return null
    return cached
  } catch (error) {
    return null
  }
}

const writeStorage = (storageKey, data) => {
  try {
    if (typeof wx === 'undefined' || typeof wx.setStorageSync !== 'function') return
    wx.setStorageSync(storageKey, {
      data,
      cachedAt: now()
    })
  } catch (error) {
    // 缓存写入失败不应影响页面打开。
  }
}

const readCachedEntry = (storageKey) => {
  const memory = memoryCache[storageKey]
  if (memory) return memory

  const stored = readStorage(storageKey)
  if (!stored) return null

  memoryCache[storageKey] = stored
  return stored
}

const requestJson = ({ url, method = 'GET', timeoutMs = DEFAULT_TIMEOUT_MS }) => new Promise((resolve, reject) => {
  if (typeof wx === 'undefined' || typeof wx.request !== 'function') {
    reject(new Error('wx.request 不可用'))
    return
  }

  wx.request({
    url,
    method,
    timeout: timeoutMs,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(getPayload(response))
        return
      }
      reject(new Error(`配置请求失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const refreshCachedConfig = async ({
  cacheKey,
  url,
  method = 'GET',
  timeoutMs = DEFAULT_TIMEOUT_MS
}) => {
  if (!url) return {}
  const storageKey = buildStorageKey(cacheKey, url)
  if (inflightRequests[storageKey]) return inflightRequests[storageKey]

  inflightRequests[storageKey] = requestJson({ url, method, timeoutMs })
    .then(data => {
      const safeData = data || {}
      memoryCache[storageKey] = {
        data: safeData,
        cachedAt: now()
      }
      writeStorage(storageKey, safeData)
      return safeData
    })
    .finally(() => {
      delete inflightRequests[storageKey]
    })

  return inflightRequests[storageKey]
}

const loadCachedConfig = async ({
  cacheKey,
  url,
  method = 'GET',
  backgroundRefreshMs = DEFAULT_BACKGROUND_REFRESH_MS,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  onError
}) => {
  if (!url) return {}
  const storageKey = buildStorageKey(cacheKey, url)
  const cached = readCachedEntry(storageKey)
  if (cached) {
    if (now() - Number(cached.cachedAt || 0) > backgroundRefreshMs) {
      refreshCachedConfig({ cacheKey, url, method, timeoutMs }).catch(error => {
        if (typeof onError === 'function') onError(error)
      })
    }
    return cached.data
  }

  try {
    return await refreshCachedConfig({ cacheKey, url, method, timeoutMs })
  } catch (error) {
    if (typeof onError === 'function') onError(error)
    return {}
  }
}

const readCachedConfig = ({
  cacheKey,
  url
}) => {
  if (!url) return {}
  const storageKey = buildStorageKey(cacheKey, url)
  const cached = readCachedEntry(storageKey)
  return cached ? cached.data : {}
}

const prefetchCachedConfig = options => {
  loadCachedConfig(options).catch(error => {
    if (options && typeof options.onError === 'function') options.onError(error)
  })
}

const resetConfigCacheForTest = () => {
  Object.keys(memoryCache).forEach(key => { delete memoryCache[key] })
  Object.keys(inflightRequests).forEach(key => { delete inflightRequests[key] })
}

module.exports = {
  loadCachedConfig,
  prefetchCachedConfig,
  readCachedConfig,
  refreshCachedConfig,
  resetConfigCacheForTest
}
