const request = options => new Promise((resolve, reject) => {
  wx.request({
    ...options,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response)
        return
      }
      reject(new Error(`结果页配置请求失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const getPayload = response => {
  const body = response && response.data
  if (!body || typeof body !== 'object') return {}
  return body.data && typeof body.data === 'object' ? body.data : body
}

const pickByType = (config, type) => {
  if (!config || typeof config !== 'object') return {}

  if (Array.isArray(config)) {
    return config.find(item => item && item.type === type) || {}
  }

  if (Array.isArray(config.items)) {
    return config.items.find(item => item && item.type === type) || {}
  }

  if (config.profiles && config.profiles[type]) {
    return config.profiles[type]
  }

  if (config[type] && typeof config[type] === 'object') {
    return config[type]
  }

  if (config.type === type) {
    return config
  }

  return {}
}

const normalizeResultConfig = (config, type) => {
  if (!config || typeof config !== 'object') {
    return {
      resultPage: {},
      result: {}
    }
  }

  const profileConfig = pickByType(config, type)
  const resultConfig = profileConfig.result
    ? {
      ...profileConfig,
      ...profileConfig.result
    }
    : profileConfig

  return {
    resultPage: config.resultPage || {},
    result: resultConfig || {}
  }
}

const mergeResultConfig = (base, override) => ({
  resultPage: {
    ...(base.resultPage || {}),
    ...(override.resultPage || {}),
    revealComplete: {
      ...((base.resultPage || {}).revealComplete || {}),
      ...((override.resultPage || {}).revealComplete || {})
    },
    poster: {
      ...((base.resultPage || {}).poster || {}),
      ...((override.resultPage || {}).poster || {})
    }
  },
  result: {
    ...(base.result || {}),
    ...(override.result || {}),
    poster: {
      ...((base.result || {}).poster || {}),
      ...((override.result || {}).poster || {})
    }
  }
})

const buildRequestUrl = (apiUrl, type) => {
  if (apiUrl.indexOf('{type}') !== -1) {
    return apiUrl.replace('{type}', encodeURIComponent(type))
  }

  const separator = apiUrl.indexOf('?') === -1 ? '?' : '&'
  return `${apiUrl}${separator}type=${encodeURIComponent(type)}`
}

const loadResultConfig = async type => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const inlineConfig = normalizeResultConfig(globalData.resultConfig, type)
  const apiUrl = globalData.resultConfigApi || ''
  let remoteConfig = {
    resultPage: {},
    result: {}
  }

  if (apiUrl) {
    try {
      const response = await request({
        url: buildRequestUrl(apiUrl, type),
        method: 'GET'
      })
      remoteConfig = normalizeResultConfig(getPayload(response), type)
    } catch (error) {
      console.warn('读取线上身份结果配置失败，已使用本地默认身份结果配置', error)
    }
  }

  return mergeResultConfig(inlineConfig, remoteConfig)
}

module.exports = {
  loadResultConfig
}
