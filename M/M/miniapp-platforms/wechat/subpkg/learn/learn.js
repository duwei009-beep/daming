const { getLocalCostumeById } = require('../../utils/local-data')
const { getDeviceLayout } = require('../../utils/layout')

Page({
  data: {
    costume: null,
    current: 0,
    cards: [],
    viewportHeight: 667,
    safeBottom: 0
  },

  onResize() {
    const layout = getDeviceLayout()
    this.setData({
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
  },

  onLoad(query) {
    const layout = getDeviceLayout()
    const costume = getLocalCostumeById(query.id)
    this.setData({
      costume,
      cards: costume.learnCards || [],
      current: 0,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
  },

  nextCard() {
    const next = this.data.current + 1
    if (next >= this.data.cards.length) {
      wx.setStorageSync('ming_last_learned', this.data.costume.id)
      wx.showToast({ title: '已看懂', icon: 'success' })
      return
    }
    this.setData({ current: next })
  },

  prevCard() {
    if (this.data.current === 0) return
    this.setData({ current: this.data.current - 1 })
  },

  goQuiz() {
    wx.switchTab({ url: '/pages/quiz/quiz' })
  },

  goResult() {
    wx.navigateTo({ url: '/subpkg/result/result?type=bright' })
  }
})
