const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const https = require('node:https')
const path = require('node:path')
const test = require('node:test')

const projectRoot = path.resolve(__dirname, '..')
const wechatAuthPath = path.join(projectRoot, 'server', 'wechat-auth.js')

const requireFreshWechatAuth = () => {
  delete require.cache[require.resolve(wechatAuthPath)]
  return require(wechatAuthPath)
}

const mockHttpsRequest = handler => {
  const originalRequest = https.request
  https.request = (url, options, callback) => {
    const request = new EventEmitter()
    const chunks = []
    request.write = chunk => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)))
    request.end = () => {
      const bodyText = Buffer.concat(chunks).toString('utf8')
      const body = bodyText ? JSON.parse(bodyText) : {}
      const result = handler(String(url), options || {}, body) || {}
      const response = new EventEmitter()
      response.statusCode = result.statusCode || 200
      response.headers = result.headers || { 'content-type': 'application/json' }
      callback(response)
      process.nextTick(() => {
        response.emit('data', Buffer.from(JSON.stringify(result.body || {})))
        response.emit('end')
      })
    }
    request.on = request.on.bind(request)
    return request
  }
  return () => {
    https.request = originalRequest
  }
}

test('WeChat credentials prefer platform qrcode config over legacy config', () => {
  const { getWechatCredentials } = requireFreshWechatAuth()
  const credentials = getWechatCredentials({
    qrcode: {
      appId: 'legacy-wx-app',
      appSecret: 'legacy-wx-secret',
      wechat: {
        appId: 'wx-app',
        appSecret: 'wx-secret'
      }
    }
  })

  assert.deepEqual(credentials, {
    appId: 'wx-app',
    appSecret: 'wx-secret'
  })
})

test('WeChat phone auth uses stable access token and cache', async () => {
  const requests = []
  const restore = mockHttpsRequest((url, options, body) => {
    requests.push({ url, body })
    if (url.includes('/cgi-bin/stable_token')) {
      return { body: { access_token: 'stable-token-1', expires_in: 7200 } }
    }
    if (url.includes('/wxa/business/getuserphonenumber')) {
      assert.match(url, /access_token=stable-token-1/)
      return {
        body: {
          phone_info: {
            phoneNumber: '13800000000',
            purePhoneNumber: '13800000000',
            countryCode: '86'
          }
        }
      }
    }
    return { body: {} }
  })

  try {
    const { getPhoneNumber } = requireFreshWechatAuth()
    const first = await getPhoneNumber({
      appId: 'wx-app',
      appSecret: 'wx-secret',
      phoneCode: 'phone-code-1'
    })
    const second = await getPhoneNumber({
      appId: 'wx-app',
      appSecret: 'wx-secret',
      phoneCode: 'phone-code-2'
    })

    assert.equal(first.phoneNumber, '13800000000')
    assert.equal(second.phoneNumber, '13800000000')
    const tokenRequests = requests.filter(item => item.url.includes('/cgi-bin/stable_token'))
    assert.equal(tokenRequests.length, 1)
    assert.equal(tokenRequests[0].body.force_refresh, false)
  } finally {
    restore()
  }
})

test('WeChat phone auth refreshes stable token after invalid credential', async () => {
  const tokenBodies = []
  const phoneTokens = []
  const restore = mockHttpsRequest((url, options, body) => {
    if (url.includes('/cgi-bin/stable_token')) {
      tokenBodies.push(body)
      return {
        body: {
          access_token: tokenBodies.length === 1 ? 'stale-token' : 'fresh-token',
          expires_in: 7200
        }
      }
    }
    if (url.includes('/wxa/business/getuserphonenumber')) {
      const token = decodeURIComponent((url.match(/access_token=([^&]+)/) || [])[1] || '')
      phoneTokens.push(token)
      if (token === 'stale-token') {
        return {
          body: {
            errcode: 40001,
            errmsg: 'invalid credential, access_token is invalid or not latest'
          }
        }
      }
      return {
        body: {
          phone_info: {
            phoneNumber: '13900001111',
            purePhoneNumber: '13900001111',
            countryCode: '86'
          }
        }
      }
    }
    return { body: {} }
  })

  try {
    const { getPhoneNumber } = requireFreshWechatAuth()
    const phoneInfo = await getPhoneNumber({
      appId: 'wx-app',
      appSecret: 'wx-secret',
      phoneCode: 'phone-code'
    })

    assert.equal(phoneInfo.phoneNumber, '13900001111')
    assert.deepEqual(phoneTokens, ['stale-token', 'fresh-token'])
    assert.deepEqual(tokenBodies.map(item => item.force_refresh), [false, true])
  } finally {
    restore()
  }
})
