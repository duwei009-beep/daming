const { getCostumeById } = require('../../data/costumes')

Page({
  data: {
    costume: null,
    current: 0,
    cards: []
  },

  onLoad(query) {
    const costume = getCostumeById(query.id)
    this.setData({
      costume,
      cards: costume.learnCards || [],
      current: 0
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
