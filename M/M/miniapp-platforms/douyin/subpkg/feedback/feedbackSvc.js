const getPayload = (response, fallbackMessage) => {
  const body = response && response.data
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw new Error((body && body.message) || fallbackMessage)
  }
  if (body && typeof body === 'object' && Number(body.code || 0) !== 0) {
    throw new Error(body.message || fallbackMessage)
  }
  return body && body.data !== undefined ? body.data : body
}

const getApiBase = () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  return String(globalData.apiBase || '').replace(/\/+$/, '')
}

const getMiniappPlatform = () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  return globalData.miniappPlatform || globalData.platform || 'wechat'
}

const readFile = filePath => new Promise((resolve, reject) => {
  tt.getFileSystemManager().readFile({
    filePath,
    success: result => resolve(result.data),
    fail: reject
  })
})

const request = options => new Promise((resolve, reject) => {
  tt.request({
    ...options,
    success: resolve,
    fail: reject
  })
})

const uploadFeedbackImage = async (filePath, index = 0) => {
  const apiBase = getApiBase()
  if (!apiBase) throw new Error('反馈接口未配置')
  const extMatch = String(filePath || '').match(/\.(png|jpe?g|webp)(?:\?|$)/i)
  const filename = `feedback-${Date.now()}-${index}.${extMatch ? extMatch[1].toLowerCase() : 'jpg'}`
  const bytes = await readFile(filePath)
  const response = await request({
    url: `${apiBase}/feedback-upload?filename=${encodeURIComponent(filename)}`,
    method: 'POST',
    data: bytes,
    header: { 'content-type': 'application/octet-stream' }
  })
  return getPayload(response, '截图上传失败')
}

const submitFeedback = async payload => {
  const apiBase = getApiBase()
  if (!apiBase) throw new Error('反馈接口未配置')
  const platform = getMiniappPlatform()
  const response = await request({
    url: `${apiBase}/feedbacks`,
    method: 'POST',
    data: {
      platform,
      ...(payload || {})
    },
    header: { 'content-type': 'application/json' }
  })
  return getPayload(response, '反馈提交失败')
}

module.exports = {
  submitFeedback,
  uploadFeedbackImage
}
