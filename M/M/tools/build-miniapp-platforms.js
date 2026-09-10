#!/usr/bin/env node

const fs = require('fs/promises')
const path = require('path')

const projectRoot = path.resolve(__dirname, '..')
const outputRoot = path.join(projectRoot, 'miniapp-platforms')

const sourceEntries = [
  'AGENTS.md',
  'app.js',
  'app.json',
  'app.wxss',
  'project.config.json',
  'sitemap.json',
  'assets',
  'components',
  'custom-tab-bar',
  'data',
  'pages',
  'services',
  'subpkg',
  'utils'
]

const textExtensions = new Set([
  '.js',
  '.json',
  '.md',
  '.ttml',
  '.ttss',
  '.wxml',
  '.wxss'
])

const skippedEntryNames = new Set([
  '.DS_Store',
  '__MACOSX'
])

const remoteOnlyPackEntries = [
  'assets',
  'data',
  'subpkg/assets',
  'subpkg/beta-benefit/assets',
  'subpkg/feedback/assets',
  'subpkg/identity-gallery/assets',
  'subpkg/invite/assets'
]

const commonJsRequire = 'requ' + 'ire'
const feedbackServiceAlias = 'feedbackSvc'
const feedbackAliasRequire = `${commonJsRequire}('./${feedbackServiceAlias}')`

const shouldSkipEntry = sourcePath => {
  const name = path.basename(sourcePath)
  return skippedEntryNames.has(name) || name.startsWith('._')
}

const normalizeTextEnd = content => `${content.replace(/(?:\r?\n)+$/, '')}\n`

