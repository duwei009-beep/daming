const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const { EventEmitter } = require('node:events')
const fs = require('node:fs')
const https = require('node:https')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')

const projectRoot = path.resolve(__dirname, '..')
const douyinAuthPath = path.join(projectRoot, 'server', 'douyin-auth.js')
const douyinQrcodePath = path.join(projectRoot, 'server', 'douyin-qrcode.js')

const requireFreshDouyinAuth = () => {
  delete require.cache[require.resolve(douyinAuthPath)]
  return require(douyinAuthPath)
}

const requireFreshDouyinQrcode = () => {
  delete require.cache[require.resolve(douyinQrcodePath)]
  delete require.cache[require.resolve(douyinAuthPath)]
  return require(douyinQrcodePath)
}

const mockHttpsGet = handler => {
  const originalGet = https.get
  https.get = (url, callback) => {
    const request = new EventEmitter()
    const result = handler(String(url)) || {}
    const response = new EventEmitter()
    response.statusCode = result.statusCode || 200
    response.headers = result.headers || { 'content-type': 'application/json' }
    callback(response)
    process.nextTick(() => {
      response.emit('data', Buffer.from(JSON.stringify(result.body || {})))
      response.emit('end')
    })
    request.on = request.on.bind(request)
    return request
  }
  return () => {
    https.get = originalGet
  }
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
        const responseBody = result.bodyBuffer || Buffer.from(JSON.stringify(result.body || {}))
        response.emit('data', responseBody)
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

const encryptPhonePayload = ({ appId, sessionKey, iv, phoneNumber }) => {
  const cipher = crypto.createCipheriv(
    'aes-128-cbc',
    Buffer.from(sessionKey, 'base64'),
    Buffer.from(iv, 'base64')
  )
  return Buffer.concat([
    cipher.update(Buffer.from(JSON.stringify({
      phoneNumber,
      purePhoneNumber: phoneNumber,
      countryCode: '86',
      watermark: { appid: appId }
    }))),
    cipher.final()
  ]).toString('base64')
}

test('Douyin credentials prefer platform qrcode config over legacy config', () => {
  const { getDouyinCredentials } = requireFreshDouyinAuth()
  const credentials = getDouyinCredentials({
    qrcode: {
      appId: 'wx-app',
      appSecret: 'wx-secret',
      douyin: {
        appId: 'tt-app',
        appSecret: 'tt-secret'
      }
    }
  })

  assert.deepEqual(credentials, {
    appId: 'tt-app',
    appSecret: 'tt-secret',
    privateKey: ''
  })
})

test('Douyin code2Session maps v2 response payload', async () => {
  const restore = mockHttpsGet(url => {
    const parsed = new URL(url)
    assert.equal(parsed.hostname, 'developer.toutiao.com')
    assert.equal(parsed.pathname, '/api/apps/v2/jscode2session')
    assert.equal(parsed.searchParams.get('appid'), 'tt-app')
    assert.equal(parsed.searchParams.get('secret'), 'tt-secret')
    assert.equal(parsed.searchParams.get('code'), 'login-code')
    assert.equal(parsed.searchParams.get('anonymous_code'), 'anonymous-code')
    return {
      body: {
        err_no: 0,
        err_tips: 'success',
        data: {
          openid: 'douyin-openid',
          anonymous_openid: 'douyin-anonymous-openid',
          unionid: 'douyin-unionid',
          session_key: 'douyin-session-key'
        }
      }
    }
  })

  try {
    const { code2Session } = requireFreshDouyinAuth()
    const session = await code2Session({
      appId: 'tt-app',
      appSecret: 'tt-secret',
      loginCode: 'login-code',
      anonymousCode: 'anonymous-code'
    })

    assert.deepEqual(session, {
      openid: 'douyin-openid',
      anonymousOpenid: 'douyin-anonymous-openid',
      unionid: 'douyin-unionid',
      sessionKey: 'douyin-session-key'
    })
  } finally {
    restore()
  }
})

test('Douyin phone auth decrypts encrypted phone payload', () => {
  const { decryptPhoneData } = requireFreshDouyinAuth()
  const appId = 'tt-app'
  const sessionKey = Buffer.from('1234567890123456').toString('base64')
  const iv = Buffer.from('abcdefghijklmnop').toString('base64')
  const encryptedData = encryptPhonePayload({
    appId,
    sessionKey,
    iv,
    phoneNumber: '13800000000'
  })

  const phoneInfo = decryptPhoneData({
    appId,
    sessionKey,
    encryptedData,
    iv
  })

  assert.equal(phoneInfo.phoneNumber, '13800000000')
  assert.equal(phoneInfo.countryCode, '86')
})

test('Douyin access token uses v2 token API and cache', async () => {
  const requests = []
  const restore = mockHttpsRequest((url, options, body) => {
    requests.push({ url, body })
    assert.equal(url, 'https://developer.toutiao.com/api/apps/v2/token')
    return {
      body: {
        err_no: 0,
        data: {
          access_token: 'douyin-token-1',
          expires_in: 7200
        }
      }
    }
  })

  try {
    const { getAccessToken } = requireFreshDouyinAuth()
    const first = await getAccessToken({ appId: 'tt-app', appSecret: 'tt-secret' })
    const second = await getAccessToken({ appId: 'tt-app', appSecret: 'tt-secret' })

    assert.equal(first, 'douyin-token-1')
    assert.equal(second, 'douyin-token-1')
    assert.equal(requests.length, 1)
    assert.deepEqual(requests[0].body, {
      appid: 'tt-app',
      secret: 'tt-secret',
      grant_type: 'client_credential'
    })
  } finally {
    restore()
  }
})

test('Douyin phone code uses client token API and decrypts RSA response', async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' }
  })
  const encryptedPhone = crypto.publicEncrypt({
    key: publicKey,
    padding: crypto.constants.RSA_PKCS1_PADDING
  }, Buffer.from(JSON.stringify({
    phoneNumber: '13900001111',
    purePhoneNumber: '13900001111',
    countryCode: '86',
    watermark: { appid: 'tt-app' }
  }))).toString('base64')
  const requests = []
  const restore = mockHttpsRequest((url, options, body) => {
    requests.push({ url, options, body })
    if (url === 'https://open.douyin.com/oauth/client_token/') {
      assert.deepEqual(body, {
        client_key: 'tt-app',
        client_secret: 'tt-secret',
        grant_type: 'client_credential'
      })
      return {
        body: {
          data: {
            access_token: 'douyin-client-token',
            error_code: 0,
            expires_in: 7200
          },
          message: 'success'
        }
      }
    }

    assert.equal(url, 'https://open.douyin.com/api/apps/v1/get_phonenumber_info/')
    assert.equal(options.headers['access-token'], 'douyin-client-token')
    assert.deepEqual(body, { code: 'phone-dynamic-code' })
    return {
      body: {
        err_no: 0,
        err_msg: '',
        data: encryptedPhone
      }
    }
  })

  try {
    const { getPhoneNumber } = requireFreshDouyinAuth()
    const phoneInfo = await getPhoneNumber({
      appId: 'tt-app',
      appSecret: 'tt-secret',
      privateKey,
      phoneCode: 'phone-dynamic-code'
    })

    assert.equal(phoneInfo.phoneNumber, '13900001111')
    assert.equal(phoneInfo.countryCode, '86')
    assert.equal(requests.length, 2)
  } finally {
    restore()
  }
})

