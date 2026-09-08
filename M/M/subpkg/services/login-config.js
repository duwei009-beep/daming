const { withAssetUrls } = require('../../utils/assets')
const { loadCachedConfig } = require('../../utils/config-cache')

const DEFAULT_LOGIN_CONFIG = {
  pageImages: {
    backgroundImage: '/uploads/static/assets/images/login/login-page-bg.jpg',
    buttonImage: '/uploads/static/assets/images/login/login-phone-button.png',
    logoImage: ''
  }
}

const loadLoginConfig = async () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const inlineConfig = globalData.loginConfig || {}
  const apiUrl = globalData.loginConfigApi || ''
  let remoteConfig = {}

  remoteConfig = await loadCachedConfig({
    cacheKey: 'login-config',
    url: apiUrl,
    onError: error => console.warn('读取线上登录页配置失败，已使用本地默认登录页配置', error)
  })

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
