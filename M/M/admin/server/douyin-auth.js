const https = require('https')
const crypto = require('crypto')

const ACCESS_TOKEN_CACHE_TTL_BUFFER_MS = 5 * 60 * 1000

let accessTokenCache = {
  key: '',
  token: '',
  expiresAt: 0
}

const requestJson = url => new Promise((resolve, reject) => {
  https.get(url, response => {
    const chunks = []
    response.on('data', chunk => chunks.push(chunk))
    response.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8')
      try {
        resolve(body ? JSON.parse(body) : {})
      } catch (error) {
        reject(new Error('抖音接口返回格式异常'))
      }
    })
  }).on('error', reject)
})

const postJson = (url, payload) => new Promise((resolve, reject) => {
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
      const text = Buffer.concat(chunks).toString('utf8')
      try {
        resolve(text ? JSON.parse(text) : {})
      } catch (error) {
        reject(new Error('抖音接口返回格式异常'))
      }
    })
  })
  request.on('error', reject)
  request.write(body)
  request.end()
})

const getResponseData = payload => (
  payload && payload.data && typeof payload.data === 'object'
    ? payload.data
    : (payload || {})
)

const getErrorCode = payload => Number(
  (payload && (payload.err_no ?? payload.errcode ?? payload.error_code ?? payload.error)) || 0
)

const getErrorMessage = (payload, fallbackMessage) => (
  (payload && (payload.err_tips || payload.errmsg || payload.message || payload.description))
  || fallbackMessage
)

const assertCredentials = ({ appId, appSecret }) => {
  if (!appId || !appSecret) {
    throw new Error('服务器缺少抖音 AppID 或 AppSecret 配置')
  }
}

const assertDouyinOk = (payload, fallbackMessage) => {
  const errorCode = getErrorCode(payload)
  if (errorCode) throw new Error(getErrorMessage(payload, fallbackMessage))
}

const clearAccessTokenCache = ({ appId, appSecret } = {}) => {
  const cacheKey = appId && appSecret ? `${appId}:${appSecret}` : ''
  if (!cacheKey || accessTokenCache.key === cacheKey) {
    accessTokenCache = { key: '', token: '', expiresAt: 0 }
  }
}

const getDouyinCredentials = (config = {}) => {
  const qrcode = config.qrcode || config || {}
  const douyin = qrcode.douyin || qrcode.tt || {}
  const directDouyinAppId = /^tt/i.test(String(qrcode.appId || '')) ? qrcode.appId : ''
  const directDouyinSecret = directDouyinAppId ? qrcode.appSecret : ''
  return {
    appId: process.env.DOUYIN_APP_ID || process.env.TT_APP_ID || douyin.appId || qrcode.douyinAppId || directDouyinAppId || '',
    appSecret: process.env.DOUYIN_APP_SECRET || process.env.TT_APP_SECRET || douyin.appSecret || qrcode.douyinAppSecret || directDouyinSecret || ''
  }
}

const code2Session = async ({ appId, appSecret, loginCode, anonymousCode = '' }) => {
  assertCredentials({ appId, appSecret })
  if (!loginCode && !anonymousCode) throw new Error('缺少抖音登录凭证')

  const params = new URLSearchParams({
    appid: appId,
    secret: appSecret
  })
  if (loginCode) params.set('code', loginCode)
  if (anonymousCode) params.set('anonymous_code', anonymousCode)

  const payload = await requestJson(`https://developer.toutiao.com/api/apps/v2/jscode2session?${params}`)
  assertDouyinOk(payload, '抖音登录校验失败')
  const data = getResponseData(payload)
  const openid = data.openid || data.open_id || data.anonymous_openid || ''
  if (!openid) throw new Error('抖音登录未返回 openid')

  return {
    openid,
    anonymousOpenid: data.anonymous_openid || '',
    unionid: data.unionid || data.union_id || '',
    sessionKey: data.session_key || data.sessionKey || ''
  }
}

const getAccessToken = async ({ appId, appSecret, forceRefresh = false }) => {
  assertCredentials({ appId, appSecret })
  const cacheKey = `${appId}:${appSecret}`
  if (
    !forceRefresh
    && accessTokenCache.key === cacheKey
    && accessTokenCache.token
    && accessTokenCache.expiresAt > Date.now()
  ) {
    return accessTokenCache.token
  }

  const payload = await postJson('https://developer.toutiao.com/api/apps/v2/token', {
    appid: appId,
    secret: appSecret,
    grant_type: 'client_credential'
  })
  assertDouyinOk(payload, '抖音 access_token 获取失败')
  const data = getResponseData(payload)
  if (!data.access_token) throw new Error('抖音 access_token 获取失败')

  accessTokenCache = {
    key: cacheKey,
    token: data.access_token,
    expiresAt: Date.now() + Math.max(0, Number(data.expires_in || 7200) * 1000 - ACCESS_TOKEN_CACHE_TTL_BUFFER_MS)
  }
  return accessTokenCache.token
}

const decryptPhoneData = ({ appId, sessionKey, encryptedData, iv }) => {
  if (!appId) throw new Error('服务器缺少抖音 AppID 配置')
  if (!sessionKey || !encryptedData || !iv) throw new Error('缺少手机号加密授权数据')

  let decoded
  try {
    const decipher = crypto.createDecipheriv(
      'aes-128-cbc',
      Buffer.from(sessionKey, 'base64'),
      Buffer.from(iv, 'base64')
    )
    decoded = Buffer.concat([
      decipher.update(Buffer.from(encryptedData, 'base64')),
      decipher.final()
    ]).toString('utf8')
  } catch (error) {
    throw new Error('抖音手机号授权数据解析失败')
  }

  let phoneInfo
  try {
    phoneInfo = JSON.parse(decoded)
  } catch (error) {
    throw new Error('抖音手机号授权数据格式异常')
  }

  if (phoneInfo.watermark && phoneInfo.watermark.appid && phoneInfo.watermark.appid !== appId) {
    throw new Error('抖音手机号授权来源校验失败')
  }

  const phoneNumber = phoneInfo.purePhoneNumber || phoneInfo.phoneNumber || phoneInfo.phone_number || ''
  if (!phoneNumber) throw new Error('抖音手机号授权未返回号码')
  return {
    phoneNumber,
    countryCode: phoneInfo.countryCode || phoneInfo.country_code || '',
    watermark: phoneInfo.watermark || {}
  }
}

module.exports = {
  clearAccessTokenCache,
  code2Session,
  decryptPhoneData,
  getAccessToken,
  getDouyinCredentials
}
