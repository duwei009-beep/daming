const request = options => new Promise((resolve, reject) => {
  wx.request({
    ...options,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response)
        return
      }
      reject(new Error(`协议配置请求失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const getPayload = response => {
  const body = response && response.data
  if (!body || typeof body !== 'object') return {}
  return body.data && typeof body.data === 'object' ? body.data : body
}

const loadLegalConfig = async (type = 'agreement') => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const apiBase = globalData.apiBase || ''

  if (!apiBase) return {}

  const response = await request({
    url: `${apiBase}/legal-config?type=${encodeURIComponent(type)}`,
    method: 'GET'
  })

  return getPayload(response)
}

module.exports = {
  loadLegalConfig
}
