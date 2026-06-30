const { assetUrl } = require('../../utils/assets')

const pageAssets = {
  revealBg: assetUrl('/subpkg/assets/images/quiz/quiz-reveal-bg.jpg'),
  tipFrame: assetUrl('/assets/images/quiz/quiz-tip-frame-reference.png')
}

Page({
  data: {
    assets: pageAssets,
    statusBarHeight: 44,
    navigationHeight: 88,
    type: 'bright'
  },

  onLoad(query) {
    let statusBarHeight = 44
    let navigationHeight = 88

    try {
      const systemInfo = wx.getSystemInfoSync()
      statusBarHeight = systemInfo.statusBarHeight || statusBarHeight
      const menuButton = wx.getMenuButtonBoundingClientRect
        ? wx.getMenuButtonBoundingClientRect()
        : null

      if (menuButton && menuButton.height) {
        navigationHeight = menuButton.height + (menuButton.top - statusBarHeight) * 2
      }
    } catch (error) {
      console.warn('读取身份揭晓页导航尺寸失败，使用默认值', error)
    }

    const type = query.type || wx.getStorageSync('ming_profile_type') || 'bright'
    this.setData({ statusBarHeight, navigationHeight, type })
    this.resultTimer = setTimeout(() => {
      wx.redirectTo({ url: '/subpkg/reveal-complete/reveal-complete?type=' + type })
    }, 3200)
  },

  onUnload() {
    this.clearResultTimer()
  },

  clearResultTimer() {
    if (!this.resultTimer) return
    clearTimeout(this.resultTimer)
    this.resultTimer = null
  },

  goBack() {
    this.clearResultTimer()
    wx.navigateBack()
  }
})
