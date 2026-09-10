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
        reject(new Error('微信接口返回格式异常'))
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
        reject(new Error('微信接口返回格式异常'))
      }
    })
  })
  request.on('error', reject)
  request.write(body)
  request.end()
})

const getWechatCredentials = (config = {}) => {
  const qrcode = config.qrcode || config || {}
  const wechat = qrcode.wechat || qrcode.wx || {}
  return {
    appId: process.env.WECHAT_APP_ID || wechat.appId || qrcode.appId || '',
    appSecret: process.env.WECHAT_APP_SECRET || wechat.appSecret || qrcode.appSecret || ''
  }
}

const assertCredentials = ({ appId, appSecret }) => {
  if (!appId || !appSecret) {
    throw new Error('服务器缺少微信 AppID 或 AppSecret 配置')
  }
}

const assertWechatOk = (payload, fallbackMessage) => {
  const errcode = Number(payload && payload.errcode)
  if (errcode) {
    throw new Error((payload && payload.errmsg) || fallbackMessage)
  }
}

const isInvalidAccessTokenPayload = payload => {
  const errcode = Number(payload && payload.errcode)
  const errmsg = String((payload && payload.errmsg) || '')
  return [40001, 40014, 41001, 42001].includes(errcode)
    || /access_token/i.test(errmsg)
}

const clearAccessTokenCache = ({ appId, appSecret } = {}) => {
  const cacheKey = appId && appSecret ? `${appId}:${appSecret}` : ''
  if (!cacheKey || accessTokenCache.key === cacheKey) {
    accessTokenCache = { key: '', token: '', expiresAt: 0 }
  }
}

const code2Session = async ({ appId, appSecret, loginCode }) => {
  assertCredentials({ appId, appSecret })
  if (!loginCode) throw new Error('缺少微信登录凭证')

  const url = 'https://api.weixin.qq.com/sns/jscode2session'
    + `?appid=${encodeURIComponent(appId)}`
    + `&secret=${encodeURIComponent(appSecret)}`
    + `&js_code=${encodeURIComponent(loginCode)}`
    + '&grant_type=authorization_code'
  const payload = await requestJson(url)
  assertWechatOk(payload, '微信登录校验失败')
  if (!payload.openid) throw new Error('微信登录未返回 openid')
  return {
    openid: payload.openid || '',
    unionid: payload.unionid || '',
    sessionKey: payload.session_key || ''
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

  const payload = await postJson('https://api.weixin.qq.com/cgi-bin/stable_token', {
    grant_type: 'client_credential',
    appid: appId,
    secret: appSecret,
    force_refresh: Boolean(forceRefresh)
  })
  assertWechatOk(payload, '微信 access_token 获取失败')
  if (!payload.access_token) throw new Error('微信 access_token 获取失败')

  accessTokenCache = {
    key: cacheKey,
    token: payload.access_token,
    expiresAt: Date.now() + Math.max(0, Number(payload.expires_in || 7200) * 1000 - ACCESS_TOKEN_CACHE_TTL_BUFFER_MS)
  }
  return accessTokenCache.token
}

const getPhoneNumber = async ({ appId, appSecret, phoneCode }) => {
  if (!phoneCode) throw new Error('缺少手机号授权凭证')
  let payload = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const accessToken = await getAccessToken({
      appId,
      appSecret,
      forceRefresh: attempt > 0
    })
    payload = await postJson(
      `https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${encodeURIComponent(accessToken)}`,
      { code: phoneCode }
    )
    if (attempt === 0 && isInvalidAccessTokenPayload(payload)) {
      clearAccessTokenCache({ appId, appSecret })
      continue
    }
    break
  }
  assertWechatOk(payload, '微信手机号授权失败')
  const phoneInfo = payload.phone_info || {}
  const phoneNumber = phoneInfo.purePhoneNumber || phoneInfo.phoneNumber || ''
  if (!phoneNumber) throw new Error('微信手机号授权未返回号码')
  return {
    phoneNumber,
    countryCode: phoneInfo.countryCode || '',
    watermark: phoneInfo.watermark || {}
  }
}

const decryptPhoneData = ({ appId, sessionKey, encryptedData, iv }) => {
  if (!appId) throw new Error('服务器缺少微信 AppID 配置')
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
    throw new Error('微信手机号授权数据解析失败')
  }

  let phoneInfo
  try {
    phoneInfo = JSON.parse(decoded)
  } catch (error) {
    throw new Error('微信手机号授权数据格式异常')
  }

  if (phoneInfo.watermark && phoneInfo.watermark.appid && phoneInfo.watermark.appid !== appId) {
    throw new Error('微信手机号授权来源校验失败')
  }

  const phoneNumber = phoneInfo.purePhoneNumber || phoneInfo.phoneNumber || ''
  if (!phoneNumber) throw new Error('微信手机号授权未返回号码')
  return {
    phoneNumber,
    countryCode: phoneInfo.countryCode || '',
    watermark: phoneInfo.watermark || {}
  }
}

module.exports = {
  code2Session,
  decryptPhoneData,
  getAccessToken,
  getPhoneNumber,
  getWechatCredentials
}
