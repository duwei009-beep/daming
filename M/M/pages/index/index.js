const { getLocalCostumesData } = require('../../utils/local-data')
const { DEFAULT_BRAND_SUBTITLE, loadAtlasConfig } = require('../../services/atlas-config')
const { assetUrl, withAssetUrls } = require('../../utils/assets')
const { getDeviceLayout } = require('../../utils/layout')

const { costumes: costumeData } = getLocalCostumesData()
const costumes = withAssetUrls(costumeData)
const homeAssets = {
  topBg: assetUrl('/assets/images/home/top-bg.png'),
  recommendBg: assetUrl('/assets/images/home/recommend-bg.png'),
  viewAtlasButton: assetUrl('/assets/images/home/button-view-atlas.png'),
  quizCardBg: assetUrl('/assets/images/home/quiz-card-bg.png'),
  checkinCard: assetUrl('/assets/images/home/checkin-card-full.png')
}

Page({
  data: {
    statusBarHeight: 44,
    viewportHeight: 667,
    safeBottom: 0,
    brandSubtitle: DEFAULT_BRAND_SUBTITLE,
    assets: homeAssets,
    recommended: costumes[0],
    costumes: costumes.slice(0, 4),
    banners: [
      {
        image: assetUrl('/assets/images/home/banner-full.png'),
        target: 'atlas'
      }
    ]
  },

  onResize() {
    const layout = getDeviceLayout()
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
  },

  onLoad() {
    const layout = getDeviceLayout()
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
    this.loadBackendConfig()
  },

  async loadBackendConfig() {
    try {
      const config = await loadAtlasConfig()
      this.setData({
        brandSubtitle: config.brandSubtitle || DEFAULT_BRAND_SUBTITLE
      })
    } catch (error) {
      console.warn('读取首页顶部标语失败，使用默认文案', error)
    }
  },

  onShareAppMessage() {
    return {
      title: `${this.data.brandSubtitle || DEFAULT_BRAND_SUBTITLE}，测测你的大明身份`,
      path: '/pages/quiz/quiz'
    }
  },

  onShareTimeline() {
    return {
      title: `大明衣冠局：${this.data.brandSubtitle || DEFAULT_BRAND_SUBTITLE}`
    }
  },

  goAtlas() {
    wx.switchTab({ url: '/pages/atlas/atlas' })
  },

  goQuiz() {
    wx.switchTab({ url: '/pages/quiz/quiz' })
  },

  goLearn() {
    wx.navigateTo({ url: '/subpkg/learn/learn?id=mamian' })
  },

  goDetail(event) {
    const id = event.currentTarget.dataset.id || 'mamian'
    wx.navigateTo({ url: `/subpkg/detail/detail?id=${id}` })
  },

  handleBanner(event) {
    const target = event.currentTarget.dataset.target
    if (target === 'atlas') {
      this.goAtlas()
      return
    }
    if (target === 'quiz') {
      this.goQuiz()
      return
    }
    this.goLearn()
  }
})
