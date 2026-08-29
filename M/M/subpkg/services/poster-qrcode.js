const request = options => new Promise((resolve, reject) => {
  wx.request({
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

const fetchPosterQrcode = async ({
  apiUrl,
  type,
  page = 'pages/quiz/quiz',
  scene = '',
  width = 430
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
      envVersion: 'release'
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
