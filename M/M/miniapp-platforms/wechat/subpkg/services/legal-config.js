const { loadCachedConfig } = require('../../utils/config-cache')

const loadLegalConfig = async (type = 'agreement') => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const apiBase = globalData.apiBase || ''

  if (!apiBase) return {}

  return loadCachedConfig({
    cacheKey: `legal-config-${type}`,
    url: `${apiBase}/legal-config?type=${encodeURIComponent(type)}`,
    onError: error => console.warn('读取线上协议配置失败，已使用本地默认协议配置', error)
  })
}

module.exports = {
  loadLegalConfig
}
