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

const douyinNavigationTitles = {
  'pages/index/index.json': '大明衣冠局',
  'pages/quiz/quiz.json': '入明身份判定',
  'pages/atlas/atlas.json': '大明服饰图鉴',
  'pages/mine/mine.json': '个人中心',
  'subpkg/beta-benefit/beta-benefit.json': '内测福利',
  'subpkg/detail/detail.json': '图鉴详情',
  'subpkg/favorites/favorites.json': '我的收藏',
  'subpkg/feedback/feedback.json': '意见反馈',
  'subpkg/history/history.json': '浏览历史',
  'subpkg/identity-gallery/identity-gallery.json': '我的大明身份',
  'subpkg/invite/invite.json': '邀请好友',
  'subpkg/legal/about.json': '关于我们',
  'subpkg/legal/agreement.json': '用户协议',
  'subpkg/legal/privacy.json': '隐私政策',
  'subpkg/login/login.json': '登录',
  'subpkg/result/result.json': '身份结果',
  'subpkg/reveal/reveal.json': '身份揭晓',
  'subpkg/reveal-complete/reveal-complete.json': '身份揭晓',
  'subpkg/reward-claim/reward-claim.json': '领取奖励',
  'subpkg/settings/settings.json': '设置',
  'subpkg/test-records/test-records.json': '测试记录'
}

const douyinStandardNavigationCss = `
/* Douyin standard navigation already reserves the top chrome. */
.mine-nav,
.favorites-nav,
.history-nav,
.record-nav,
.gallery-nav,
.detail-nav,
.feedback-nav,
.settings-nav,
.invite-nav,
.agreement-nav,
.benefit-nav,
.claim-nav,
.reveal-navigation,
.result-back,
.login-back {
  display: none !important;
}
`

const transformDouyinAppJson = content => {
  const config = JSON.parse(content)
  delete config.style
  delete config.lazyCodeLoading
  delete config.sitemapLocation
  config.subPackages = (config.subPackages || []).map(pkg => ({
    ...pkg,
    pages: pkg.root === 'subpkg'
      ? (pkg.pages || []).filter(page => ![
        'beta-benefit/beta-benefit',
        'reward-claim/reward-claim'
      ].includes(page))
      : pkg.pages
  }))
  if (config.usingComponents) {
    delete config.usingComponents['reward-claim-popup']
  }
  if (config.tabBar) {
    delete config.tabBar.custom
    config.tabBar.list = (config.tabBar.list || []).map(item => ({
      ...item,
      ...(douyinTabIcons[item.pagePath] || {})
    }))
  }
  return `${JSON.stringify(config, null, 2)}\n`
}

