const request = options => new Promise((resolve, reject) => {
  wx.request({
    ...options,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response)
        return
      }
      reject(new Error(`测试记录同步失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const getPayload = response => {
  const body = response && response.data
  if (!body || typeof body !== 'object') return {}
  return body.data && typeof body.data === 'object' ? body.data : body
}

const syncTestRecord = async record => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const apiBase = globalData.apiBase || ''
  if (!apiBase) return {}

  const response = await request({
    url: `${apiBase}/test-records`,
    method: 'POST',
    data: record || {}
  })
  return getPayload(response)
}

module.exports = {
  syncTestRecord
}
