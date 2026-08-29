const request = options => new Promise((resolve, reject) => {
  wx.request({
    ...options,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response)
        return
      }
      reject(new Error(`图鉴详情配置请求失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const getPayload = response => {
  const body = response && response.data
  if (!body || typeof body !== 'object') return {}
  return body.data && typeof body.data === 'object' ? body.data : body
}

const findConfigById = (config, id) => {
  if (!config || typeof config !== 'object') return {}

  if (Array.isArray(config)) {
    const matched = config.find(item => item && item.id === id)
    return matched || {}
  }

  if (Array.isArray(config.items)) {
    const matched = config.items.find(item => item && item.id === id)
    return matched || {}
  }

  if (config[id] && typeof config[id] === 'object') {
    return config[id]
  }

  if (config.id === id) {
    return config
  }

  return (config.topSection || config.pageImages) ? config : {}
}

const TOP_SECTION_KEYS = [
  'brandImage',
  'title',
  'subtitle',
  'tags',
  'description',
  'imageMode',
  'images'
]

const pickLegacyTopSection = config => {
  if (!config || typeof config !== 'object') return {}

  return TOP_SECTION_KEYS.reduce((result, key) => {
    if (Object.prototype.hasOwnProperty.call(config, key)) {
      result[key] = config[key]
    }
    return result
  }, {})
}

const normalizeDetailConfig = config => {
  if (!config || typeof config !== 'object') {
    return {
      topSection: {},
      pageImages: {}
    }
  }

  return {
    ...config,
    topSection: {
      ...pickLegacyTopSection(config),
      ...(config.topSection || {})
    },
    pageImages: {
      ...(config.pageImages || {}),
      ...(config.imageAssets || {}),
      ...(config.assets || {})
    }
  }
}

const buildRequestUrl = (apiUrl, id) => {
  if (apiUrl.indexOf('{id}') !== -1) {
    return apiUrl.replace('{id}', encodeURIComponent(id))
  }

  const separator = apiUrl.indexOf('?') === -1 ? '?' : '&'
  return `${apiUrl}${separator}id=${encodeURIComponent(id)}`
}

const loadDetailConfig = async id => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const inlineConfig = normalizeDetailConfig(findConfigById(globalData.detailConfig, id))
  const apiUrl = globalData.detailConfigApi || ''
  let remoteConfig = {
    topSection: {},
    pageImages: {}
  }

  if (apiUrl) {
    try {
      const response = await request({
        url: buildRequestUrl(apiUrl, id),
        method: 'GET'
      })
      remoteConfig = normalizeDetailConfig(findConfigById(getPayload(response), id))
    } catch (error) {
      console.warn('读取线上图鉴详情配置失败，已使用本地图鉴详情默认配置', error)
    }
  }

  return {
    ...inlineConfig,
    ...remoteConfig,
    topSection: {
      ...inlineConfig.topSection,
      ...remoteConfig.topSection
    },
    pageImages: {
      ...inlineConfig.pageImages,
      ...remoteConfig.pageImages
    }
  }
}

const loadDetailTopSectionConfig = async id => {
  const config = await loadDetailConfig(id)
  return config.topSection || {}
}

module.exports = {
  loadDetailConfig,
  loadDetailTopSectionConfig
}
