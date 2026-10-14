const crypto = require('crypto')
const https = require('https')

const HOST = 'aiart.tencentcloudapi.com'
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex')
const hmac = (value, key) => crypto.createHmac('sha256', key).update(value).digest()

// TC3 signing follows the same scheme as the project's CDN administration script.
const sign = ({ payload, timestamp, secretId, secretKey }) => {
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10)
  const headers = `content-type:application/json; charset=utf-8\nhost:${HOST}\n`
  const scope = `${date}/aiart/tc3_request`
  const canonical = ['POST', '/', '', headers, 'content-type;host', sha256(payload)].join('\n')
  const signingKey = hmac('tc3_request', hmac('aiart', hmac(date, `TC3${secretKey}`)))
  const signature = crypto.createHmac('sha256', signingKey)
    .update(['TC3-HMAC-SHA256', timestamp, scope, sha256(canonical)].join('\n')).digest('hex')
  return `TC3-HMAC-SHA256 Credential=${secretId}/${scope}, SignedHeaders=content-type;host, Signature=${signature}`
}

const createTryOnProvider = (env = process.env) => {
  const secretId = env.TRYON_SECRET_ID || env.TENCENTCLOUD_SECRET_ID || env.COS_SECRET_ID
  const secretKey = env.TRYON_SECRET_KEY || env.TENCENTCLOUD_SECRET_KEY || env.COS_SECRET_KEY
  return {
    enabled: /^(true|1)$/i.test(env.TRYON_ENABLED || '') && Boolean(secretId && secretKey),
    generate({ modelUrl, clothesUrl, clothesType }) {
      const payload = JSON.stringify({
        ModelUrl: modelUrl, ClothesUrl: clothesUrl, ClothesType: clothesType,
        RspImgType: 'base64', LogoAdd: 1
      })
      const timestamp = Math.floor(Date.now() / 1000)
      return new Promise((resolve, reject) => {
        const request = https.request({
          hostname: HOST, path: '/', method: 'POST',
          headers: {
            Authorization: sign({ payload, timestamp, secretId, secretKey }),
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': Buffer.byteLength(payload),
            'X-TC-Action': 'ChangeClothes', 'X-TC-Version': '2022-12-29',
            'X-TC-Timestamp': String(timestamp), 'X-TC-Region': env.TRYON_REGION || 'ap-guangzhou'
          }
        }, response => {
          const chunks = []
          let size = 0
          response.on('data', chunk => {
            size += chunk.length
            if (size > 20 * 1024 * 1024) {
              response.destroy()
              reject(new Error('试穿结果过大，请稍后重试'))
            } else chunks.push(chunk)
          })
          response.on('error', reject)
          response.on('end', () => {
            try {
              const data = JSON.parse(Buffer.concat(chunks).toString('utf8')).Response || {}
              if (data.Error) {
                const code = String(data.Error.Code || '')
                const error = new Error(/ImageIllegal|GenerateImageFailed/.test(code)
                  ? '照片未通过处理，请更换清晰、合适的单人照片'
                  : /AuthFailure|ResourceUnavailable|ResourcesSoldOut/.test(code)
                    ? '试穿服务暂不可用，请稍后再试'
                    : '试穿生成失败，请稍后重试')
                error.providerCode = code
                throw error
              }
              if (!data.ResultImage || !/^[A-Za-z0-9+/=\r\n]+$/.test(data.ResultImage)) {
                throw new Error('试穿服务未返回有效图片')
              }
              resolve(Buffer.from(data.ResultImage, 'base64'))
            } catch (error) { reject(error) }
          })
        })
        request.setTimeout(180000, () => request.destroy(new Error('试穿生成超时，请稍后重试')))
        request.on('error', reject)
        request.end(payload)
      })
    }
  }
}

module.exports = { createTryOnProvider, sign }
