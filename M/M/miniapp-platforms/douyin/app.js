const { getServerBase, getStaticAssetBase } = require('./utils/runtime-env')
const { buildDeviceStyle, getDeviceLayout } = require('./utils/layout')
const { APP_FONT_FAMILY, loadAppFont } = require('./services/font-loader')
const SERVER_BASE = getServerBase()
const API_BASE = `${SERVER_BASE}/api/miniapp`
const STATIC_ASSET_BASE = getStaticAssetBase()
const { beginSession, flushEvents } = require('./services/analytics')
const { warmCommonAppResources, warmRouteResources } = require('./services/config-prefetch')

const DEFAULT_SHARE_TITLE = '大明衣冠局：测一测你的大明身份'
const DEFAULT_SHARE_PATH = '/pages/quiz/quiz'

const encodeShareQuery = (query = {}) => Object.keys(query)
  .filter((key) => query[key] !== undefined && query[key] !== null && query[key] !== '')
  .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(String(query[key]))}`)
  .join('&')

const getActivePage = (pageInstance) => {
  if (pageInstance && pageInstance.route) return pageInstance
  if (typeof getCurrentPages !== 'function') return pageInstance
  const pages = getCurrentPages()
  return pages && pages.length ? pages[pages.length - 1] : pageInstance
}

const getSharePath = (pageInstance) => {
  const page = getActivePage(pageInstance)
  const route = page && page.route
  const query = encodeShareQuery((page && page.options) || {})

  if (!route) return DEFAULT_SHARE_PATH
  return `/${route}${query ? `?${query}` : ''}`
}

const showGlobalShareMenu = () => {
  if (typeof tt === 'undefined' || typeof tt.showShareMenu !== 'function') return

  try {
    tt.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    })
  } catch (error) {
    console.warn('开启页面分享菜单失败', error)
  }
}

const buildDefaultShareMessage = (pageInstance) => ({
  title: DEFAULT_SHARE_TITLE,
  path: getSharePath(pageInstance)
})

const buildDefaultTimelineMessage = (pageInstance) => {
  const page = getActivePage(pageInstance)
  return {
    title: DEFAULT_SHARE_TITLE,
    query: encodeShareQuery((page && page.options) || {})
  }
}

const mergeShareResult = (fallback, result) => {
  if (!result || typeof result !== 'object') return fallback
  return {
    ...fallback,
    ...result
  }
}

const applyGlobalDeviceLayout = (pageInstance) => {
  if (!pageInstance || typeof pageInstance.setData !== 'function') return

  try {
    const layout = getDeviceLayout()
    pageInstance.setData({
      windowWidth: layout.windowWidth,
      windowHeight: layout.windowHeight,
      screenHeight: layout.screenHeight,
      statusBarHeight: layout.statusBarHeight,
      navigationHeight: layout.navigationHeight,
      navHeight: layout.navHeight,
      viewportHeight: layout.viewportHeight,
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
      isLandscape: layout.isLandscape,
      isUltraTallScreen: layout.isUltraTallScreen,
      viewportRpx: layout.viewportRpx,
      visibleHeightWithoutNativeTabRpx: layout.visibleHeightWithoutNativeTabRpx,
      nativeTabBarHeight: layout.nativeTabBarHeight,
      nativeTabBarHeightRpx: layout.nativeTabBarHeightRpx,
      safeBottomRpx: layout.safeBottomRpx,
      pageSafeBottomRpx: layout.pageSafeBottomRpx,
      tabPageBottomReserveRpx: layout.tabPageBottomReserveRpx,
      flowBottomReserveRpx: layout.flowBottomReserveRpx,
      deviceClass: layout.deviceClass || '',
      deviceStyle: buildDeviceStyle(layout)
    })
  } catch (error) {
    console.warn('刷新页面机型适配参数失败', error)
  }
}

const getMiniappGlobal = () => {
  if (typeof globalThis !== 'undefined') return globalThis
  if (typeof tt !== 'undefined' && tt && typeof tt === 'object') return tt
  return null
}

const installGlobalPageShare = () => {
  if (typeof Page !== 'function' || Page.__globalShareReady) return

  const nativePage = Page
  const sharedPage = (pageOptions = {}) => {
    const originalOnLoad = pageOptions.onLoad
    const originalOnShow = pageOptions.onShow
    const originalOnResize = pageOptions.onResize
    const originalShareAppMessage = pageOptions.onShareAppMessage
    const originalShareTimeline = pageOptions.onShareTimeline

    pageOptions.onLoad = function (...args) {
      warmRouteResources(this.route)
      applyGlobalDeviceLayout(this)
      if (typeof originalOnLoad === 'function') {
        return originalOnLoad.apply(this, args)
      }
      return undefined
    }

    pageOptions.onShow = function (...args) {
      showGlobalShareMenu()
      applyGlobalDeviceLayout(this)
      if (typeof originalOnShow === 'function') {
        return originalOnShow.apply(this, args)
      }
      return undefined
    }

    pageOptions.onResize = function (...args) {
      applyGlobalDeviceLayout(this)
      if (typeof originalOnResize === 'function') {
        return originalOnResize.apply(this, args)
      }
      return undefined
    }

    pageOptions.onShareAppMessage = function (event) {
      const fallback = buildDefaultShareMessage(this)
      if (typeof originalShareAppMessage !== 'function') return fallback
      return mergeShareResult(fallback, originalShareAppMessage.call(this, event))
    }

    pageOptions.onShareTimeline = function () {
      const fallback = buildDefaultTimelineMessage(this)
      if (typeof originalShareTimeline !== 'function') return fallback
      return mergeShareResult(fallback, originalShareTimeline.call(this))
    }

    return nativePage(pageOptions)
  }

  Object.keys(nativePage).forEach((key) => {
    sharedPage[key] = nativePage[key]
  })
  sharedPage.__globalShareReady = true
  const miniappGlobal = getMiniappGlobal()
  if (miniappGlobal) miniappGlobal.Page = sharedPage
}

installGlobalPageShare()

const parseInviteScene = (sceneValue) => {
  if (!sceneValue) return {}
  let scene = String(sceneValue)
  try {
    scene = decodeURIComponent(scene)
  } catch (error) {
    console.warn('邀请场景参数解码失败', error)
  }
  const params = scene.split('&').reduce((result, item) => {
    const [key, ...valueParts] = item.split('=')
    if (key) result[key] = valueParts.join('=')
    return result
  }, {})
  return {
    inviteId: params.i || params.inviteId || '',
    inviterId: params.u || params.inviter || ''
  }
}

App({
  onLaunch(options) {
    installGlobalPageShare()
    this.analyticsLaunchOptions = options || {}
    warmCommonAppResources(this.globalData, { route: (options || {}).path })
    this.fontReady = loadAppFont(STATIC_ASSET_BASE, { delayMs: 12000, wifiOnly: true })
  },

  onShow(options) {
    const launchOptions = options || this.analyticsLaunchOptions || {}
    const query = launchOptions.query || {}
    const inviteScene = parseInviteScene(query.scene)
    const referrerInfo = launchOptions.referrerInfo || {}
    beginSession({
      scene: launchOptions.scene,
      path: launchOptions.path,
      referrerAppId: referrerInfo.appId,
      inviteId: query.inviteId || inviteScene.inviteId,
      inviterId: query.inviter || inviteScene.inviterId
    })
    this.analyticsLaunchOptions = null
    warmCommonAppResources(this.globalData, { route: launchOptions.path })
  },

  onHide() {
    flushEvents()
  },

  globalData: {
    platform: 'douyin',
    miniappPlatform: 'douyin',
    fontFamily: APP_FONT_FAMILY,
    fontUrl: `${STATIC_ASSET_BASE}/fonts/ming-wenkai-subset.woff`,
    serverBase: SERVER_BASE,
    appName: '大明衣冠局',
    apiBase: API_BASE,
    analyticsApi: `${API_BASE}/analytics/events`,
    staticAssetBase: STATIC_ASSET_BASE,
    quizLandingConfigApi: `${API_BASE}/quiz-config?scope=landing`,
    quizConfigApi: `${API_BASE}/quiz-config`,
    quizConfig: null,
    loginConfigApi: `${API_BASE}/login-config`,
    loginConfig: null,
    atlasConfigApi: `${API_BASE}/atlas-config`,
    atlasConfig: null,
    mineConfigApi: `${API_BASE}/mine-config`,
    mineConfig: null,
    detailConfigApi: `${API_BASE}/detail-config?id={id}`,
    detailConfig: null,
    resultConfigApi: `${API_BASE}/result-config?type={type}`,
    resultConfig: null
  }
})
