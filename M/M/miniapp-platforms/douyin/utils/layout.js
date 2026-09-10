const DEFAULT_WINDOW_WIDTH = 375
const DEFAULT_WINDOW_HEIGHT = 667
const DEFAULT_STATUS_BAR_HEIGHT = 20
const DEFAULT_NAVIGATION_HEIGHT = 44
const DEFAULT_PAGE_MAX_WIDTH = 480
const DEFAULT_NATIVE_TAB_BAR_HEIGHT = 56
const USE_DOUYIN_STANDARD_NAVIGATION = true

function toPositiveNumber(value, fallback) {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : fallback
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function readWindowInfo() {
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

function readMenuButtonRect() {
  try {
    if (typeof tt.getMenuButtonBoundingClientRect === 'function') {
      return tt.getMenuButtonBoundingClientRect() || null
    }
  } catch (error) {
    return null
  }
  return null
}

function getDeviceLayout() {
  const info = readWindowInfo()
  const safeArea = info.safeArea || null
  const safeAreaWidth = safeArea ? Number(safeArea.width) : 0
  const safeAreaHeight = safeArea ? Number(safeArea.height) : 0
  const windowWidth = toPositiveNumber(info.windowWidth, toPositiveNumber(safeAreaWidth, DEFAULT_WINDOW_WIDTH))
  const windowHeight = toPositiveNumber(info.windowHeight, toPositiveNumber(safeAreaHeight, DEFAULT_WINDOW_HEIGHT))
  const screenWidth = toPositiveNumber(info.screenWidth, windowWidth)
  const screenHeight = Number(info.screenHeight) || windowHeight
  const statusBarHeight = Number(info.statusBarHeight) || DEFAULT_STATUS_BAR_HEIGHT
  const menuRect = readMenuButtonRect()

  let navigationHeight = DEFAULT_NAVIGATION_HEIGHT
  if (menuRect && menuRect.height > 0 && menuRect.top >= statusBarHeight) {
    const menuGap = menuRect.top - statusBarHeight
    navigationHeight = menuRect.height + menuGap * 2
  }
  navigationHeight = clamp(Math.round(navigationHeight), 40, 68)

  const safeBottom = safeArea && Number.isFinite(Number(safeArea.bottom))
    ? Math.max(0, Math.min(48, screenHeight - Number(safeArea.bottom)))
    : 0
  const safeTop = safeArea && Number.isFinite(Number(safeArea.top))
    ? Math.max(0, Math.min(64, Number(safeArea.top)))
    : statusBarHeight
  const safeLeft = safeArea && Number.isFinite(Number(safeArea.left))
    ? Math.max(0, Math.min(48, Number(safeArea.left)))
    : 0
  const safeRight = safeArea && Number.isFinite(Number(safeArea.right))
    ? Math.max(0, Math.min(48, screenWidth - Number(safeArea.right)))
    : 0
  const contentMaxWidth = Math.min(DEFAULT_PAGE_MAX_WIDTH, windowWidth)
  const pageMaxWidth = windowWidth

  const rpxScale = windowWidth / 750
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
      deviceClass: `${deviceClass} douyin-native-top-ready`
    }
  }

  return layout
}

function getHeaderMetrics(designHeightRpx) {
  const layout = getDeviceLayout()
  const contentHeight = Number(designHeightRpx) || 88
  return Object.assign({}, layout, {
    headerHeight: layout.statusBarHeight + contentHeight * layout.rpxScale
  })
}

function buildDeviceStyle(layout = getDeviceLayout()) {
  return [
    `--viewport-height: ${layout.viewportHeight}px`,
    `--viewport-rpx: ${layout.viewportRpx || 0}rpx`,
    `--visible-height-without-native-tab-rpx: ${layout.visibleHeightWithoutNativeTabRpx || 0}rpx`,
    `--window-width: ${layout.windowWidth}px`,
    `--window-height: ${layout.windowHeight}px`,
    `--screen-height: ${layout.screenHeight}px`,
    `--status-bar-height: ${layout.statusBarHeight}px`,
    `--navigation-height: ${layout.navigationHeight}px`,
    `--nav-height: ${layout.navHeight}px`,
    `--native-tab-bar-height: ${layout.nativeTabBarHeight || DEFAULT_NATIVE_TAB_BAR_HEIGHT}px`,
    `--native-tab-bar-height-rpx: ${layout.nativeTabBarHeightRpx || 0}rpx`,
    `--safe-bottom-rpx: ${layout.safeBottomRpx || 0}rpx`,
    `--page-safe-bottom-rpx: ${layout.pageSafeBottomRpx || 48}rpx`,
    `--tab-page-bottom-reserve-rpx: ${layout.tabPageBottomReserveRpx || 160}rpx`,
    `--flow-bottom-reserve-rpx: ${layout.flowBottomReserveRpx || 0}rpx`,
    `--safe-top: ${layout.safeTop}px`,
    `--safe-bottom: ${layout.safeBottom}px`,
    `--safe-left: ${layout.safeLeft}px`,
    `--safe-right: ${layout.safeRight}px`,
    `--page-max-width: ${layout.pageMaxWidth}px`,
    `--content-max-width: ${layout.contentMaxWidth}px`,
    `--page-scale: ${layout.pageScale}`,
    `--screen-aspect: ${layout.aspectRatio || 0}`
  ].join('; ') + ';'
}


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

module.exports = {
  buildDeviceState,
  buildDeviceStyle,
  getDeviceLayout,
  getHeaderMetrics
}
