const { wxLogin } = require('../../services/auth')

const runtime = () => {
  const app = getApp()
  const globalData = (app && app.globalData) || {}
  return { apiBase: globalData.apiBase || '', platform: globalData.miniappPlatform || globalData.platform || 'wechat' }
}

const request = (route, options = {}) => new Promise((resolve, reject) => {
  const { apiBase } = runtime()
  if (!apiBase) { reject(new Error('试穿服务暂不可用')); return }
  wx.request({
    url: `${apiBase}/tryon/${route}`, timeout: 45000,
    ...options,
    success(response) {
      const body = response.data || {}
      if (response.statusCode < 200 || response.statusCode >= 300 || body.code !== 0) {
        reject(new Error(body.message || '试穿请求失败，请稍后重试'))
        return
      }
      resolve(body.data || {})
    },
    fail: () => reject(new Error('网络连接失败，请稍后重试'))
  })
})

const readPhoto = filePath => new Promise((resolve, reject) => {
  wx.getFileSystemManager().readFile({ filePath, success: result => resolve(result.data), fail: reject })
})

const loadTryOnConfig = costumeId => request(`config?costumeId=${encodeURIComponent(costumeId)}`)
const createTryOn = async ({ costumeId, photoPath, consent }) => {
  if (!consent) throw new Error('请先确认照片使用授权')
  const data = await readPhoto(photoPath)
  if (data.byteLength > 5 * 1024 * 1024) throw new Error('照片不能超过5MB，请选择较小的照片')
  const loginCode = await wxLogin({ force: true })
  return request(`jobs?costumeId=${encodeURIComponent(costumeId)}`, {
    method: 'POST', data,
    header: {
      'content-type': 'application/octet-stream', 'x-tryon-consent': 'true',
      'x-miniapp-platform': runtime().platform, 'x-tryon-login-code': loginCode
    }
  })
}

const getTryOn = job => request(`jobs/${job.id}`, { header: { 'x-tryon-token': job.token } })
const deleteTryOn = job => request(`jobs/${job.id}`, {
  method: 'DELETE', header: { 'x-tryon-token': job.token }
})

module.exports = { loadTryOnConfig, createTryOn, getTryOn, deleteTryOn }
