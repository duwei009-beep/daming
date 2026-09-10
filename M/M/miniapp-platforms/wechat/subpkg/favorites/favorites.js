const { assetUrl } = require('../../utils/assets')
const { readFavorites, removeFavorite: deleteFavorite } = require('../../utils/favorites')
const { loadMineConfig } = require('../../services/mine-config')
const { getDeviceLayout } = require('../../utils/layout')

const pageAssets = {
  favoriteSummaryIcon: assetUrl('/assets/images/mine/mine-favorite-summary-icon.png'),
  cardFrame: assetUrl('/assets/images/favorites/favorites-card-frame.png'),
  removeButton: assetUrl('/assets/images/favorites/favorites-remove-button.png'),
  matchButton: assetUrl('/assets/images/favorites/favorites-match-button.png'),
  bottomLotus: assetUrl('/assets/images/mine/favorites-bottom-lotus.png'),
  recordTestIcon: assetUrl('/assets/images/mine/mine-record-test-icon.png'),
  recordHistoryIcon: assetUrl('/assets/images/mine/mine-record-history-icon.png')
}

Page({
  data: {
    assets: pageAssets,
    statusBarHeight: 44,
    navHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    tabs: [
      {
        label: '服饰',
        icon: assetUrl('/assets/images/mine/mine-favorite-summary-icon.png'),
        iconClass: 'garment'
      },
      {
        label: '测试记录',
        icon: assetUrl('/assets/images/mine/mine-feature-agreement.png'),
        iconClass: 'test'
      },
      {
        label: '浏览历史',
        icon: assetUrl('/assets/images/mine/mine-record-history-icon.png'),
        iconClass: 'history'
      }
    ],
    favorites: []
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
    this.syncFavorites()
  },

  onShow() {
    this.syncFavorites()
  },

  async loadBackendConfig() {
    try {
      const config = await loadMineConfig()
      this.setData({
        assets: {
          ...this.data.assets,
          ...(config.pageImages || {})
        }
      })
      this.syncFavorites()
    } catch (error) {
      console.warn('读取收藏页后台配置失败，使用默认配置', error)
      this.syncFavorites()
    }
  },

  syncFavorites() {
    this.setData({
      favorites: readFavorites()
    })
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }
    wx.switchTab({ url: '/pages/mine/mine' })
  },

  removeFavorite(event) {
    const id = event.currentTarget.dataset.id
    const item = this.data.favorites.find((favorite) => favorite.id === id)
    if (!item) return

    wx.showModal({
      title: '取消收藏',
      content: `确定取消收藏“${item.name}”吗？`,
      confirmColor: '#a22a1d',
      success: (result) => {
        if (!result.confirm) return
        deleteFavorite(id)
        this.syncFavorites()
        wx.showToast({ title: '已取消收藏', icon: 'none' })
      }
    })
  },

  goDetail(event) {
    const id = event.currentTarget.dataset.id
    wx.navigateTo({ url: `/subpkg/detail/detail?id=${encodeURIComponent(id)}` })
  }
})
