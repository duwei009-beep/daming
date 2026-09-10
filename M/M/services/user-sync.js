const request = options => new Promise((resolve, reject) => {
  wx.request({
    ...options,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response)
        return
      }
      const message = response.data && response.data.message
        ? response.data.message
        : `用户同步失败: HTTP ${response.statusCode}`
      reject(new Error(message))
    },
    fail: reject
  })
})

const getPayload = response => {
  const body = response && response.data
  if (!body || typeof body !== 'object') return {}
  return body.data && typeof body.data === 'object' ? body.data : body
}

const syncUserLogin = async user => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const apiBase = globalData.apiBase || ''
  if (!apiBase) return {}
  const platform = globalData.miniappPlatform || globalData.platform || 'wechat'

  const response = await request({
    url: `${apiBase}/users/login`,
    method: 'POST',
    data: {
      platform,
      authSource: platform,
      ...(user || {})
    }
  })
  return getPayload(response)
}

module.exports = {
  syncUserLogin
}
