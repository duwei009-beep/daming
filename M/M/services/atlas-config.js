const { atlasConfig: defaultAtlasConfig } = require('../data/atlas-config')
const { assetUrl, withAssetUrls } = require('../utils/assets')

const DEFAULT_BRAND_SUBTITLE = defaultAtlasConfig.brandSubtitle || '3 分钟看懂明朝服饰'

const request = options => new Promise((resolve, reject) => {
  wx.request({
    ...options,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response)
        return
      }
      reject(new Error(`图鉴配置请求失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const getPayload = response => {
  const body = response && response.data
  if (!body || typeof body !== 'object') return {}
  return body.data && typeof body.data === 'object' ? body.data : body
}

const normalizeModeFilter = (item = {}) => ({
  key: item.key,
  label: typeof item.label === 'string' && item.label.trim()
    ? item.label.trim()
    : item.key,
  range: typeof item.range === 'string' && item.range.trim()
    ? item.range.trim()
    : '',
  image: assetUrl(item.image || ''),
  activeImage: assetUrl(item.activeImage || '')
})

const normalizeCategoryFilter = (item = {}) => ({
  key: item.key,
  label: typeof item.label === 'string' && item.label.trim()
    ? item.label.trim()
    : item.key,
  parentKey: typeof item.parentKey === 'string' ? item.parentKey.trim() : '',
  image: assetUrl(item.image || ''),
  activeImage: assetUrl(item.activeImage || '')
})

const authoritativeModeFilters = (config) => {
  if (!config || !Array.isArray(config.modeFilters)) return null
  const filters = config.modeFilters
    .filter(item => item && item.key)
    .map(normalizeModeFilter)
  return filters.length ? filters : null
}

const authoritativeCategoryFilters = (config) => {
  if (!config || !Array.isArray(config.categoryFilters)) return null
  const filters = config.categoryFilters
    .filter(item => item && item.key)
    .map(normalizeCategoryFilter)
  return filters.length ? filters : null
}

const normalizeAtlasItem = (item = {}) => withAssetUrls({
  id: item.id,
  displayName: item.displayName || item.name || item.title || item.id,
  typeLabel: item.typeLabel || item.subtitle || '',
  ribbon: item.ribbon || '',
  modeKey: item.modeKey || '',
  categoryKey: item.categoryKey || item.group || '',
  group: item.group || item.categoryKey || '',
  image: item.image || '',
  visualClass: item.visualClass || ''
})

const mergeAtlasItems = (...configs) => {
  const source = [...configs]
    .reverse()
    .find(config => config && Array.isArray(config.items) && config.items.length)
  if (!source) return []
  return source.items
    .filter(item => item && item.id)
    .map(normalizeAtlasItem)
}

const mergeModeFilters = (...configs) => {
  const authoritative = authoritativeModeFilters(configs[configs.length - 1])
  if (authoritative) return authoritative

  const overrideMap = {}

  configs.forEach((config) => {
    const modeFilters = config && Array.isArray(config.modeFilters)
      ? config.modeFilters
      : []

    modeFilters.forEach((item) => {
      if (!item || !item.key) return
      overrideMap[item.key] = {
        ...(overrideMap[item.key] || {}),
        ...item
      }
    })
  })

  const mergedKeys = new Set()
  const mergedFilters = defaultAtlasConfig.modeFilters.map((item) => {
    const override = overrideMap[item.key] || {}
    mergedKeys.add(item.key)
    return normalizeModeFilter({
      ...item,
      ...override,
      label: override.label || item.label,
      range: override.range || item.range,
      image: override.image || item.image,
      activeImage: override.activeImage || item.activeImage
    })
  })

  Object.keys(overrideMap).forEach((key) => {
    if (mergedKeys.has(key)) return
    const override = overrideMap[key] || {}
    mergedFilters.push(normalizeModeFilter({
      key,
      ...override
    }))
  })

  return mergedFilters
}

const mergeCategoryFilters = (...configs) => {
  const authoritative = authoritativeCategoryFilters(configs[configs.length - 1])
  if (authoritative) return authoritative

  const overrideMap = {}

  configs.forEach((config) => {
    const categoryFilters = config && Array.isArray(config.categoryFilters)
      ? config.categoryFilters
      : []

    categoryFilters.forEach((item) => {
      if (!item || !item.key) return
      overrideMap[item.key] = {
        ...(overrideMap[item.key] || {}),
        ...item
      }
    })
  })

  const mergedKeys = new Set()
  const mergedFilters = defaultAtlasConfig.categoryFilters.map((item) => {
    const override = overrideMap[item.key] || {}
    mergedKeys.add(item.key)
    return normalizeCategoryFilter({
      ...item,
      ...override,
      label: override.label || item.label,
      image: override.image || item.image,
      activeImage: override.activeImage || item.activeImage
    })
  })

  Object.keys(overrideMap).forEach((key) => {
    if (mergedKeys.has(key)) return
    const override = overrideMap[key] || {}
    mergedFilters.push(normalizeCategoryFilter({
      key,
      ...override
    }))
  })

  return mergedFilters
}

const mergeBrandSubtitle = (...configs) => {
  const source = [...configs]
    .reverse()
    .find(config => config && typeof config.brandSubtitle === 'string' && config.brandSubtitle.trim())
  return source ? source.brandSubtitle.trim() : DEFAULT_BRAND_SUBTITLE
}

const loadAtlasConfig = async () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const inlineConfig = globalData.atlasConfig || {}
  const apiUrl = globalData.atlasConfigApi || ''
  let remoteConfig = {}

  if (apiUrl) {
    try {
      const response = await request({
        url: apiUrl,
        method: 'GET'
      })
      remoteConfig = getPayload(response)
    } catch (error) {
      console.warn('读取线上图鉴配置失败，已使用本地图鉴默认配置', error)
    }
  }

  return {
    brandSubtitle: mergeBrandSubtitle(inlineConfig, remoteConfig),
    modeFilters: mergeModeFilters(inlineConfig, remoteConfig),
    categoryFilters: mergeCategoryFilters(inlineConfig, remoteConfig),
    items: mergeAtlasItems(inlineConfig, remoteConfig),
    pageImages: withAssetUrls({
      ...(inlineConfig.pageImages || {}),
      ...(remoteConfig.pageImages || {})
    })
  }
}

module.exports = {
  DEFAULT_BRAND_SUBTITLE,
  defaultAtlasConfig,
  loadAtlasConfig
}
