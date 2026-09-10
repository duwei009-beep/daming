const request = options => new Promise((resolve, reject) => {
  tt.request({
    ...options,
    success: resolve,
    fail: reject
  })
})

const getImageUrl = payload => {
  if (!payload) return ''
  if (typeof payload === 'string') return payload

  return payload.url
    || payload.qrcode
    || payload.qrCode
    || payload.imageUrl
    || (payload.data && getImageUrl(payload.data))
    || ''
}

const getMiniappPlatform = () => {
  try {
    const app = typeof getApp === 'function' ? getApp() : null
    const globalData = app && app.globalData ? app.globalData : {}
    return globalData.miniappPlatform || globalData.platform || 'wechat'
  } catch (error) {
    return 'wechat'
  }
}

const fetchPosterQrcode = async ({
  apiUrl,
  type,
  page = 'pages/quiz/quiz',
  scene = '',
  width = 430,
  fallbackUrl = ''
}) => {
  if (!apiUrl) return ''

  const response = await request({
    url: apiUrl,
    method: 'POST',
    data: {
      scene: scene || `type=${type}`,
      page,
      width,
      checkPath: false,
      envVersion: 'release',
      platform: getMiniappPlatform(),
      fallbackUrl
    }
  })
  const imageUrl = getImageUrl(response.data)

  if (!imageUrl) {
    throw new Error('二维码接口未返回图片 URL')
  }

  return imageUrl
}

module.exports = {
  fetchPosterQrcode
}
