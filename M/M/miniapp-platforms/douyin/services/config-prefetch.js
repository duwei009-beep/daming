const { prefetchCachedConfig } = require('../utils/config-cache')
const { assetUrl } = require('../utils/assets')

const FIRST_SCREEN_STATIC_IMAGES = [
  '/assets/images/quiz/quiz-landing-bg.jpg',
  '/assets/images/quiz/quiz-paper-layer-bg.jpg',
  '/assets/images/quiz/quiz-cta-button.png',
  '/assets/images/quiz/quiz-title-divider.png',
  '/assets/images/quiz/quiz-cta-divider.png',
  '/assets/images/quiz/quiz-audience-icon.png',
  '/assets/images/quiz/quiz-hot-badge.png'
]

const SECONDARY_STATIC_IMAGES = [
  '/assets/images/quiz/quiz-answer-bg.jpg',
  '/assets/images/quiz/quiz-answer-intro-frame.png',
  '/assets/images/quiz/quiz-option-frame-extracted.png',
  '/assets/images/quiz/quiz-selected-icon.png',
  '/assets/images/home/top-bg.jpg',
  '/assets/images/home/recommend-bg.jpg',
  '/assets/images/home/quiz-card-bg.jpg',
  '/assets/images/home/atlas-card-frame.png',
  '/assets/images/mine/mine-page-bg.jpg',
  '/assets/images/mine/mine-section-bg.png',
  '/assets/images/login/login-page-bg.jpg',
  '/assets/images/login/login-phone-button.png'
]

const COMMON_STATIC_IMAGES = [
  ...FIRST_SCREEN_STATIC_IMAGES,
  ...SECONDARY_STATIC_IMAGES
]

const preloadedImages = new Set()
const queuedImages = new Set()
const imagePreloadQueue = []
let imagePreloadRunning = false
let lastConfigWarmAt = 0

const CONFIG_WARM_THROTTLE_MS = 15 * 1000

const safeUrl = value => String(value || '').trim()

const withQueryParam = (url, key, value) => {
  const target = safeUrl(url)
  if (!target) return ''
  const separator = target.indexOf('?') === -1 ? '?' : '&'
  return `${target}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`
}

const preloadImage = src => {
  const url = safeUrl(src)
  if (!url || preloadedImages.has(url)) return
  if (typeof tt === 'undefined' || typeof tt.getImageInfo !== 'function') return

  preloadedImages.add(url)
  tt.getImageInfo({
    src: url,
    fail() {
      // 图片预热失败不影响页面展示，真实渲染时仍会正常尝试加载。
    }
  })
}

const runImagePreloadQueue = () => {
  if (imagePreloadRunning) return
  imagePreloadRunning = true

  const runNext = () => {
    const url = imagePreloadQueue.shift()
    if (!url) {
      imagePreloadRunning = false
      return
    }

    queuedImages.delete(url)
    preloadImage(url)
    if (typeof setTimeout === 'function') {
      setTimeout(runNext, 120)
      return
    }
    runNext()
  }

  runNext()
}

const preloadImagesGradually = (paths = COMMON_STATIC_IMAGES) => {
  paths
    .map(path => safeUrl(assetUrl(path)))
    .filter(Boolean)
    .forEach((url) => {
      if (preloadedImages.has(url) || queuedImages.has(url)) return
      queuedImages.add(url)
      imagePreloadQueue.push(url)
    })

  runImagePreloadQueue()
}

const warmCommonConfigs = globalData => {
  const currentTime = Date.now()
  if (currentTime - lastConfigWarmAt < CONFIG_WARM_THROTTLE_MS) return
  lastConfigWarmAt = currentTime

  const data = globalData || {}
  const jobs = [
    ['quiz-landing-config', data.quizLandingConfigApi || withQueryParam(data.quizConfigApi, 'scope', 'landing'), 0],
    ['atlas-config', data.atlasConfigApi, 180],
    ['mine-config', data.mineConfigApi, 1200],
    ['login-config', data.loginConfigApi, 1550],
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

const warmCommonAppResources = globalData => {
  warmCommonConfigs(globalData)

  if (typeof setTimeout === 'function') {
    setTimeout(() => preloadImagesGradually(FIRST_SCREEN_STATIC_IMAGES), 350)
    setTimeout(() => preloadImagesGradually(SECONDARY_STATIC_IMAGES), 1800)
    return
  }
  preloadImagesGradually()
}

module.exports = {
  COMMON_STATIC_IMAGES,
  FIRST_SCREEN_STATIC_IMAGES,
  SECONDARY_STATIC_IMAGES,
  warmCommonAppResources,
  warmCommonConfigs
}
