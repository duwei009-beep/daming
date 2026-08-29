const fs = require('fs/promises')
const path = require('path')
const https = require('https')
const crypto = require('crypto')

const requestJson = url => new Promise((resolve, reject) => {
  https.get(url, response => {
    const chunks = []
    response.on('data', chunk => chunks.push(chunk))
    response.on('end', () => {
      try {
        const body = Buffer.concat(chunks).toString('utf8')
        resolve(JSON.parse(body))
      } catch (error) {
        reject(error)
      }
    })
  }).on('error', reject)
})

const postJsonForBuffer = (url, payload) => new Promise((resolve, reject) => {
  const body = Buffer.from(JSON.stringify(payload))
  const request = https.request(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': body.length
    }
  }, response => {
    const chunks = []
    response.on('data', chunk => chunks.push(chunk))
    response.on('end', () => {
      resolve({
        statusCode: response.statusCode,
        contentType: response.headers['content-type'] || '',
        body: Buffer.concat(chunks)
      })
    })
  })
  request.on('error', reject)
  request.write(body)
  request.end()
})

const getAccessToken = async ({ appId, appSecret }) => {
  const url = 'https://api.weixin.qq.com/cgi-bin/token'
    + `?grant_type=client_credential&appid=${encodeURIComponent(appId)}`
    + `&secret=${encodeURIComponent(appSecret)}`
  const payload = await requestJson(url)
  if (!payload.access_token) {
    throw new Error(payload.errmsg || 'Failed to get WeChat access token')
  }
  return payload.access_token
}

const createPosterQrcode = async ({
  config,
  requestPayload,
  uploadRoot,
  publicBaseUrl,
  saveUploadFile
}) => {
  const appId = process.env.WECHAT_APP_ID || config.appId
  const appSecret = process.env.WECHAT_APP_SECRET || config.appSecret

  if (!appId || !appSecret) {
    return config.fallbackUrl || ''
  }

  const accessToken = await getAccessToken({ appId, appSecret })
  const apiUrl = `https://api.weixin.qq.com/wxa/getwxacodeunlimit?access_token=${encodeURIComponent(accessToken)}`
  const response = await postJsonForBuffer(apiUrl, {
    scene: requestPayload.scene || '',
    page: requestPayload.page || 'pages/quiz/quiz',
    width: requestPayload.width || 430,
    check_path: requestPayload.checkPath === undefined ? false : Boolean(requestPayload.checkPath),
    env_version: requestPayload.envVersion || 'release'
  })

  if (response.contentType.indexOf('application/json') !== -1) {
    const errorPayload = JSON.parse(response.body.toString('utf8'))
    throw new Error(errorPayload.errmsg || 'Failed to create mini program code')
  }

  const folder = path.join(uploadRoot, 'qrcode')
  await fs.mkdir(folder, { recursive: true })
  const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.png`
  if (typeof saveUploadFile === 'function') {
    const upload = await saveUploadFile({
      folder: 'qrcode',
      filename,
      bytes: response.body
    })
    return upload.url
  }

  await fs.writeFile(path.join(folder, filename), response.body)
  return `${publicBaseUrl}/uploads/qrcode/${filename}`
}

module.exports = {
  createPosterQrcode
}
