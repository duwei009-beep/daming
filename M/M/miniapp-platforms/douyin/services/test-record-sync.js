const {
  clearTestRecords,
  mergeTestRecords,
  saveTestRecord
} = require('../utils/test-records')

const request = options => new Promise((resolve, reject) => {
  tt.request({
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

const getApiBase = () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  return globalData.apiBase || ''
}

const getMiniappPlatform = () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  return globalData.miniappPlatform || globalData.platform || 'wechat'
}

const buildQuery = params => Object.keys(params || {})
  .filter(key => params[key] !== undefined && params[key] !== null && params[key] !== '')
  .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
  .join('&')

const syncTestRecord = async record => {
  const platform = getMiniappPlatform()
  const localRecord = {
    ...(record || {}),
    platform: (record && record.platform) || platform,
    recordId: (record && (record.recordId || record.id)) || `tr-local-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    createdAt: (record && (record.createdAt || record.finishedAt || record.time)) || ''
  }
  saveTestRecord(localRecord)

  const apiBase = getApiBase()
  if (!apiBase) return localRecord

  const response = await request({
    url: `${apiBase}/test-records`,
    method: 'POST',
    data: localRecord
  })
  const synced = getPayload(response)
  saveTestRecord({
    ...localRecord,
    ...synced
  })
  return synced
}

const fetchTestRecords = async params => {
  const apiBase = getApiBase()
  if (!apiBase) return []

  const query = buildQuery({
    platform: getMiniappPlatform(),
    ...(params || {})
  })
  const response = await request({
    url: `${apiBase}/test-records${query ? `?${query}` : ''}`,
    method: 'GET'
  })
  const payload = getPayload(response)
  const list = Array.isArray(payload) ? payload : (payload.records || [])
  return mergeTestRecords(list)
}

const clearRemoteTestRecords = async params => {
  clearTestRecords()
  const apiBase = getApiBase()
  if (!apiBase) return {}

  const query = buildQuery({
    platform: getMiniappPlatform(),
    ...(params || {})
  })
  const response = await request({
    url: `${apiBase}/test-records${query ? `?${query}` : ''}`,
    method: 'DELETE'
  })
  return getPayload(response)
}

module.exports = {
  syncTestRecord,
  fetchTestRecords,
  clearRemoteTestRecords
}
