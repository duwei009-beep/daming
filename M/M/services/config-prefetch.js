const { prefetchCachedConfig } = require('../utils/config-cache')
const { assetUrl } = require('../utils/assets')

const COMMON_STATIC_IMAGES = [
  '/assets/images/quiz/quiz-landing-bg.jpg',
  '/assets/images/quiz/quiz-paper-layer-bg.jpg',
  '/assets/images/quiz/quiz-audience-icon.png',
  '/assets/images/quiz/quiz-hot-badge.png',
  '/assets/images/home/top-bg.jpg',
  '/assets/images/home/recommend-bg.jpg',
  '/assets/images/home/quiz-card-bg.jpg',
  '/assets/images/mine/mine-page-bg.jpg',
  '/assets/images/login/login-page-bg.jpg',
  '/assets/images/login/login-phone-button.png'
]

const preloadedImages = new Set()
let imagePreloadCursor = 0
let imagePreloadRunning = false
let lastConfigWarmAt = 0

const CONFIG_WARM_THROTTLE_MS = 15 * 1000

const safeUrl = value => String(value || '').trim()

const preloadImage = src => {
  const url = safeUrl(src)
  if (!url || preloadedImages.has(url)) return
  if (typeof wx === 'undefined' || typeof wx.getImageInfo !== 'function') return

  preloadedImages.add(url)
  wx.getImageInfo({
    src: url,
    fail() {
      // 图片预热失败不影响页面展示，真实渲染时仍会正常尝试加载。
    }
  })
}

const preloadImagesGradually = (paths = COMMON_STATIC_IMAGES) => {
  if (imagePreloadRunning) return
  imagePreloadRunning = true

  const runNext = () => {
    const path = paths[imagePreloadCursor]
    imagePreloadCursor += 1
    if (!path) {
      imagePreloadRunning = false
      imagePreloadCursor = 0
      return
    }

    preloadImage(assetUrl(path))
    if (typeof setTimeout === 'function') {
      setTimeout(runNext, 120)
      return
    }
    runNext()
  }

  runNext()
}

const warmCommonConfigs = globalData => {
  const currentTime = Date.now()
  if (currentTime - lastConfigWarmAt < CONFIG_WARM_THROTTLE_MS) return
  lastConfigWarmAt = currentTime

  const data = globalData || {}
  const jobs = [
    ['quiz-config', data.quizConfigApi],
    ['atlas-config', data.atlasConfigApi],
    ['mine-config', data.mineConfigApi],
    ['login-config', data.loginConfigApi]
  ]

  jobs.forEach(([cacheKey, url], index) => {
    if (!url) return

    const start = () => {
      prefetchCachedConfig({
        cacheKey,
        url,
        timeoutMs: 2500,
        onError: error => console.warn('预热页面配置失败', { cacheKey, error })
      })
    }

    if (index === 0 || typeof setTimeout !== 'function') {
      start()
      return
    }

    setTimeout(start, 500 + (index * 350))
  })
}

const warmCommonAppResources = globalData => {
  warmCommonConfigs(globalData)

  if (typeof setTimeout === 'function') {
    setTimeout(() => preloadImagesGradually(), 350)
    return
  }
  preloadImagesGradually()
}

module.exports = {
  COMMON_STATIC_IMAGES,
  warmCommonAppResources,
  warmCommonConfigs
}
