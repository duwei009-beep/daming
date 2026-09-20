const { prefetchCachedConfig } = require('../utils/config-cache')
const { assetUrl } = require('../utils/assets')

const FIRST_SCREEN_STATIC_IMAGES = [
  '/assets/images/quiz/quiz-landing-bg.jpg',
  '/assets/images/quiz/quiz-paper-layer-bg.jpg',
  '/assets/images/quiz/quiz-cta-button.png',
  '/assets/images/quiz/quiz-title-divider.png',
  '/assets/images/quiz/quiz-cta-divider.png',
  '/assets/images/quiz/quiz-audience-icon.png',
  '/assets/images/quiz/quiz-hot-badge.png',
  '/assets/images/quiz/quiz-stat-question-icon.png',
  '/assets/images/quiz/quiz-stat-time-icon.png',
  '/assets/images/quiz/quiz-stat-share-icon.png',
  '/assets/images/beta-benefit-float.png'
]

const QUIZ_FLOW_STATIC_IMAGES = [
  '/assets/images/quiz/quiz-answer-bg.jpg',
  '/assets/images/quiz/quiz-answer-intro-frame.png',
  '/assets/images/quiz/quiz-option-frame-extracted.png',
  '/assets/images/quiz/quiz-option-frame-selected-extracted.png',
  '/assets/images/quiz/quiz-selected-icon.png',
  '/assets/images/quiz/quiz-tip-frame-reference.png',
  '/assets/images/quiz/quiz-home-button.png',
  '/assets/images/quiz/quiz-next-button.png',
  '/assets/images/quiz/quiz-previous-button.png',
  '/assets/images/quiz/quiz-middle-next-button.png',
  '/assets/images/quiz/quiz-reveal-button.png'
]

const ATLAS_STATIC_IMAGES = [
  '/assets/images/home/top-bg.jpg',
  '/assets/images/home/atlas-title.png',
  '/assets/images/home/atlas-search-box.png',
  '/assets/images/home/atlas-search-button.png',
  '/assets/images/home/atlas-info-bg.png',
  '/assets/images/home/atlas-card-frame.png'
]

const MINE_STATIC_IMAGES = [
  '/assets/images/mine/mine-page-bg.jpg',
  '/assets/images/mine/mine-section-bg.png',
  '/assets/images/mine/mine-avatar.png',
  '/assets/images/mine/mine-avatar-edit-icon.png',
  '/assets/images/mine/mine-identity-pill-icon.png',
  '/assets/images/mine/mine-section-icon.png',
  '/assets/images/mine/mine-favorite-summary-icon.png',
  '/assets/images/mine/mine-record-card-bg.png',
  '/assets/images/mine/mine-test-record-card-bg.png',
  '/assets/images/mine/mine-record-history-icon.png',
  '/assets/images/mine/mine-record-test-icon.png',
  '/assets/images/mine/mine-feature-invite.png',
  '/assets/images/mine/mine-feature-feedback.png',
  '/assets/images/mine/mine-feature-settings.png',
  '/assets/images/mine/mine-feature-about.png',
  '/assets/images/mine/mine-feature-service.png',
  '/assets/images/mine/mine-feature-privacy.png',
  '/assets/images/mine/mine-feature-agreement.png'
]

const LOGIN_STATIC_IMAGES = [
  '/assets/images/login/login-page-bg.jpg',
  '/assets/images/login/login-phone-button.png'
]

const DETAIL_STATIC_IMAGES = [
  '/subpkg/assets/images/detail/detail-page-bg-v2.jpg',
  '/subpkg/assets/images/detail/detail-top-frame-bg.jpg',
  '/subpkg/assets/images/detail/detail-panel-frame.png',
  '/subpkg/assets/images/detail/detail-usage-wearer-bg.png',
  '/subpkg/assets/images/detail/detail-usage-when-wear-bg.png'
]

const RESULT_STATIC_IMAGES = [
  '/subpkg/assets/images/quiz/quiz-reveal-bg.jpg',
  '/subpkg/assets/images/quiz/result-identity-badge.png',
  '/subpkg/assets/images/quiz/result-hero-frame.png',
  '/subpkg/assets/images/quiz/result-interpretation-bg.png',
  '/subpkg/assets/images/quiz/result-outfit-card-bg.png',
  '/subpkg/assets/images/quiz/result-retest-button.png',
  '/subpkg/assets/images/quiz/result-share-button.png'
]

const ROUTE_STATIC_IMAGES = {
  'pages/quiz/quiz': FIRST_SCREEN_STATIC_IMAGES,
  'pages/atlas/atlas': ATLAS_STATIC_IMAGES,
  'pages/mine/mine': MINE_STATIC_IMAGES,
  'subpkg/login/login': LOGIN_STATIC_IMAGES,
  'subpkg/detail/detail': DETAIL_STATIC_IMAGES,
  'subpkg/reveal/reveal': [
    '/subpkg/assets/images/quiz/quiz-reveal-bg.jpg',
    '/assets/images/reveal/reveal-astrolabe-disk-v8.png'
  ],
  'subpkg/reveal-complete/reveal-complete': RESULT_STATIC_IMAGES,
  'subpkg/result/result': RESULT_STATIC_IMAGES,
  'subpkg/favorites/favorites': MINE_STATIC_IMAGES,
  'subpkg/history/history': MINE_STATIC_IMAGES,
  'subpkg/test-records/test-records': MINE_STATIC_IMAGES,
  'subpkg/settings/settings': MINE_STATIC_IMAGES,
  'subpkg/feedback/feedback': MINE_STATIC_IMAGES,
  'subpkg/invite/invite': MINE_STATIC_IMAGES,
  'subpkg/legal/agreement': MINE_STATIC_IMAGES,
  'subpkg/legal/privacy': MINE_STATIC_IMAGES,
  'subpkg/legal/about': MINE_STATIC_IMAGES,
  'subpkg/identity-gallery/identity-gallery': RESULT_STATIC_IMAGES
}

