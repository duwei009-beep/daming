const { withAssetUrls } = require('../utils/assets')
const { loadCachedConfig } = require('../utils/config-cache')

const loadMineConfig = async () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const inlineConfig = globalData.mineConfig || {}
  const apiUrl = globalData.mineConfigApi || ''
  let remoteConfig = {}

  remoteConfig = await loadCachedConfig({
    cacheKey: 'mine-config',
    url: apiUrl,
    onError: error => console.warn('读取线上个人中心配置失败，已使用本地默认个人中心配置', error)
  })

  return withAssetUrls({
    ...inlineConfig,
    ...remoteConfig,
    pageImages: {
      ...(inlineConfig.pageImages || {}),
      ...(remoteConfig.pageImages || {})
    }
  })
}

module.exports = {
  loadMineConfig
}
