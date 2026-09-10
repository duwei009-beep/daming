const { assetUrl } = require('../../utils/assets')
const { getDeviceLayout } = require('../../utils/layout')
const { loadQuizConfig } = require('../../services/quiz-config')
const { loadResultConfig } = require('../services/result-config')

const DEFAULT_COMPLETE_PORTRAIT = '/assets/images/reveal/reveal-complete-portrait.png'

const pageAssets = {
  revealBg: assetUrl('/subpkg/assets/images/quiz/quiz-reveal-bg.jpg')
}

const DEFAULT_REVEAL_COMPLETE = {
  statusImage: '/uploads/static/quiz/reveal-complete-status.png',
  portraitImage: DEFAULT_COMPLETE_PORTRAIT,
  tipImage: '/uploads/static/quiz/reveal-complete-tip.png',
  viewButtonImage: '/uploads/static/quiz/reveal-complete-view-button.png',
  portraitMode: 'aspectFill',
  cardVariant: 'is-portrait-card',
  poemText: '八道心迹已入卷\n你的气质与风华\n已在大明簿册中留下印记',
  leftVerseText: '人生如梦\n风华自现',
  rightVerseText: '命由己书\n心向明朝',
  leftSeal: '明',
  rightSeal: '印',
  headingTitle: '你的大明身份已揭晓',
  headingSubtitle: '风的独具 · 气韵天成 · 命格非凡'
}

const resolveRevealAsset = (value, fallback) => {
  const source = typeof value === 'string' && value.trim() ? value.trim() : fallback
  if (typeof source !== 'string') return ''
  return assetUrl(source)
}

const splitLines = value => String(value || '')
  .split(/\r?\n/)
  .map(item => item.trim())
  .filter(Boolean)

const buildVerseItems = value => splitLines(value).reduce((items, group, groupIndex) => {
  group.replace(/\s+/g, '').split('').forEach((char, charIndex) => {
    items.push({
      id: `${groupIndex}-${charIndex}-${char}`,
      text: char,
      gap: groupIndex > 0 && charIndex === 0
    })
  })
  return items
}, [])

const normalizeRevealComplete = (config, identity = {}) => {
  const merged = {
    ...DEFAULT_REVEAL_COMPLETE,
    ...(config || {})
  }
  const poemLines = splitLines(merged.poemText)
  const identityPortrait = String((identity || {}).revealImage || '').trim()

  return {
    ...merged,
    statusImage: resolveRevealAsset(merged.statusImage, DEFAULT_REVEAL_COMPLETE.statusImage),
    portraitImage: resolveRevealAsset(
      identityPortrait || merged.portraitImage,
      DEFAULT_REVEAL_COMPLETE.portraitImage
    ),
    tipImage: resolveRevealAsset(merged.tipImage, DEFAULT_REVEAL_COMPLETE.tipImage),
    viewButtonImage: resolveRevealAsset(merged.viewButtonImage, DEFAULT_REVEAL_COMPLETE.viewButtonImage),
    portraitMode: merged.portraitMode || 'aspectFill',
    cardVariant: merged.cardVariant || 'is-portrait-card',
    poemLines: poemLines.length ? poemLines : splitLines(DEFAULT_REVEAL_COMPLETE.poemText),
    leftVerseItems: buildVerseItems(merged.leftVerseText || DEFAULT_REVEAL_COMPLETE.leftVerseText),
    rightVerseItems: buildVerseItems(merged.rightVerseText || DEFAULT_REVEAL_COMPLETE.rightVerseText),
    leftSeal: String(merged.leftSeal || DEFAULT_REVEAL_COMPLETE.leftSeal).slice(0, 2),
    rightSeal: String(merged.rightSeal || DEFAULT_REVEAL_COMPLETE.rightSeal).slice(0, 2)
  }
}

Page({
  data: {
    assets: pageAssets,
    revealComplete: normalizeRevealComplete(),
    statusBarHeight: 44,
    navigationHeight: 88,
    viewportHeight: 667,
    safeBottom: 0,
    type: 'bright'
  },

  onResize() {
    const layout = getDeviceLayout()
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navigationHeight: layout.navigationHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
  },

  onLoad(query) {
    const layout = getDeviceLayout()
    const params = query || {}
    const type = params.type || tt.getStorageSync('ming_profile_type') || 'bright'
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navigationHeight: layout.navigationHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom,
      type
    })

    this.loadBackendConfig(type)
  },

  async loadBackendConfig(type) {
    try {
      const [backendConfig, quizConfig] = await Promise.all([
        loadResultConfig(type),
        loadQuizConfig()
      ])
      const revealComplete = ((backendConfig.resultPage || {}).revealComplete) || {}
      const identity = ((quizConfig || {}).identityCards || [])
        .find(item => item && item.type === type) || {}
      this.setData({
        revealComplete: normalizeRevealComplete(revealComplete, identity)
      })
    } catch (error) {
      console.warn('读取身份揭晓页后台配置失败，使用本地默认配置', error)
    }
  },

  goBack() {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
    if (pages.length > 1) {
      tt.navigateBack({
        fail: () => tt.switchTab({ url: '/pages/quiz/quiz' })
      })
      return
    }
    tt.switchTab({ url: '/pages/quiz/quiz' })
  },

  viewResult() {
    tt.redirectTo({ url: '/subpkg/result/result?type=' + this.data.type })
  }
})
