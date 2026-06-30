const { costumes } = require('../../data/costumes')

Page({
  data: {
    statusBarHeight: 44,
    recommended: costumes[0],
    costumes: costumes.slice(0, 4),
    banners: [
      {
        image: '/assets/images/home/banner-full.png',
        target: 'atlas'
      }
    ]
  },

  onLoad() {
    const systemInfo = wx.getSystemInfoSync()
    this.setData({
      statusBarHeight: systemInfo.statusBarHeight || 44
    })
  },

  onShareAppMessage() {
    return {
      title: '3 分钟看懂明朝服饰，测测你的大明身份',
      path: '/pages/index/index'
    }
  },

  onShareTimeline() {
    return {
      title: '大明衣冠局：3 分钟看懂明朝服饰'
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