const ensureInside = (root, target) => {
  const resolvedRoot = path.resolve(root)
  const resolvedTarget = path.resolve(target)
  const relative = path.relative(resolvedRoot, resolvedTarget)
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Refusing to write outside ${resolvedRoot}: ${resolvedTarget}`)
  }
}

const resetPlatformRoot = async targetRoot => {
  try {
    await fs.rm(targetRoot, { recursive: true, force: true })
  } catch (error) {
    if (!error || (error.code !== 'EBUSY' && error.code !== 'EPERM')) throw error
    console.warn(`Platform package is busy, overwriting in place: ${targetRoot}`)
  }
  await fs.mkdir(targetRoot, { recursive: true })
}

const copySourceTo = async targetRoot => {
  await fs.mkdir(targetRoot, { recursive: true })

  for (const entry of sourceEntries) {
    const source = path.join(projectRoot, entry)
    const target = path.join(targetRoot, entry)
    try {
      await fs.cp(source, target, {
        recursive: true,
        force: true,
        filter: sourcePath => !shouldSkipEntry(sourcePath)
      })
    } catch (error) {
      if (error && error.code === 'ENOENT') continue
      throw error
    }
  }
}

const walkFiles = async root => {
  const entries = await fs.readdir(root, { withFileTypes: true })
  const files = []

  for (const entry of entries) {
    if (shouldSkipEntry(entry.name)) continue
    const fullPath = path.join(root, entry.name)
    if (entry.isDirectory()) {
      files.push(...await walkFiles(fullPath))
    } else if (entry.isFile()) {
      files.push(fullPath)
    }
  }

  return files
}

const renameExtension = async (root, fromExt, toExt) => {
  const files = await walkFiles(root)
  for (const file of files) {
    if (path.extname(file).toLowerCase() !== fromExt) continue
    const renamed = file.slice(0, -fromExt.length) + toExt
    await fs.rename(file, renamed)
  }
}

const toPosixRelative = (root, file) => path
  .relative(root, file)
  .split(path.sep)
  .join('/')

const douyinTabIcons = {
  'pages/quiz/quiz': {
    iconPath: 'custom-tab-bar/assets/tab-quiz.png',
    selectedIconPath: 'custom-tab-bar/assets/tab-quiz-selected.png'
  },
  'pages/atlas/atlas': {
    iconPath: 'custom-tab-bar/assets/tab-atlas.png',
    selectedIconPath: 'custom-tab-bar/assets/tab-atlas-selected.png'
  },
  'pages/mine/mine': {
    iconPath: 'custom-tab-bar/assets/tab-mine.png',
    selectedIconPath: 'custom-tab-bar/assets/tab-mine-selected.png'
  }
}

const transformDouyinAppJson = content => {
  const config = JSON.parse(content)
  delete config.style
  delete config.lazyCodeLoading
  delete config.sitemapLocation
  if (config.tabBar) {
    delete config.tabBar.custom
    config.tabBar.list = (config.tabBar.list || []).map(item => ({
      ...item,
      ...(douyinTabIcons[item.pagePath] || {})
    }))
  }
  return `${JSON.stringify(config, null, 2)}\n`
}

const normalizePackEntryValue = value => String(value || '')
  .replace(/\\/g, '/')
  .replace(/^\/+|\/+$/g, '')

const transformStandaloneProjectConfig = content => {
  const config = JSON.parse(content)
  config.packOptions = config.packOptions || {}
  const ignoredValues = new Set(
    (config.packOptions.ignore || []).map(item => normalizePackEntryValue(item && item.value))
  )
  config.packOptions.ignore = [
    ...(config.packOptions.ignore || []),
    ...remoteOnlyPackEntries
      .filter(value => !ignoredValues.has(value))
      .map(value => ({
        value,
        type: 'folder'
      }))
  ]
  return config
}

const transformWechatProjectConfig = content => `${JSON.stringify(transformStandaloneProjectConfig(content), null, 2)}\n`

const transformDouyinProjectConfig = content => {
  const config = transformStandaloneProjectConfig(content)
  config.description = '大明衣冠局抖音原生小程序'
  config.appid = ''
  config.projectname = 'ming-clothing-douyin-miniapp'
  config.miniprogramRoot = './'
  config.platform = 'douyin'
  delete config.libVersion
  delete config.sitemapLocation

  const ignoredValues = new Set((config.packOptions?.ignore || []).map(item => item.value))
  config.packOptions = config.packOptions || {}
  config.packOptions.ignore = [
    ...(config.packOptions.ignore || []),
    ...['sitemap.json', 'subpkg/feedback/feedback-service.js'].filter(value => !ignoredValues.has(value)).map(value => ({
      value,
      type: 'file'
    }))
  ]
  return `${JSON.stringify(config, null, 2)}\n`
}

const transformStandaloneRuntimeEnv = content => {
  const next = content
    .replace("const LOCAL_SERVER_BASE = 'http://127.0.0.1:3000'", "const LOCAL_SERVER_BASE = 'https://dm.hanguanrj.cn'")
  return next.includes('const LOCAL_SERVER_BASE = ')
    ? next
    : content
}

const replaceVisibleWechatCopy = content => content
  .replace(/微信小程序/g, '抖音小程序')
  .replace(/微信账号/g, '抖音账号')
  .replace(/微信授权/g, '抖音授权')
  .replace(/微信绑定手机号/g, '抖音绑定手机号')
  .replace(/微信手机号/g, '抖音手机号')
  .replace(/微信登录/g, '抖音登录')
  .replace(/当前微信版本/g, '当前抖音版本')
  .replace(/微信头像/g, '抖音头像')
  .replace(/微信昵称/g, '抖音昵称')
  .replace(/微信用户/g, '抖音用户')
  .replace(/微信客服/g, '抖音客服')
  .replace(/手机号或微信/g, '手机号或抖音号')
  .replace(/miniapp-wechat-auth/g, 'miniapp-douyin-auth')

const transformDouyinSettingsScript = content => {
  const nextMethod = `  chooseAvatar(event = {}) {
    const detailAvatar = String(((event.detail || {}).avatarUrl) || '').trim()
    if (detailAvatar) {
      this.updateProfile({ avatar: detailAvatar, avatarUrl: detailAvatar, source: 'settings-avatar-auth' }, '头像已更新')
      return
    }

    const handleSuccess = (result = {}) => {
      const tempFiles = Array.isArray(result.tempFiles) ? result.tempFiles : []
      const avatar = String(
        (tempFiles[0] && (tempFiles[0].tempFilePath || tempFiles[0].path))
        || (Array.isArray(result.tempFilePaths) && result.tempFilePaths[0])
        || ''
      ).trim()
      if (!avatar) {
        tt.showToast({ title: '未获取到抖音头像', icon: 'none' })
        return
      }
      this.updateProfile({ avatar, avatarUrl: avatar, source: 'settings-avatar-auth' }, '头像已更新')
    }

    const handleFail = error => {
      const message = String((error && (error.errMsg || error.message)) || error || '')
      if (/cancel/i.test(message)) return
      tt.showToast({ title: '头像选择失败，请重试', icon: 'none' })
    }

    if (typeof tt.chooseMedia === 'function') {
      tt.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
        success: handleSuccess,
        fail: handleFail
      })
      return
    }

    if (typeof tt.chooseImage === 'function') {
      tt.chooseImage({
        count: 1,
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
        success: handleSuccess,
        fail: handleFail
      })
      return
    }

    tt.showToast({ title: '当前抖音版本暂不支持头像选择', icon: 'none' })
  },`

  return content.replace(
    /  chooseAvatar\(event\) \{[\s\S]*?\n  \},\n\n  handleNicknameInput/,
    `${nextMethod}\n\n  handleNicknameInput`
  )
}

const transformDouyinPosterQrcodeService = content => {
  if (/platform:\s*getMiniappPlatform\(\)|platform:\s*'douyin'/.test(content)) return content
  return content.replace(
    /      envVersion: 'release'/,
    "      envVersion: 'release',\n      platform: 'douyin'"
  )
}

const transformDouyinAppScript = content => {
  let next = content
    .replace(/platform: 'wechat'/g, "platform: 'douyin'")
    .replace(/miniappPlatform: 'wechat'/g, "miniappPlatform: 'douyin'")

  if (!/miniappPlatform:\s*'douyin'/.test(next)) {
    next = next.replace(
      /globalData: \{\r?\n/,
      "globalData: {\n    platform: 'douyin',\n    miniappPlatform: 'douyin',\n"
    )
  }
  return next
}

const transformDouyinContent = (relativePath, content) => {
  let next = content
  const ext = path.extname(relativePath).toLowerCase()

  if (relativePath === 'app.json') return transformDouyinAppJson(next)
  if (relativePath === 'project.config.json') return transformDouyinProjectConfig(next)

  if (ext === '.ttml') {
    next = next.replace(/\bwx:/g, 'tt:')
  }

  if (ext === '.ttss') {
    next = next.replace(/\.wxss\b/g, '.ttss')
  }

  if (ext === '.js') {
    next = next.replace(/\bwx\b/g, 'tt')
    next = next.replace(/const AUTH_SOURCE = 'wechat'/, "const AUTH_SOURCE = 'douyin'")
  }

  if (relativePath === 'app.js') next = transformDouyinAppScript(next)
  if (relativePath === 'utils/runtime-env.js') next = transformStandaloneRuntimeEnv(next)
  if (relativePath === 'subpkg/services/poster-qrcode.js') next = transformDouyinPosterQrcodeService(next)
  if (relativePath === 'subpkg/feedback/feedback.js') {
    next = next.replace(/require\('\.\/feedback-service'\)/g, feedbackAliasRequire)
  }
  if (relativePath === 'subpkg/settings/settings.js') next = transformDouyinSettingsScript(next)
  if (relativePath === 'subpkg/settings/settings.ttml') {
    next = next
      .replace(/\s+open-type="chooseAvatar"/, '')
      .replace(/bindchooseavatar="chooseAvatar"/, 'bindtap="chooseAvatar"')
      .replace(/type="nickname"/, 'type="text"')
  }

  return normalizeTextEnd(replaceVisibleWechatCopy(next))
}

const transformWechatContent = (relativePath, content) => {
  if (relativePath === 'project.config.json') return transformWechatProjectConfig(content)
  if (relativePath === 'utils/runtime-env.js') return normalizeTextEnd(transformStandaloneRuntimeEnv(content))
  return normalizeTextEnd(content)
}

const transformWechatTree = async root => {
  const files = await walkFiles(root)
  for (const file of files) {
    const ext = path.extname(file).toLowerCase()
    if (!textExtensions.has(ext)) continue
    const relativePath = toPosixRelative(root, file)
    const original = await fs.readFile(file, 'utf8')
    const transformed = transformWechatContent(relativePath, original)
    if (transformed !== original) {
      await fs.writeFile(file, transformed, 'utf8')
    }
  }
}

const normalizeTextTree = async root => {
  const files = await walkFiles(root)
  for (const file of files) {
    const ext = path.extname(file).toLowerCase()
    if (!textExtensions.has(ext)) continue
    const original = await fs.readFile(file, 'utf8')
    const normalized = normalizeTextEnd(original)
    if (normalized !== original) {
      await fs.writeFile(file, normalized, 'utf8')
    }
  }
}

const writeDouyinFeedbackServiceAlias = async root => {
  const feedbackDir = path.join(root, 'subpkg', 'feedback')
  const sourcePath = path.join(feedbackDir, 'feedback-service.js')
  const aliasPath = path.join(feedbackDir, `${feedbackServiceAlias}.js`)

  try {
    const serviceContent = await fs.readFile(sourcePath, 'utf8')
    await fs.writeFile(aliasPath, normalizeTextEnd(serviceContent), 'utf8')
    await fs.writeFile(
      sourcePath,
      normalizeTextEnd(`/* 此文件已迁移至 ${feedbackServiceAlias}.js，保留仅为兼容旧引用 */\nmodule.exports = ${feedbackAliasRequire}`),
      'utf8'
    )
  } catch (error) {
    if (error && error.code === 'ENOENT') return
    throw error
  }
}

const transformDouyinTree = async root => {
  await renameExtension(root, '.wxml', '.ttml')
  await renameExtension(root, '.wxss', '.ttss')

  const files = await walkFiles(root)
  for (const file of files) {
    const ext = path.extname(file).toLowerCase()
    if (!textExtensions.has(ext)) continue
    const relativePath = toPosixRelative(root, file)
    const original = await fs.readFile(file, 'utf8')
    const transformed = transformDouyinContent(relativePath, original)
    if (transformed !== original) {
      await fs.writeFile(file, transformed, 'utf8')
    }
  }

  await writeDouyinFeedbackServiceAlias(root)
}

const writeReadme = async () => {
  const readme = `# 小程序平台版本

