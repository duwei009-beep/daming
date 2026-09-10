const DEFAULT_WINDOW_WIDTH = 375
const DEFAULT_WINDOW_HEIGHT = 667
const DEFAULT_STATUS_BAR_HEIGHT = 20
const DEFAULT_NAVIGATION_HEIGHT = 44
const DEFAULT_PAGE_MAX_WIDTH = 480
const USE_DOUYIN_STANDARD_NAVIGATION = true

function toPositiveNumber(value, fallback) {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : fallback
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function readWindowInfo() {
  try {
    if (typeof tt.getWindowInfo === 'function') {
      return tt.getWindowInfo() || {}
    }
    return tt.getSystemInfoSync() || {}
  } catch (error) {
    return {}
  }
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

  const layout = {
    windowWidth,
    windowHeight,
    viewportHeight: windowHeight,
    screenHeight,
    statusBarHeight,
    navigationHeight,
    navHeight: statusBarHeight + navigationHeight,
    safeBottom,
    safeTop,
    safeLeft,
    safeRight,
    pageMaxWidth,
    contentMaxWidth,
    pageScale: Math.min(1, windowWidth / DEFAULT_WINDOW_WIDTH),
    rpxScale: windowWidth / 750,
    isNarrowWidth: windowWidth <= 360,
    isCompactWidth: windowWidth <= 340,
    isShortScreen: windowHeight <= 640,
    isTallScreen: windowHeight >= 780,
    isLandscape: windowWidth > windowHeight
  }

  if (USE_DOUYIN_STANDARD_NAVIGATION) {
    return {
      ...layout,
      statusBarHeight: 0,
      navigationHeight: 0,
      navHeight: 0,
      safeTop: 0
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
    `--window-width: ${layout.windowWidth}px`,
    `--window-height: ${layout.windowHeight}px`,
    `--screen-height: ${layout.screenHeight}px`,
    `--status-bar-height: ${layout.statusBarHeight}px`,
    `--navigation-height: ${layout.navigationHeight}px`,
    `--nav-height: ${layout.navHeight}px`,
    `--safe-top: ${layout.safeTop}px`,
    `--safe-bottom: ${layout.safeBottom}px`,
    `--safe-left: ${layout.safeLeft}px`,
    `--safe-right: ${layout.safeRight}px`,
    `--page-max-width: ${layout.pageMaxWidth}px`,
    `--content-max-width: ${layout.contentMaxWidth}px`,
    `--page-scale: ${layout.pageScale}`
  ].join('; ') + ';'
}

module.exports = {
  buildDeviceStyle,
  getDeviceLayout,
  getHeaderMetrics
}
