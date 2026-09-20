const crypto = require('crypto')
const https = require('https')
const { loadServerEnv } = require('../server/env')

const args = process.argv.slice(2)
const DRY_RUN = args.includes('--dry-run')
const WAIT = args.includes('--wait')
const PREWARM = args.includes('--prewarm')
const FLUSH_TYPE = args.includes('--delete') ? 'delete' : 'flush'
const VERSION = '2018-06-06'
const SERVICE = 'cdn'
const HOST = 'cdn.tencentcloudapi.com'
const CDN_API_ENDPOINT = `https://${HOST}`

const normalizeDirectory = value => {
  const trimmed = String(value || '').trim()
  if (!trimmed) return ''
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`
}

const readPaths = () => {
  const explicit = args.reduce((paths, arg, index) => {
    if (arg === '--path' && args[index + 1]) paths.push(args[index + 1])
    return paths
  }, [])
  if (explicit.length) return explicit.map(normalizeDirectory).filter(Boolean)

  const fromEnv = String(process.env.CDN_PURGE_PATHS || '')
    .split(/[,\s]+/)
    .map(normalizeDirectory)
    .filter(Boolean)
  if (fromEnv.length) return fromEnv

  const publicBaseUrl = normalizeDirectory(process.env.CDN_PUBLIC_BASE_URL)
  return publicBaseUrl ? [`${publicBaseUrl}uploads/`] : []
}

const readPrewarmUrls = () => {
  const explicit = args.reduce((urls, arg, index) => {
    if (arg === '--url' && args[index + 1]) urls.push(args[index + 1])
    return urls
  }, [])
  if (explicit.length) return Array.from(new Set(explicit.map(value => String(value || '').trim()).filter(Boolean)))

  return Array.from(new Set(
    String(process.env.CDN_PREWARM_URLS || '')
      .split(/[\s,]+/)
      .map(value => value.trim())
      .filter(Boolean)
  ))
}

const sha256 = value => crypto.createHash('sha256').update(value).digest('hex')
const hmac = (value, key) => crypto.createHmac('sha256', key).update(value).digest()

const signRequest = ({ action, payload, timestamp }) => {
  const secretId = process.env.TENCENTCLOUD_SECRET_ID || process.env.COS_SECRET_ID
  const secretKey = process.env.TENCENTCLOUD_SECRET_KEY || process.env.COS_SECRET_KEY
  if (!secretId || !secretKey) {
    throw new Error('请先在服务器 .env 配置 TENCENTCLOUD_SECRET_ID/TENCENTCLOUD_SECRET_KEY 或复用 COS_SECRET_ID/COS_SECRET_KEY')
  }

  const date = new Date(timestamp * 1000).toISOString().slice(0, 10)
  const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${HOST}\n`
  const signedHeaders = 'content-type;host'
  const canonicalRequest = [
    'POST',
    '/',
    '',
    canonicalHeaders,
    signedHeaders,
    sha256(payload)
  ].join('\n')
  const credentialScope = `${date}/${SERVICE}/tc3_request`
  const stringToSign = [
    'TC3-HMAC-SHA256',
    timestamp,
    credentialScope,
    sha256(canonicalRequest)
  ].join('\n')
  const secretDate = hmac(date, `TC3${secretKey}`)
  const secretService = hmac(SERVICE, secretDate)
  const secretSigning = hmac('tc3_request', secretService)
  const signature = crypto
    .createHmac('sha256', secretSigning)
    .update(stringToSign)
    .digest('hex')

  return `TC3-HMAC-SHA256 Credential=${secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
}

const callTencentCloud = ({ action, body }) => new Promise((resolve, reject) => {
  const payload = JSON.stringify(body)
  const timestamp = Math.floor(Date.now() / 1000)
  const headers = {
    Authorization: signRequest({ action, payload, timestamp }),
    'Content-Type': 'application/json; charset=utf-8',
    Host: HOST,
    'X-TC-Action': action,
    'X-TC-Version': VERSION,
    'X-TC-Timestamp': String(timestamp)
  }

  const request = https.request(CDN_API_ENDPOINT, {
    method: 'POST',
    headers
  }, response => {
    let raw = ''
    response.setEncoding('utf8')
    response.on('data', chunk => { raw += chunk })
    response.on('end', () => {
      try {
        const parsed = raw ? JSON.parse(raw) : {}
        if (parsed.Response && parsed.Response.Error) {
          const error = parsed.Response.Error
          reject(new Error(`${error.Code}: ${error.Message}`))
          return
        }
        resolve(parsed.Response || parsed)
      } catch (error) {
        reject(new Error(`腾讯云 CDN 接口返回异常：${raw.slice(0, 300)}`))
      }
    })
  })

  request.on('error', reject)
  request.write(payload)
  request.end()
})

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

const describeTask = async taskId => callTencentCloud({
  action: 'DescribePurgeTasks',
  body: {
    TaskId: taskId,
    PurgeType: 'path'
  }
})

const waitTaskDone = async taskId => {
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    const response = await describeTask(taskId)
    const status = response.PurgeLogs && response.PurgeLogs[0] && response.PurgeLogs[0].Status
    console.log(`刷新状态：${status || 'process'}（第 ${attempt} 次检查）`)
    if (status === 'done') return true
    if (status === 'fail') throw new Error('CDN 刷新任务失败')
    await delay(5000)
  }
  return false
}

const main = async () => {
  const adminRoot = require('path').resolve(__dirname, '..')
  loadServerEnv({ cwd: adminRoot })

  if (PREWARM) {
    const urls = readPrewarmUrls()
    if (!urls.length) throw new Error('缺少 CDN 预热 URL，请使用 --url 或配置 CDN_PREWARM_URLS')
    if (urls.length > 500) throw new Error('单次 CDN 预热不能超过 500 个 URL')

    console.log(`CDN 预热 URL 数量：${urls.length}`)
    if (DRY_RUN) {
      console.log('预演完成：未提交腾讯云 CDN 预热任务')
      return
    }

    const response = await callTencentCloud({
      action: 'PushUrlsCache',
      body: {
        Urls: urls,
        Area: 'mainland'
      }
    })
    console.log(`CDN 预热任务已提交：${response.TaskId || response.RequestId || 'unknown'}`)
    return
  }

  const paths = readPaths()
  if (!paths.length) throw new Error('缺少 CDN 刷新目录，请配置 CDN_PUBLIC_BASE_URL 或 CDN_PURGE_PATHS')

  console.log(`刷新类型：${FLUSH_TYPE}`)
  console.log(`刷新目录：${paths.join(', ')}`)
  if (DRY_RUN) {
    console.log('预演完成：未提交腾讯云 CDN 刷新任务')
    return
  }

  const response = await callTencentCloud({
    action: 'PurgePathCache',
    body: {
      Paths: paths,
      FlushType: FLUSH_TYPE
    }
  })
  console.log(`CDN 刷新任务已提交：${response.TaskId || response.RequestId || 'unknown'}`)
  if (WAIT && response.TaskId) {
    const completed = await waitTaskDone(response.TaskId)
    if (!completed) console.log('CDN 刷新已提交，但仍在处理中，可稍后再次验证缓存大小')
  }
}

main().catch(error => {
  console.error(error.message || error)
  process.exit(1)
})