const transformDouyinPageJson = (relativePath, content) => {
  const config = JSON.parse(content)
  if (config.navigationStyle === 'custom') {
    config.navigationStyle = 'default'
  }
  if (douyinNavigationTitles[relativePath] && !config.navigationBarTitleText) {
    config.navigationBarTitleText = douyinNavigationTitles[relativePath]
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

const transformDouyinLayoutScript = content => {
  let next = content
  if (!next.includes('const DEFAULT_NATIVE_TAB_BAR_HEIGHT = 56')) {
    next = next.replace(
      'const DEFAULT_PAGE_MAX_WIDTH = 480\n',
      'const DEFAULT_PAGE_MAX_WIDTH = 480\nconst DEFAULT_NATIVE_TAB_BAR_HEIGHT = 56\n'
    )
  }
  if (!next.includes('const USE_DOUYIN_STANDARD_NAVIGATION = true')) {
    next = next.replace(
      'const DEFAULT_NATIVE_TAB_BAR_HEIGHT = 56\n',
      'const DEFAULT_NATIVE_TAB_BAR_HEIGHT = 56\nconst USE_DOUYIN_STANDARD_NAVIGATION = true\n'
    )
  }

  next = next.replace(
    /function readWindowInfo\(\) \{[\s\S]*?\n\}\r?\n\r?\nfunction readMenuButtonRect/,
    `function readWindowInfo() {
  let systemInfo = {}
  try {
    if (typeof tt.getSystemInfoSync === 'function') {
      systemInfo = tt.getSystemInfoSync() || {}
    }
  } catch (error) {
    systemInfo = {}
  }

  try {
    if (typeof tt.getWindowInfo === 'function') {
      return {
        ...systemInfo,
        ...(tt.getWindowInfo() || {})
      }
    }
  } catch (error) {
    return systemInfo
  }

  return systemInfo
}

function readMenuButtonRect`
  )

  next = next.replace(
    /  return \{\r?\n    windowWidth,\r?\n    windowHeight,\r?\n    viewportHeight: windowHeight,\r?\n    screenHeight,\r?\n    statusBarHeight,\r?\n    navigationHeight,\r?\n    navHeight: statusBarHeight \+ navigationHeight,\r?\n    safeBottom,\r?\n    safeTop,\r?\n    safeLeft,\r?\n    safeRight,\r?\n    pageMaxWidth,\r?\n    contentMaxWidth,\r?\n    pageScale: Math\.min\(1, windowWidth \/ DEFAULT_WINDOW_WIDTH\),\r?\n    rpxScale: windowWidth \/ 750,\r?\n    isNarrowWidth: windowWidth <= 360,\r?\n    isCompactWidth: windowWidth <= 340,\r?\n    isShortScreen: windowHeight <= 640,\r?\n    isTallScreen: windowHeight >= 780,\r?\n    isLandscape: windowWidth > windowHeight\r?\n  \}/,
    `  const rpxScale = windowWidth / 750
  const nativeTabBarHeightRpx = Math.ceil(DEFAULT_NATIVE_TAB_BAR_HEIGHT / rpxScale)
  const safeBottomRpx = Math.ceil(safeBottom / rpxScale)
  const pageSafeBottomRpx = safeBottomRpx + 48
  const tabPageBottomReserveRpx = nativeTabBarHeightRpx + safeBottomRpx + 48
  const flowBottomReserveRpx = nativeTabBarHeightRpx + safeBottomRpx + 32
  const viewportRpx = Math.round(windowHeight / rpxScale)
  const visibleHeightWithoutNativeTabRpx = Math.max(
    0,
    Math.round((windowHeight - DEFAULT_NATIVE_TAB_BAR_HEIGHT - safeBottom) / rpxScale)
  )
  const aspectRatio = windowHeight / windowWidth
  const isNarrowWidth = windowWidth <= 360
  const isCompactWidth = windowWidth <= 340
  const isShortScreen = windowHeight <= 640 || viewportRpx <= 1220
  const isTallScreen = windowHeight >= 780 || aspectRatio >= 2
  const isUltraTallScreen = aspectRatio >= 2.12
  const isLandscape = windowWidth > windowHeight
  const deviceClass = [
    'douyin-device',
    USE_DOUYIN_STANDARD_NAVIGATION ? 'douyin-standard-nav' : '',
    safeBottom > 0 ? 'douyin-safe-bottom' : 'douyin-no-safe-bottom',
    isNarrowWidth ? 'douyin-narrow-width' : '',
    isCompactWidth ? 'douyin-compact-width' : '',
    isShortScreen ? 'douyin-short-screen' : '',
    isTallScreen ? 'douyin-tall-screen' : '',
    isUltraTallScreen ? 'douyin-ultra-tall-screen' : '',
    isLandscape ? 'douyin-landscape' : ''
  ].filter(Boolean).join(' ')

  const layout = {
    windowWidth,
    windowHeight,
    viewportHeight: windowHeight,
    viewportRpx,
    visibleHeightWithoutNativeTabRpx,
    screenHeight,
    statusBarHeight,
    navigationHeight,
    navHeight: statusBarHeight + navigationHeight,
    nativeTabBarHeight: DEFAULT_NATIVE_TAB_BAR_HEIGHT,
    nativeTabBarHeightRpx,
    safeBottomRpx,
    pageSafeBottomRpx,
    tabPageBottomReserveRpx,
    flowBottomReserveRpx,
    safeBottom,
    safeTop,
    safeLeft,
    safeRight,
    pageMaxWidth,
    contentMaxWidth,
    pageScale: Math.min(1, windowWidth / DEFAULT_WINDOW_WIDTH),
    rpxScale,
    aspectRatio,
    isNarrowWidth,
    isCompactWidth,
    isShortScreen,
    isTallScreen,
    isUltraTallScreen,
    isLandscape,
    deviceClass
  }

  if (USE_DOUYIN_STANDARD_NAVIGATION) {
    return {
      ...layout,
      statusBarHeight: 0,
      navigationHeight: 0,
      navHeight: 0,
      safeTop: 0,
      deviceClass: \`\${deviceClass} douyin-native-top-ready\`
    }
  }

  return layout`
  )

  if (!next.includes('`--viewport-rpx: ${layout.viewportRpx || 0}rpx`')) {
    next = next.replace(
      "    `--viewport-height: ${layout.viewportHeight}px`,\n",
      "    `--viewport-height: ${layout.viewportHeight}px`,\n    `--viewport-rpx: ${layout.viewportRpx || 0}rpx`,\n    `--visible-height-without-native-tab-rpx: ${layout.visibleHeightWithoutNativeTabRpx || 0}rpx`,\n"
    )
    next = next.replace(
      "    `--nav-height: ${layout.navHeight}px`,\n",
      "    `--nav-height: ${layout.navHeight}px`,\n    `--native-tab-bar-height: ${layout.nativeTabBarHeight || DEFAULT_NATIVE_TAB_BAR_HEIGHT}px`,\n    `--native-tab-bar-height-rpx: ${layout.nativeTabBarHeightRpx || 0}rpx`,\n    `--safe-bottom-rpx: ${layout.safeBottomRpx || 0}rpx`,\n    `--page-safe-bottom-rpx: ${layout.pageSafeBottomRpx || 48}rpx`,\n    `--tab-page-bottom-reserve-rpx: ${layout.tabPageBottomReserveRpx || 160}rpx`,\n    `--flow-bottom-reserve-rpx: ${layout.flowBottomReserveRpx || 0}rpx`,\n"
    )
    next = next.replace(
      "    `--page-scale: ${layout.pageScale}`\n",
      "    `--page-scale: ${layout.pageScale}`,\n    `--screen-aspect: ${layout.aspectRatio || 0}`\n"
    )
  }

  if (!next.includes('function buildDeviceState')) {
    next = next.replace(
      /\r?\nmodule\.exports = \{/,
      `

function buildDeviceState(layout = getDeviceLayout()) {
  return {
    windowWidth: layout.windowWidth,
    windowHeight: layout.windowHeight,
    screenHeight: layout.screenHeight,
    statusBarHeight: layout.statusBarHeight,
    navigationHeight: layout.navigationHeight,
    navHeight: layout.navHeight,
    viewportHeight: layout.viewportHeight,
    viewportRpx: layout.viewportRpx,
    visibleHeightWithoutNativeTabRpx: layout.visibleHeightWithoutNativeTabRpx,
    nativeTabBarHeight: layout.nativeTabBarHeight,
    nativeTabBarHeightRpx: layout.nativeTabBarHeightRpx,
    safeBottomRpx: layout.safeBottomRpx,
    pageSafeBottomRpx: layout.pageSafeBottomRpx,
    tabPageBottomReserveRpx: layout.tabPageBottomReserveRpx,
    flowBottomReserveRpx: layout.flowBottomReserveRpx,
    safeTop: layout.safeTop,
    safeBottom: layout.safeBottom,
    safeLeft: layout.safeLeft,
    safeRight: layout.safeRight,
    pageMaxWidth: layout.pageMaxWidth,
    contentMaxWidth: layout.contentMaxWidth,
    pageScale: layout.pageScale,
    isNarrowWidth: layout.isNarrowWidth,
    isCompactWidth: layout.isCompactWidth,
    isShortScreen: layout.isShortScreen,
    isTallScreen: layout.isTallScreen,
    isUltraTallScreen: layout.isUltraTallScreen,
    isLandscape: layout.isLandscape,
    deviceClass: layout.deviceClass || '',
    deviceStyle: buildDeviceStyle(layout)
  }
}

module.exports = {`
    )
    next = next.replace(
      'module.exports = {\n  buildDeviceStyle,',
      'module.exports = {\n  buildDeviceState,\n  buildDeviceStyle,'
    )
  }

  return next
}

const transformDouyinGlobalStyle = content => {
  const withTabSafeBottom = content
    .replace(
      /  padding-bottom: calc\(152rpx \+ constant\(safe-area-inset-bottom\)\);\r?\n  padding-bottom: calc\(152rpx \+ env\(safe-area-inset-bottom\)\);/,
      '  padding-bottom: var(--tab-page-bottom-reserve-rpx, 160rpx);'
    )
    .replace(
      /  padding-bottom: calc\(152rpx \+ var\(--safe-bottom-rpx, 0rpx\)\);\r?\n  padding-bottom: calc\(152rpx \+ var\(--safe-bottom-rpx, 0rpx\)\);/,
      '  padding-bottom: var(--tab-page-bottom-reserve-rpx, 160rpx);'
    )
  return withTabSafeBottom.includes('Douyin standard navigation already reserves the top chrome')
    ? withTabSafeBottom
    : `${normalizeTextEnd(withTabSafeBottom)}${douyinStandardNavigationCss}`
}

const transformDouyinSafeAreaStyle = content => content
  .replace(/var\(--safe-bottom, 0px\)/g, 'var(--safe-bottom-rpx, 0rpx)')
  .replace(/constant\(safe-area-inset-bottom\)/g, 'var(--safe-bottom-rpx, 0rpx)')
  .replace(/env\(safe-area-inset-bottom\)/g, 'var(--safe-bottom-rpx, 0rpx)')
  .replace(
    /  height: calc\(96rpx \+ var\(--safe-bottom-rpx, 0rpx\)\);\r?\n  height: calc\(96rpx \+ var\(--safe-bottom-rpx, 0rpx\)\);/,
    '  height: calc(96rpx + var(--safe-bottom-rpx, 0rpx));'
  )
  .replace(
    /  padding-bottom: var\(--safe-bottom-rpx, 0rpx\);\r?\n  padding-bottom: var\(--safe-bottom-rpx, 0rpx\);/,
    '  padding-bottom: var(--safe-bottom-rpx, 0rpx);'
  )

const transformDouyinTabPageStyle = (relativePath, content) => {
  if (relativePath === 'pages/index/index.ttss') {
    return content.replace(
      /padding-bottom: 152rpx;/,
      'padding-bottom: var(--tab-page-bottom-reserve-rpx, 160rpx);'
    )
  }

  if (relativePath === 'pages/atlas/atlas.ttss') {
    return content
      .replace(
        /padding-bottom: calc\(114rpx \+ var\(--safe-bottom-rpx, 0rpx\)\);/,
        'padding-bottom: var(--tab-page-bottom-reserve-rpx, 160rpx);'
      )
      .replace(
        /padding: 30rpx 24rpx 132rpx;/,
        'padding: 30rpx 24rpx calc(132rpx + var(--tab-page-bottom-reserve-rpx, 160rpx));'
      )
  }

  if (relativePath === 'pages/mine/mine.ttss') {
    return content.replace(
      /padding: 0 28rpx calc\(114rpx \+ var\(--safe-bottom-rpx, 0rpx\)\);/,
      'padding: 0 28rpx var(--tab-page-bottom-reserve-rpx, 160rpx);'
    )
  }

  return content
}

const transformDouyinQuizStyle = content => {
  let next = content
    .replace(
      /calc\(var\(--viewport-height, 100vh\) - 96rpx - var\(--safe-bottom, 0px\)\)/g,
      'var(--viewport-height, 100vh)'
    )
    .replace(
      /calc\(var\(--viewport-height, 100vh\) - 96rpx - var\(--safe-bottom-rpx, 0rpx\)\)/g,
      'var(--viewport-height, 100vh)'
    )
    .replace(/\.beta-benefit-float \{[\s\S]*?\.beta-benefit-float-close \{[\s\S]*?\r?\n\}/, '')
  next = next.replace(
    /(\.quiz-paper-layer \{[\s\S]*?bottom: )24rpx;/,
    (_, prefix) => `${prefix}8rpx;`
  )
  if (!next.includes('.quiz-flow-scroll')) {
    next = next.replace(
      /\.quiz-flow \{\r?\n  position: relative;\r?\n  height: var\(--viewport-height, 100vh\);\r?\n  min-height: var\(--viewport-height, 100vh\);\r?\n  padding: 0;\r?\n  overflow: hidden;\r?\n  background: #F7E4C2;\r?\n\}/,
      `.quiz-flow-scroll {
  position: relative;
  height: var(--viewport-height, 100vh);
  min-height: var(--viewport-height, 100vh);
  overflow: hidden;
  background: #F7E4C2;
}

.quiz-flow {
  position: relative;
  height: calc(1460rpx + var(--flow-bottom-reserve-rpx, 172rpx));
  min-height: calc(1460rpx + var(--flow-bottom-reserve-rpx, 172rpx));
  padding: 0;
  overflow: visible;
  background: #F7E4C2;
}`
    )
  }
  if (!next.includes('.quiz-page.douyin-ultra-tall-screen .quiz-paper-layer')) {
    next = next.replace(
      /(\.quiz-paper-layer \{[\s\S]*?pointer-events: auto;\r?\n\})/,
      `$1

.quiz-page.is-landing .quiz-landing-bg {
  top: -40rpx;
  height: auto;
  min-height: 0;
}

.quiz-page.douyin-safe-bottom .quiz-paper-layer {
  bottom: 0;
}

.quiz-page.douyin-tall-screen .quiz-paper-layer {
  bottom: -28rpx;
}

.quiz-page.douyin-ultra-tall-screen .quiz-paper-layer {
  bottom: -54rpx;
}

.quiz-page.douyin-short-screen .quiz-landing {
  overflow-y: auto;
}

.quiz-page.douyin-short-screen .quiz-landing-stage {
  height: 1220rpx;
  min-height: 1220rpx;
}

.quiz-page.douyin-short-screen .quiz-paper-layer {
  bottom: 0;
  height: 760rpx;
  border-radius: 40rpx;
}

.quiz-page.douyin-short-screen .quiz-title-group {
  top: 60rpx;
}

.quiz-page.douyin-short-screen .quiz-paper-divider {
  top: 166rpx;
}

.quiz-page.douyin-short-screen .quiz-paper-meta {
  top: 202rpx;
}

.quiz-page.douyin-short-screen .quiz-paper-desc {
  top: 262rpx;
  gap: 5rpx;
  font-size: 26rpx;
  line-height: 1.36;
}

.quiz-page.douyin-short-screen .quiz-paper-cta-button {
  top: 418rpx;
  height: 132rpx;
}

.quiz-page.douyin-short-screen .quiz-paper-cta-divider {
  top: 574rpx;
}

.quiz-page.douyin-short-screen .quiz-paper-stats {
  bottom: 24rpx;
}

.quiz-page.douyin-landscape {
  height: auto;
  min-height: var(--viewport-height, 100vh);
  overflow-y: auto;
}

.quiz-page.douyin-landscape .quiz-landing,
.quiz-page.douyin-landscape .quiz-landing-stage {
  height: 1220rpx;
  min-height: 1220rpx;
}`
    )
  }
  return next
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

const transformDouyinPosterPopupScript = content => {
  const saveMethod = `    async savePosterToAlbum(filePath) {
      try {
        await promisify(tt.saveImageToPhotosAlbum, { filePath })
        return
      } catch (error) {
        const message = String((error && (error.errMsg || error.message)) || error || '')
        const permissionDenied = /auth deny|authorize|permission|system auth deny/i.test(message)
        if (!permissionDenied || /cancel/i.test(message)) throw error
      }

      const modal = await promisify(tt.showModal, {
        title: '需要相册权限',
        content: '请在设置中允许保存图片到相册。',
        confirmText: '去设置'
      })
      if (!modal.confirm) throw new Error('用户取消相册授权')

      const opened = await promisify(tt.openSetting)
      const authSetting = (opened && opened.authSetting) || {}
      if (authSetting['scope.album'] !== true && authSetting['scope.writePhotosAlbum'] !== true) {
        throw new Error('相册权限未开启')
      }
      await promisify(tt.saveImageToPhotosAlbum, { filePath })
    }`

  return content
    .replace(
      /        await this\.ensureAlbumPermission\(\)\r?\n        await promisify\(tt\.saveImageToPhotosAlbum, \{ filePath: tempFilePath \}\)/,
      '        await this.savePosterToAlbum(tempFilePath)'
    )
    .replace(
      /    async ensureAlbumPermission\(\) \{[\s\S]*?\r?\n    \}(\r?\n  \}\r?\n\}\)\s*)$/,
      `${saveMethod}$1`
    )
}

const transformDouyinQuizScript = content => content
  .replace('  enabled: true,', '  enabled: false,')
  .replace('  visible: true,', '  visible: false,')
  .replace('    showBetaBenefitFloat: true,', '    showBetaBenefitFloat: false,')
  .replace(/\r?\n      betaBenefitFloat: assetUrl\('\/assets\/images\/beta-benefit-float\.png'\)/, '')
  .replace(
    /  openLimitedReward\(\) \{\r?\n    tt\.navigateTo\(\{ url: '\/subpkg\/beta-benefit\/beta-benefit' \}\)\r?\n  \},/,
    `  openLimitedReward() {
    // Douyin review builds do not expose the beta benefit flow.
  },`
  )

const transformDouyinAuthScript = content => {
  const getProfileMethod = `const getDouyinUserProfile = ({ force = true } = {}) => new Promise((resolve, reject) => {
  if (typeof tt.getUserProfile !== 'function') {
    reject(new Error('当前抖音版本暂不支持用户资料授权'))
    return
  }

  tt.getUserProfile({
    force,
    success(result = {}) {
      const userInfo = result.userInfo || {}
      const nickname = trim(userInfo.nickName || userInfo.nickname)
      const avatar = trim(userInfo.avatarUrl)
      resolve({
        name: nickname,
        nickname,
        avatar,
        avatarUrl: avatar
      })
    },
    fail: reject
  })
})

const syncDouyinUserProfile = async (profile = {}) => {
  const nickname = cleanName(profile.name || profile.nickname)
  const avatarSource = trim(profile.avatar || profile.avatarUrl)
  if (!nickname && !avatarSource) return getStoredProfile()

  const stored = getStoredProfile()
  if (!stored.id || stored.id === 'local-miniapp-user') return stored

  const avatar = isPlaceholderAvatar(avatarSource)
    ? ''
    : await uploadProfileAvatar(avatarSource)
  const payload = {
    ...stored,
    ...profile,
    name: nickname,
    nickname,
    avatar,
    avatarUrl: avatar,
    clientId: getSafeClientId(),
    platform: AUTH_SOURCE,
    authSource: AUTH_SOURCE,
    source: 'login-user-profile-auth'
  }
  const synced = await syncUserLogin(payload)
  return saveStoredProfile({
    ...payload,
    ...synced,
    name: synced.name || synced.nickname || nickname,
    nickname: synced.nickname || synced.name || nickname,
    avatar: synced.avatar || synced.avatarUrl || avatar,
    avatarUrl: synced.avatarUrl || synced.avatar || avatar
  })
}`

  let next = content
  if (!next.includes('const getDouyinUserProfile =')) {
    next = next.replace(
      /\nconst preparePhoneLogin =/,
      `\n${getProfileMethod}\n\nconst preparePhoneLogin =`
    )
  }
  if (!/\n  getDouyinUserProfile,/.test(next)) {
    next = next.replace(
      '  getStoredProfile,\n',
      '  getDouyinUserProfile,\n  getStoredProfile,\n  syncDouyinUserProfile,\n'
    )
  }
  return next
}

const transformDouyinLoginScript = content => {
  let next = content
    .replace(
      "const DEFAULT_LOGIN_BUTTON = '/uploads/static/assets/images/login/login-phone-button.png'",
      "const DEFAULT_LOGIN_BUTTON = '/uploads/static/assets/images/login/login-douyin-button.png'"
    )
    .replace(
      'buttonImage: pageImages.buttonImage || config.buttonImage || assetUrl(DEFAULT_LOGIN_BUTTON),',
      'buttonImage: assetUrl(DEFAULT_LOGIN_BUTTON),'
    )
  if (!/\n  getDouyinUserProfile,/.test(next)) {
    next = next.replace(
      '  getStoredProfile,\n',
      '  getDouyinUserProfile,\n  getStoredProfile,\n  syncDouyinUserProfile,\n'
    )
  }

  if (!next.includes('const profileRequest = getDouyinUserProfile')) {
    next = next.replace(
      "    this.setData({ loading: true, error: '' })\n    try {\n      const synced = await syncWechatProfile({",
      `    const profileRequest = getDouyinUserProfile({ force: true }).catch(error => {
      const profileErrMsg = String((error && (error.errMsg || error.message)) || error || '')
      if (!/auth deny|cancel|privacy permission is not authorized/i.test(profileErrMsg)) {
        console.warn('获取抖音用户资料失败', error)
      }
      return {}
    })

    this.setData({ loading: true, error: '' })
    try {
      const synced = await syncWechatProfile({`
    )

    next = next.replace(
      "      if (!hasWechatPhoneLogin(synced)) {",
      `      profileRequest
        .then(profile => syncDouyinUserProfile(profile))
        .catch(error => console.warn('同步抖音用户资料失败', error))

      if (!hasWechatPhoneLogin(synced)) {`
    )
  }
  return next
}

const transformDouyinLoginMarkup = content => {
  const startMarker = '    <view class="phone-login-action">'
  const endMarker = '\n\n    <view class="guest-login"'
  const start = content.indexOf(startMarker)
  const end = start < 0 ? -1 : content.indexOf(endMarker, start)
  if (start < 0 || end < 0) return content

  const action = `    <view class="phone-login-action">
      <button
        tt:if="{{agreementChecked}}"
        class="phone-login-button"
        open-type="getPhoneNumber"
        bindgetphonenumber="handlePhoneLogin"
        loading="{{loading}}"
        disabled="{{loading}}"
        hover-class="phone-login-button-hover"
        aria-label="手机号一键登录"
      >
        <image class="phone-login-button-image" src="{{assets.buttonImage}}" mode="aspectFit" aria-hidden="true"></image>
      </button>
      <button
        tt:else
        class="phone-login-button"
        bindtap="handleRequireAgreement"
        hover-class="phone-login-button-hover"
        aria-label="手机号一键登录"
      >
        <image class="phone-login-button-image" src="{{assets.buttonImage}}" mode="aspectFit" aria-hidden="true"></image>
      </button>
    </view>`

  return `${content.slice(0, start)}${action}${content.slice(end)}`
}

const transformDouyinLoginStyle = content => content
  .replace('  background: rgba(255, 255, 255, 0.01);', '  background: transparent;')
  .replace('  opacity: 0.01;', '  opacity: 1;')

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
  if (!next.includes('deviceClass: layout.deviceClass')) {
    next = next.replace(
      '      isLandscape: layout.isLandscape,\n      deviceStyle: buildDeviceStyle(layout)',
      '      isLandscape: layout.isLandscape,\n      isUltraTallScreen: layout.isUltraTallScreen,\n      viewportRpx: layout.viewportRpx,\n      visibleHeightWithoutNativeTabRpx: layout.visibleHeightWithoutNativeTabRpx,\n      nativeTabBarHeight: layout.nativeTabBarHeight,\n      nativeTabBarHeightRpx: layout.nativeTabBarHeightRpx,\n      safeBottomRpx: layout.safeBottomRpx,\n      pageSafeBottomRpx: layout.pageSafeBottomRpx,\n      tabPageBottomReserveRpx: layout.tabPageBottomReserveRpx,\n      flowBottomReserveRpx: layout.flowBottomReserveRpx,\n      deviceClass: layout.deviceClass || \'\',\n      deviceStyle: buildDeviceStyle(layout)'
    )
  }
  return next
}

const transformDouyinContent = (relativePath, content) => {
  let next = content
  const ext = path.extname(relativePath).toLowerCase()

  if (relativePath === 'app.json') return transformDouyinAppJson(next)
  if (relativePath === 'project.config.json') return transformDouyinProjectConfig(next)
  if (ext === '.json') return transformDouyinPageJson(relativePath, next)

  if (ext === '.ttml') {
    next = next.replace(/\bwx:/g, 'tt:')
    if (relativePath === 'pages/quiz/quiz.ttml') {
      next = next.replace(
        'class="quiz-page {{started ? \'is-flow\' : \'is-landing\'}}"',
        'class="quiz-page {{started ? \'is-flow\' : \'is-landing\'}} {{deviceClass}}"'
      )
      next = next.replace(
        'class="quiz-landing-bg" src="{{landing.backgroundImage}}" mode="aspectFill"',
        'class="quiz-landing-bg" src="{{landing.backgroundImage}}" mode="widthFix"'
      )
      if (!next.includes('class="quiz-flow-scroll"')) {
        next = next.replace(
          /  <view tt:else class="quiz-flow">([\s\S]*)\r?\n  <\/view>\r?\n<\/view>\r?\n\r?\n<reward-claim-popup \/>/,
          (_, flowContent) => `  <scroll-view tt:else class="quiz-flow-scroll" scroll-y enhanced show-scrollbar="{{false}}">
    <view class="quiz-flow">${flowContent}
    </view>
  </scroll-view>
</view>

<reward-claim-popup />`
        )
      }
      next = next.replace(
        /\s*<view\r?\n\s+tt:if="\{\{showBetaBenefitFloat && limitedReward\.visible\}\}"[\s\S]*?aria-label="关闭内测福利悬浮窗"\r?\n\s*><\/view>\r?\n\s*<\/view>/,
        ''
      )
    }
    if (relativePath === 'subpkg/login/login.ttml') {
      next = transformDouyinLoginMarkup(next)
    }
    next = next.replace(/\s*<reward-claim-popup\b[^>]*\/>/g, '')
  }

  if (ext === '.ttss') {
    next = next.replace(/\.wxss\b/g, '.ttss')
    next = transformDouyinSafeAreaStyle(next)
    next = transformDouyinTabPageStyle(relativePath, next)
  }

  if (ext === '.js') {
    next = next.replace(/\bwx\b/g, 'tt')
    next = next.replace(/const AUTH_SOURCE = 'wechat'/, "const AUTH_SOURCE = 'douyin'")
  }

  if (relativePath === 'app.js') next = transformDouyinAppScript(next)
  if (relativePath === 'app.ttss') next = transformDouyinGlobalStyle(next)
  if (relativePath === 'utils/layout.js') next = transformDouyinLayoutScript(next)
  if (relativePath === 'utils/local-data.js') {
    next = next.replace(
      "require('../data/quiz')",
      "require('" + './douyin-quiz-fallback' + "')"
    )
  }
  if (relativePath === 'pages/quiz/quiz.js') next = transformDouyinQuizScript(next)
  if (relativePath === 'pages/quiz/quiz.ttss') next = transformDouyinQuizStyle(next)
  if (relativePath === 'subpkg/login/login.ttss') next = transformDouyinLoginStyle(next)
  if (relativePath === 'utils/runtime-env.js') next = transformStandaloneRuntimeEnv(next)
  if (relativePath === 'services/auth.js') next = transformDouyinAuthScript(next)
  if (relativePath === 'subpkg/login/login.js') next = transformDouyinLoginScript(next)
  if (relativePath === 'subpkg/services/poster-qrcode.js') next = transformDouyinPosterQrcodeService(next)
  if (relativePath === 'subpkg/components/identity-poster-popup/identity-poster-popup.js') {
    next = transformDouyinPosterPopupScript(next)
  }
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

  await fs.copyFile(
    path.join(root, 'data', 'quiz.js'),
    path.join(root, 'utils', 'douyin-quiz-fallback.js')
  )
  await Promise.all([
    path.join(root, 'subpkg', 'beta-benefit'),
    path.join(root, 'subpkg', 'reward-claim'),
    path.join(root, 'components', 'reward-claim-popup'),
    path.join(root, 'services', 'reward-popup.js')
  ].map(target => fs.rm(target, { recursive: true, force: true })))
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
- 抖音登录需要服务器配置 \`DOUYIN_APP_ID\` 和 \`DOUYIN_APP_SECRET\`；基础库 3.51.0 及以上的手机号动态令牌还需配置与开放平台应用公钥配套的 \`DOUYIN_APP_PRIVATE_KEY\`。微信登录继续使用原有 \`WECHAT_APP_ID\` 和 \`WECHAT_APP_SECRET\`。
- 抖音头像昵称授权使用 \`tt.getUserProfile\`，需在抖音开放平台隐私协议中声明 \`jsapi.specialGetUserProfile\` 权限；用户拒绝时仍可继续手机号登录。
- 抖音审核包不注册内测福利、周边领取和福利弹窗，并在 \`utils/douyin-quiz-fallback.js\` 内置轻量题库，线上配置不可用时仍可完成测试。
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
