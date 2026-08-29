const { assetUrl } = require('../../utils/assets')
const { loadMineConfig } = require('../../services/mine-config')
const { getDeviceLayout } = require('../../utils/layout')
const {
  clearBrowseHistory,
  getBrowseHistoryCount,
  groupBrowseHistory
} = require('../../utils/browse-history')

const DEFAULT_ASSETS = {
  pageBg: assetUrl('/assets/images/mine/mine-page-bg.png'),
  recordHistoryIcon: assetUrl('/assets/images/mine/mine-history-page-icon.png'),
  clearIcon: assetUrl('/assets/images/mine/mine-history-clear-icon.png'),
  bottomLotus: assetUrl('/assets/images/mine/favorites-bottom-lotus.png'),
  tabQuiz: assetUrl('/assets/images/tab-quiz.png'),
  tabAtlas: assetUrl('/assets/images/tab-atlas.png'),
  tabMine: assetUrl('/assets/images/tab-mine-selected.png')
}

Page({
  data: {
    assets: DEFAULT_ASSETS,
    statusBarHeight: 44,
    navHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    total: 0,
    groups: [],
    tabItems: [
      { text: '测试', path: '/pages/quiz/quiz', icon: DEFAULT_ASSETS.tabQuiz },
      { text: '图鉴', path: '/pages/atlas/atlas', icon: DEFAULT_ASSETS.tabAtlas },
      { text: '我的', path: '/pages/mine/mine', icon: DEFAULT_ASSETS.tabMine, active: true }
    ]
  },

  onResize() {
    const layout = getDeviceLayout()
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navHeight: layout.navHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
  },

  onLoad() {
    const layout = getDeviceLayout()
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navHeight: layout.navHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
    this.loadBackendConfig()
  },

  onShow() {
    this.loadHistory()
  },

  async loadBackendConfig() {
    try {
      const config = await loadMineConfig()
      const pageImages = config.pageImages || {}
      this.setData({
        assets: {
          ...this.data.assets,
          pageBg: pageImages.pageBg || this.data.assets.pageBg,
          recordHistoryIcon: pageImages.historyPageIcon || pageImages.recordHistoryIcon || this.data.assets.recordHistoryIcon,
          clearIcon: pageImages.historyClearIcon || this.data.assets.clearIcon,
          bottomLotus: pageImages.bottomLotus || this.data.assets.bottomLotus
        }
      })
    } catch (error) {
      console.warn('读取浏览历史背景配置失败，使用默认配置', error)
    }
  },

  loadHistory() {
    this.setData({
      total: getBrowseHistoryCount(),
      groups: groupBrowseHistory()
    })
  },

  clearHistory() {
    if (!this.data.total) {
      wx.showToast({ title: '暂无浏览记录', icon: 'none' })
      return
    }

    wx.showModal({
      title: '清空记录',
      content: '确定清空全部浏览历史吗？',
      confirmColor: '#a22a1d',
      success: (result) => {
        if (!result.confirm) return
        clearBrowseHistory()
        this.loadHistory()
        wx.showToast({ title: '已清空', icon: 'none' })
      }
    })
  },

  goDetail(event) {
    const id = event.currentTarget.dataset.id
    if (!id) return
    wx.navigateTo({ url: `/subpkg/detail/detail?id=${id}` })
  },

  switchTab(event) {
    const path = event.currentTarget.dataset.path
    if (!path) return
    wx.switchTab({ url: path })
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }
    wx.switchTab({ url: '/pages/mine/mine' })
  }
})
