const { atlasConfig: defaultAtlasConfig } = require('../data/atlas-config')
const { assetUrl, withAssetUrls } = require('../utils/assets')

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

const mergeModeFilters = (...configs) => {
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

  return defaultAtlasConfig.modeFilters.map((item) => {
    const override = overrideMap[item.key] || {}
    return {
      key: item.key,
      label: typeof override.label === 'string' && override.label.trim()
        ? override.label.trim()
        : item.label,
      range: typeof override.range === 'string' && override.range.trim()
        ? override.range.trim()
        : item.range,
      image: assetUrl(override.image || item.image || ''),
      activeImage: assetUrl(override.activeImage || item.activeImage || '')
    }
  })
}

const mergeCategoryFilters = (...configs) => {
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

  return defaultAtlasConfig.categoryFilters.map((item) => {
    const override = overrideMap[item.key] || {}
    return {
      key: item.key,
      label: typeof override.label === 'string' && override.label.trim()
        ? override.label.trim()
        : item.label,
      image: assetUrl(override.image || item.image || ''),
      activeImage: assetUrl(override.activeImage || item.activeImage || '')
    }
  })
}

const loadAtlasConfig = async () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const inlineConfig = globalData.atlasConfig || {}
  const apiUrl = globalData.atlasConfigApi || ''
  let remoteConfig = {}

  if (apiUrl) {
    const response = await request({
      url: apiUrl,
      method: 'GET'
    })
    remoteConfig = getPayload(response)
  }

  return {
    modeFilters: mergeModeFilters(inlineConfig, remoteConfig),
    categoryFilters: mergeCategoryFilters(inlineConfig, remoteConfig),
    pageImages: withAssetUrls({
      ...(inlineConfig.pageImages || {}),
      ...(remoteConfig.pageImages || {})
    })
  }
}

module.exports = {
  defaultAtlasConfig,
  loadAtlasConfig
}
