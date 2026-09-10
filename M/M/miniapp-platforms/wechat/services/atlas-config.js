const { getLocalAtlasData } = require('../utils/local-data')
const { assetUrl, withAssetUrls } = require('../utils/assets')
const { loadCachedConfig, readCachedConfig } = require('../utils/config-cache')

const defaultAtlasConfig = getLocalAtlasData().atlasConfig || {
  brandSubtitle: '3 分钟看懂明朝服饰',
  modeFilters: [],
  categoryFilters: []
}

const DEFAULT_BRAND_SUBTITLE = defaultAtlasConfig.brandSubtitle || '3 分钟看懂明朝服饰'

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

const getAtlasRuntimeConfig = () => {
  const app = typeof getApp === 'function' ? getApp() : null
  const globalData = app && app.globalData ? app.globalData : {}
  return {
    inlineConfig: globalData.atlasConfig || {},
    apiUrl: globalData.atlasConfigApi || ''
  }
}

const mergeAtlasConfig = (inlineConfig = {}, remoteConfig = {}) => ({
  brandSubtitle: mergeBrandSubtitle(inlineConfig, remoteConfig),
  modeFilters: mergeModeFilters(inlineConfig, remoteConfig),
  categoryFilters: mergeCategoryFilters(inlineConfig, remoteConfig),
  items: mergeAtlasItems(inlineConfig, remoteConfig),
  pageImages: withAssetUrls({
    ...(inlineConfig.pageImages || {}),
    ...(remoteConfig.pageImages || {})
  })
})

const readCachedAtlasConfig = () => {
  const { inlineConfig, apiUrl } = getAtlasRuntimeConfig()
  const cachedConfig = readCachedConfig({
    cacheKey: 'atlas-config',
    url: apiUrl
  })

  return mergeAtlasConfig(inlineConfig, cachedConfig)
}

const loadAtlasConfig = async () => {
  const { inlineConfig, apiUrl } = getAtlasRuntimeConfig()
  let remoteConfig = {}

  remoteConfig = await loadCachedConfig({
    cacheKey: 'atlas-config',
    url: apiUrl,
    onError: error => console.warn('读取线上图鉴配置失败，已使用本地图鉴默认配置', error)
  })

  return mergeAtlasConfig(inlineConfig, remoteConfig)
}

module.exports = {
  DEFAULT_BRAND_SUBTITLE,
  defaultAtlasConfig,
  loadAtlasConfig,
  readCachedAtlasConfig
}
