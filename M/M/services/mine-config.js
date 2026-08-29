const { withAssetUrls } = require('../utils/assets')

const request = options => new Promise((resolve, reject) => {
  wx.request({
    ...options,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response)
        return
      }
      reject(new Error(`个人中心配置请求失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const getPayload = response => {
  const body = response && response.data
  if (!body || typeof body !== 'object') return {}
  return body.data && typeof body.data === 'object' ? body.data : body
}

const loadMineConfig = async () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const inlineConfig = globalData.mineConfig || {}
  const apiUrl = globalData.mineConfigApi || ''
  let remoteConfig = {}

  if (apiUrl) {
    try {
      const response = await request({
        url: apiUrl,
        method: 'GET'
      })
      remoteConfig = getPayload(response)
    } catch (error) {
      console.warn('读取线上个人中心配置失败，已使用本地默认个人中心配置', error)
    }
  }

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
