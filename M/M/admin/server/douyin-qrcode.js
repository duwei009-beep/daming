const fs = require('fs/promises')
const path = require('path')
const https = require('https')
const crypto = require('crypto')
const { getAccessToken, getDouyinCredentials } = require('./douyin-auth')

const postJsonForBuffer = (url, payload) => new Promise((resolve, reject) => {
  const body = Buffer.from(JSON.stringify(payload || {}))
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

const firstText = (...values) => values
  .map(value => String(value || '').trim())
  .find(Boolean) || ''

const buildQrcodePath = ({ page, scene }) => {
  const cleanPage = firstText(page, 'pages/quiz/quiz').replace(/^\/+/, '')
  const cleanScene = firstText(scene)
  const target = cleanScene ? `${cleanPage}?${cleanScene}` : cleanPage
  return encodeURIComponent(target)
}

const parseErrorPayload = response => {
  const bodyText = response.body.toString('utf8').trim()
  if (!bodyText) return null
  if (response.contentType.indexOf('application/json') === -1 && bodyText.charAt(0) !== '{') return null

  try {
    return JSON.parse(bodyText)
  } catch (error) {
    return null
  }
}

const assertQrcodeResponse = response => {
  const errorPayload = parseErrorPayload(response)
  if (!errorPayload) return

  const message = errorPayload.err_tips
    || errorPayload.errmsg
    || errorPayload.message
    || '抖音小程序码生成失败'
  throw new Error(message)
}

const createDouyinPosterQrcode = async ({
  config,
  requestPayload,
  uploadRoot,
  publicBaseUrl,
  saveUploadFile
}) => {
  const douyinConfig = (config && (config.douyin || config.tt)) || {}
  const credentials = getDouyinCredentials(config)
  const fallbackUrl = firstText(
    requestPayload && requestPayload.fallbackUrl,
    douyinConfig.fallbackUrl,
    config && config.douyinFallbackUrl,
    config && config.fallbackUrl
  )

  if (!credentials.appId || !credentials.appSecret) {
    return fallbackUrl
  }

  const accessToken = await getAccessToken(credentials)
  const apiUrl = `https://developer.toutiao.com/api/apps/qrcode?access_token=${encodeURIComponent(accessToken)}`
  const response = await postJsonForBuffer(apiUrl, {
    appname: firstText(
      (requestPayload || {}).appname,
      (requestPayload || {}).appName,
      douyinConfig.appname,
      douyinConfig.appName,
      config && config.douyinAppName,
      'douyin'
    ),
    path: buildQrcodePath(requestPayload || {}),
    width: Number((requestPayload || {}).width || 430),
    line_color: (requestPayload || {}).lineColor || douyinConfig.lineColor || { r: 0, g: 0, b: 0 },
    background: (requestPayload || {}).background || douyinConfig.background || { r: 255, g: 255, b: 255 },
    set_icon: (requestPayload || {}).setIcon === undefined
      ? Boolean(douyinConfig.setIcon)
      : Boolean((requestPayload || {}).setIcon)
  })
  assertQrcodeResponse(response)

  const folder = path.join(uploadRoot, 'qrcode', 'douyin')
  await fs.mkdir(folder, { recursive: true })
  const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.png`
  if (typeof saveUploadFile === 'function') {
    const upload = await saveUploadFile({
      folder: 'qrcode/douyin',
      filename,
      bytes: response.body
    })
    return upload.url
  }

  await fs.writeFile(path.join(folder, filename), response.body)
  return `${publicBaseUrl}/uploads/qrcode/douyin/${filename}`
}

module.exports = {
  buildQrcodePath,
  createDouyinPosterQrcode
}
