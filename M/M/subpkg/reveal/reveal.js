const { assetUrl } = require('../../utils/assets')
const { getDeviceLayout } = require('../../utils/layout')

const pageAssets = {
  revealBg: assetUrl('/subpkg/assets/images/quiz/quiz-reveal-bg.jpg'),
  tipFrame: assetUrl('/assets/images/quiz/quiz-tip-frame-reference.png'),
  astrolabeDisk: assetUrl('/assets/images/reveal/reveal-astrolabe-disk-v8.png')
}

const MATCHING_DURATION_MS = 2600
const COMPLETE_DURATION_MS = 1100
const FLASH_DURATION_MS = 460
const AUTO_REVEAL_ENABLED = false
const isTruthyFlag = value => ['1', 'true', 'yes'].includes(String(value || '').toLowerCase())

Page({
  data: {
    assets: pageAssets,
    statusBarHeight: 44,
    navigationHeight: 88,
    viewportHeight: 667,
    safeBottom: 0,
    type: 'bright',
    stage: 'matching',
    stageClass: 'is-matching',
    actionClass: 'is-waiting',
    isComplete: false,
    statusText: '身份匹配中',
    mainTitle: '正在根据你的选择匹配大明身份',
    mainSubtitle: '请稍候，你的气质与风华正在汇入大明簿册',
    supportText: '根据八道测试结果，正在整理身份、性格与衣冠线索',
    tipText: '系统正在整理你的答题结果，生成专属身份卡',
    actionText: '请稍候…'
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
    const type = query.type || wx.getStorageSync('ming_profile_type') || 'bright'
    this.previewStay = isTruthyFlag(query.stay || query.hold || query.debug)
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navigationHeight: layout.navigationHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom,
      type
    })

    if (query.stage === 'complete' || isTruthyFlag(query.complete)) {
      this.enterCompleteStage()
      return
    }

    if (this.previewStay) return

    this.completeTimer = setTimeout(() => {
      this.enterCompleteStage()
    }, MATCHING_DURATION_MS)
  },

  onUnload() {
    this.clearResultTimer()
  },

  clearResultTimer() {
    if (this.completeTimer) {
      clearTimeout(this.completeTimer)
      this.completeTimer = null
    }
    if (this.resultTimer) {
      clearTimeout(this.resultTimer)
      this.resultTimer = null
    }
    if (this.flashTimer) {
      clearTimeout(this.flashTimer)
      this.flashTimer = null
    }
  },

  enterCompleteStage() {
    this.completeTimer = null
    this.setData({
      stage: 'complete',
      stageClass: 'is-complete',
      actionClass: 'is-ready',
      isComplete: true,
      statusText: '身份匹配完成',
      mainTitle: '你的大明身份已生成',
      mainSubtitle: '命格已定，身份即将揭晓',
      supportText: '根据八道测试结果，已完成身份、性格与衣冠匹配',
      tipText: '你的答案已写入大明身份卷，即将为你开启专属身份卡',
      actionText: '揭晓我的大明身份'
    })
    if (this.previewStay || !AUTO_REVEAL_ENABLED) return

    this.resultTimer = setTimeout(() => {
      this.revealNow()
    }, COMPLETE_DURATION_MS)
  },

  revealNow() {
    if (!this.data.isComplete || this.data.stage === 'flash') return
    if (this.resultTimer) {
      clearTimeout(this.resultTimer)
      this.resultTimer = null
    }
    const type = this.data.type
    this.setData({
      stage: 'flash',
      stageClass: 'is-flash',
      actionClass: 'is-ready'
    })
    this.flashTimer = setTimeout(() => {
      this.flashTimer = null
      wx.redirectTo({ url: '/subpkg/reveal-complete/reveal-complete?type=' + type })
    }, FLASH_DURATION_MS)
  },

  goBack() {
    this.clearResultTimer()
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
    if (pages.length > 1) {
      wx.navigateBack({
        fail: () => wx.switchTab({ url: '/pages/quiz/quiz' })
      })
      return
    }
    wx.switchTab({ url: '/pages/quiz/quiz' })
  }
})