test('Douyin poster qrcode saves binary API response through upload helper', async () => {
  const requests = []
  const imageBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47,
    0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x00
  ])
  const restore = mockHttpsRequest((url, options, body) => {
    requests.push({ url, body })
    if (url === 'https://developer.toutiao.com/api/apps/v2/token') {
      return {
        body: {
          err_no: 0,
          data: {
            access_token: 'douyin-token-2',
            expires_in: 7200
          }
        }
      }
    }

    assert.match(url, /^https:\/\/developer\.toutiao\.com\/api\/apps\/qrcode\?access_token=douyin-token-2$/)
    assert.equal(body.appname, 'douyin')
    assert.equal(body.path, encodeURIComponent('pages/quiz/quiz?i=invite-1'))
    assert.equal(body.width, 430)
    return {
      headers: { 'content-type': 'image/png' },
      bodyBuffer: imageBytes
    }
  })

  const uploadRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'douyin-qrcode-'))
  const uploads = []

  try {
    const { createDouyinPosterQrcode } = requireFreshDouyinQrcode()
    const qrcode = await createDouyinPosterQrcode({
      config: {
        douyin: {
          appId: 'tt-app',
          appSecret: 'tt-secret'
        }
      },
      requestPayload: {
        page: 'pages/quiz/quiz',
        scene: 'i=invite-1',
        width: 430
      },
      uploadRoot,
      publicBaseUrl: 'https://example.test',
      saveUploadFile: async upload => {
        uploads.push(upload)
        return { url: 'https://cdn.example.test/uploads/qrcode/douyin/mock.png' }
      }
    })

    assert.equal(qrcode, 'https://cdn.example.test/uploads/qrcode/douyin/mock.png')
    assert.equal(uploads.length, 1)
    assert.equal(uploads[0].folder, 'qrcode/douyin')
    assert.deepEqual(uploads[0].bytes, imageBytes)
    assert.equal(requests.length, 2)
  } finally {
    restore()
    fs.rmSync(uploadRoot, { recursive: true, force: true })
  }
})