const SECONDARY_STATIC_IMAGES = Array.from(new Set([
  ...QUIZ_FLOW_STATIC_IMAGES,
  ...ATLAS_STATIC_IMAGES,
  ...MINE_STATIC_IMAGES,
  ...LOGIN_STATIC_IMAGES
]))

const COMMON_STATIC_IMAGES = SECONDARY_STATIC_IMAGES

const preloadedImages = new Set()
const queuedImages = new Set()
const imagePreloadQueue = []
let activeImagePreloads = 0
let lastConfigWarmAt = 0
let lastSecondaryWarmAt = 0

const CONFIG_WARM_THROTTLE_MS = 15 * 1000
const SECONDARY_WARM_THROTTLE_MS = 60 * 1000
const MAX_IMAGE_PRELOAD_CONCURRENCY = 4

const safeUrl = value => String(value || '').trim()

const withQueryParam = (url, key, value) => {
  const target = safeUrl(url)
  if (!target) return ''
  const separator = target.indexOf('?') === -1 ? '?' : '&'
  return `${target}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`
}

const preloadImage = (src, done) => {
  const url = safeUrl(src)
  if (!url || preloadedImages.has(url)) {
    done()
    return
  }
  if (typeof wx === 'undefined' || typeof wx.getImageInfo !== 'function') {
    done()
    return
  }

  preloadedImages.add(url)
  try {
    wx.getImageInfo({
      src: url,
      fail() {
        // 图片预热失败不影响页面展示，真实渲染时仍会正常尝试加载。
      },
      complete: done
    })
  } catch (error) {
    done()
  }
}

const runImagePreloadQueue = () => {
  while (activeImagePreloads < MAX_IMAGE_PRELOAD_CONCURRENCY && imagePreloadQueue.length) {
    const url = imagePreloadQueue.shift()
    if (!url) continue
    queuedImages.delete(url)
    activeImagePreloads += 1
    preloadImage(url, () => {
      activeImagePreloads = Math.max(0, activeImagePreloads - 1)
      runImagePreloadQueue()
    })
  }
}

const preloadImagesGradually = (paths = COMMON_STATIC_IMAGES, options = {}) => {
  const urls = paths
    .map(path => safeUrl(assetUrl(path)))
    .filter(Boolean)
    .filter(url => !preloadedImages.has(url) && !queuedImages.has(url))

  const orderedUrls = options.priority ? urls.slice().reverse() : urls
  orderedUrls.forEach((url) => {
    queuedImages.add(url)
    if (options.priority) imagePreloadQueue.unshift(url)
    else imagePreloadQueue.push(url)
  })

  runImagePreloadQueue()
}

const normalizeRoute = value => safeUrl(value)
  .replace(/^\/+/, '')
  .split('?')[0]

const warmRouteResources = route => {
  const normalizedRoute = normalizeRoute(route || 'pages/quiz/quiz')
  const paths = ROUTE_STATIC_IMAGES[normalizedRoute] || []
  preloadImagesGradually(paths, { priority: true })
}

const warmCommonConfigs = globalData => {
  const currentTime = Date.now()
  if (currentTime - lastConfigWarmAt < CONFIG_WARM_THROTTLE_MS) return
  lastConfigWarmAt = currentTime

  const data = globalData || {}
  const jobs = [
    ['quiz-landing-config', data.quizLandingConfigApi || withQueryParam(data.quizConfigApi, 'scope', 'landing'), 0],
    ['atlas-config', data.atlasConfigApi, 800],
    ['mine-config', data.mineConfigApi, 1200],
    ['login-config', data.loginConfigApi, 1800],
    ['quiz-config', data.quizConfigApi, 2400]
  ]

  jobs.forEach(([cacheKey, url, delayMs]) => {
    if (!url) return

    const start = () => {
      prefetchCachedConfig({
        cacheKey,
        url,
        timeoutMs: 2500,
        onError: error => console.warn('预热页面配置失败', { cacheKey, error })
      })
    }

    if (!delayMs || typeof setTimeout !== 'function') {
      start()
      return
    }

    setTimeout(start, delayMs)
  })
}

const warmCommonAppResources = (globalData, options = {}) => {
  warmRouteResources(options.route || 'pages/quiz/quiz')
  warmCommonConfigs(globalData)

  const currentTime = Date.now()
  if (currentTime - lastSecondaryWarmAt < SECONDARY_WARM_THROTTLE_MS) return
  lastSecondaryWarmAt = currentTime

  if (typeof setTimeout === 'function') {
    setTimeout(() => preloadImagesGradually(SECONDARY_STATIC_IMAGES), 900)
    return
  }
  preloadImagesGradually(SECONDARY_STATIC_IMAGES)
}

const resetResourcePrefetchForTest = () => {
  preloadedImages.clear()
  queuedImages.clear()
  imagePreloadQueue.splice(0, imagePreloadQueue.length)
  activeImagePreloads = 0
  lastConfigWarmAt = 0
  lastSecondaryWarmAt = 0
}

module.exports = {
  COMMON_STATIC_IMAGES,
  FIRST_SCREEN_STATIC_IMAGES,
  ROUTE_STATIC_IMAGES,
  SECONDARY_STATIC_IMAGES,
  preloadImagesGradually,
  resetResourcePrefetchForTest,
  warmCommonAppResources,
  warmCommonConfigs,
  warmRouteResources
}
