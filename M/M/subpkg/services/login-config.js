const { withAssetUrls } = require('../../utils/assets')

const DEFAULT_LOGIN_CONFIG = {
  pageImages: {
    backgroundImage: '/uploads/static/assets/images/login/login-page-bg.jpg'
  }
}

const request = options => new Promise((resolve, reject) => {
  wx.request({
    ...options,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response)
        return
      }
      reject(new Error(`登录页配置请求失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const getPayload = response => {
  const body = response && response.data
  if (!body || typeof body !== 'object') return {}
  return body.data && typeof body.data === 'object' ? body.data : body
}

const loadLoginConfig = async () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const inlineConfig = globalData.loginConfig || {}
  const apiUrl = globalData.loginConfigApi || ''
  let remoteConfig = {}

  if (apiUrl) {
    try {
      const response = await request({
        url: apiUrl,
        method: 'GET'
      })
      remoteConfig = getPayload(response)
    } catch (error) {
      console.warn('读取线上登录页配置失败，已使用本地默认登录页配置', error)
    }
  }

  return withAssetUrls({
    ...DEFAULT_LOGIN_CONFIG,
    ...inlineConfig,
    ...remoteConfig,
    pageImages: {
      ...(DEFAULT_LOGIN_CONFIG.pageImages || {}),
      ...(inlineConfig.pageImages || {}),
      ...(remoteConfig.pageImages || {})
    }
  })
}

module.exports = {
  DEFAULT_LOGIN_CONFIG,
  loadLoginConfig
}
