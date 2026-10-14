const DEFAULT_BASE_URL = 'https://dm.hanguanrj.cn'

const baseUrl = String(process.env.ONLINE_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '')

const checks = [
  ['后台健康检查', '/api/health', 'GET'],
  ['后台管理页', '/admin/', 'GET'],
  ['测试页配置', '/api/miniapp/quiz-config', 'GET'],
  ['登录页配置', '/api/miniapp/login-config', 'GET'],
  ['图鉴配置', '/api/miniapp/atlas-config', 'GET'],
  ['个人中心配置', '/api/miniapp/mine-config', 'GET'],
  ['图鉴详情配置', '/api/miniapp/detail-config?id=mamian', 'GET'],
  ['身份结果配置', '/api/miniapp/result-config?type=jiangnan_shizu_xiaojie', 'GET'],
  ['协议配置', '/api/miniapp/legal-config?type=agreement', 'GET'],
  ['字体文件', '/uploads/static/fonts/ming-wenkai-subset.woff', 'HEAD'],
  ['登录页背景', '/uploads/static/assets/images/login/login-page-bg.jpg', 'HEAD'],
  ['登录页按钮', '/uploads/static/assets/images/login/login-phone-button.png', 'HEAD'],
  ['抖音登录页按钮', '/uploads/static/assets/images/login/login-douyin-button.png', 'HEAD'],
  ['AI试穿状态', '/api/miniapp/tryon/config?costumeId=mamian', 'GET'],
  ['周边弹窗背景', '/uploads/static/assets/images/reward/reward-popup-bg.png', 'HEAD']
]

const request = async (path, method) => {
  const url = `${baseUrl}${path}`
  let response = await fetch(url, { method, redirect: 'follow' })
  if (method === 'HEAD' && response.status === 405) {
    response = await fetch(url, { method: 'GET', redirect: 'follow' })
  }
  return {
    url,
    status: response.status,
    ok: response.status >= 200 && response.status < 300,
    contentType: response.headers.get('content-type') || '',
    contentLength: response.headers.get('content-length') || ''
  }
}

const pad = value => String(value).padEnd(8, ' ')

const main = async () => {
  console.log(`线上地址：${baseUrl}`)
  let failedCount = 0

  for (const [label, path, method] of checks) {
    try {
      const result = await request(path, method)
      if (!result.ok) failedCount += 1
      const mark = result.ok ? '通过' : '失败'
      const size = result.contentLength ? ` ${result.contentLength}B` : ''
      console.log(`${pad(mark)} ${result.status} ${label} ${result.url}${size}`)
    } catch (error) {
      failedCount += 1
      console.log(`${pad('失败')} ERR ${label} ${baseUrl}${path} ${error.message}`)
    }
  }

  if (failedCount) {
    console.error(`线上自检未通过：${failedCount} 项异常。体验版可能出现空白、图片丢失或字体不一致。`)
    process.exitCode = 1
    return
  }

  console.log('线上自检通过：体验版依赖的主要接口和资源均可访问。')
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
