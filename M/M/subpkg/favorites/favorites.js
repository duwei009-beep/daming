const { assetUrl } = require('../../utils/assets')
const { loadMineConfig } = require('../../services/mine-config')

const pageAssets = {
  favoriteSummaryIcon: assetUrl('/assets/images/mine/mine-favorite-summary-icon.png'),
  bottomLotus: assetUrl('/assets/images/mine/favorites-bottom-lotus.png'),
  recordTestIcon: assetUrl('/assets/images/mine/mine-record-test-icon.png'),
  recordHistoryIcon: assetUrl('/assets/images/mine/mine-record-history-icon.png')
}

const mergeListByKey = (baseList, overrideList, key) => {
  if (!Array.isArray(overrideList) || !overrideList.length) return baseList

  const overrideMap = overrideList.reduce((result, item) => {
    if (item && item[key]) result[item[key]] = item
    return result
  }, {})

  return baseList.map(item => ({
    ...item,
    ...(overrideMap[item[key]] || {})
  }))
}

Page({
  data: {
    assets: pageAssets,
    statusBarHeight: 44,
    navHeight: 132,
    managing: false,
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
    favorites: [
      {
        id: 'mamian',
        name: '马面裙',
        image: assetUrl('/assets/images/quiz/result-outfit-mamian.png'),
        imageClass: 'mamian',
        tags: ['明制', '日常穿搭'],
        date: '2024-05-20'
      },
      {
        id: 'bijia',
        name: '比甲',
        image: assetUrl('/assets/images/quiz/result-outfit-bijia.png'),
        imageClass: 'bijia',
        tags: ['宋制', '书香文雅'],
        date: '2024-05-19'
      },
      {
        id: 'yuanling',
        name: '圆领袍',
        image: assetUrl('/assets/images/mine/mine-favorite-yuanling.png'),
        imageClass: 'yuanling',
        tags: ['明制', '优雅气质'],
        date: '2024-05-18'
      }
    ]
  },

  onLoad() {
    let statusBarHeight = 44
    let navHeight = 132

    try {
      const systemInfo = wx.getSystemInfoSync()
      statusBarHeight = systemInfo.statusBarHeight || 44
      navHeight = statusBarHeight + 88
    } catch (error) {
      console.warn('读取设备信息失败，使用默认导航高度', error)
    }

    this.setData({ statusBarHeight, navHeight })
    this.loadBackendConfig()
  },

  async loadBackendConfig() {
    try {
      const config = await loadMineConfig()
      this.setData({
        assets: {
          ...this.data.assets,
          ...(config.pageImages || {})
        },
        favorites: mergeListByKey(this.data.favorites, config.favorites, 'id')
      })
    } catch (error) {
      console.warn('璇诲彇鏀惰棌椤靛悗鍙伴厤缃け璐ワ紝浣跨敤榛樿閰嶇疆', error)
    }
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }
    wx.switchTab({ url: '/pages/mine/mine' })
  },

  toggleManage() {
    this.setData({ managing: !this.data.managing })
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
        this.setData({
          favorites: this.data.favorites.filter((favorite) => favorite.id !== id)
        })
        wx.showToast({ title: '已取消收藏', icon: 'none' })
      }
    })
  },

  goDetail(event) {
    const id = event.currentTarget.dataset.id
    wx.navigateTo({ url: `/subpkg/detail/detail?id=${id}` })
  }
})