- \`wechat/\`: 当前微信原生小程序源码快照，可用微信开发者工具打开。
- \`douyin/\`: 由微信源码转换出的抖音原生小程序包，可用抖音开发者工具打开；首次导入后请在 \`project.config.json\` 填入抖音小程序 AppID。

重新生成：

\`\`\`bash
node tools/build-miniapp-platforms.js
\`\`\`

说明：

- 根目录仍保留现有微信工程，方便继续用原来的本地调试流程。
- 平台包用于开发者工具导入、预览和上传，默认连接线上接口与 CDN 静态资源，不需要同时启动本地后台。
- 平台包会通过 \`packOptions.ignore\` 排除 \`assets/data/subpkg/*/assets\` 等大资源目录，避免微信代码质量扫描报主包体积和图片/音频资源超限。
- 抖音包会转换 \`.wxml/.wxss\` 为 \`.ttml/.ttss\`，并把模板 \`wx:\` 指令与 JS \`wx.*\` API 改为抖音端写法。
- 抖音登录需要服务器配置 \`DOUYIN_APP_ID\` 和 \`DOUYIN_APP_SECRET\`；微信登录继续使用原有 \`WECHAT_APP_ID\` 和 \`WECHAT_APP_SECRET\`。
- 抖音邀请/海报二维码也使用 \`DOUYIN_APP_ID\` 和 \`DOUYIN_APP_SECRET\` 生成；未配置时会返回前端传入的 fallback 图。
`
  await fs.writeFile(path.join(outputRoot, 'README.md'), readme, 'utf8')
}

const buildPlatform = async (name, transform) => {
  const targetRoot = path.join(outputRoot, name)
  ensureInside(outputRoot, targetRoot)
  await resetPlatformRoot(targetRoot)
  await copySourceTo(targetRoot)
  if (transform) await transform(targetRoot)
  await normalizeTextTree(targetRoot)
}

const main = async () => {
  await fs.mkdir(outputRoot, { recursive: true })
  await buildPlatform('wechat', transformWechatTree)
  await buildPlatform('douyin', transformDouyinTree)
  await writeReadme()
  console.log(`Generated miniapp platform packages at ${outputRoot}`)
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
