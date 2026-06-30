const { assetUrl } = require('../../utils/assets')
const { loadMineConfig } = require('../../services/mine-config')
const { syncUserLogin } = require('../../services/user-sync')

const pageAssets = {
  pageBg: assetUrl('/assets/images/mine/mine-page-bg.png'),
  avatarEdit: assetUrl('/assets/images/mine/mine-avatar-edit-icon.png'),
  identityPillIcon: assetUrl('/assets/images/mine/mine-identity-pill-icon.png'),
  sectionBg: assetUrl('/assets/images/mine/mine-section-bg.png'),
  sectionIcon: assetUrl('/assets/images/mine/mine-section-icon.png'),
  favoriteSummaryIcon: assetUrl('/assets/images/mine/mine-favorite-summary-icon.png')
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
    user: {
      name: '江南小荷',
      avatar: assetUrl('/assets/images/mine/mine-avatar.png'),
      identity: '江南士族小姐',
      favoriteCount: 3
    },
    favorites: [
      {
        id: 'mamian',
        name: '马面裙',
        image: assetUrl('/assets/images/quiz/result-outfit-mamian.png')
      },
      {
        id: 'bijia',
        name: '比甲',
        image: assetUrl('/assets/images/quiz/result-outfit-bijia.png')
      },
      {
        id: 'yuanling',
        name: '圆领袍',
        image: assetUrl('/assets/images/mine/mine-favorite-yuanling.png')
      }
    ],
    records: [
      {
        title: '浏览历史',
        desc: '最近浏览 12 条',
        icon: 'history',
        iconImage: assetUrl('/assets/images/mine/mine-record-history-icon.png'),
        bgClass: 'history-bg',
        background: assetUrl('/assets/images/mine/mine-record-card-bg.png'),
        action: 'history'
      },
      {
        title: '测试记录',
        desc: '已完成 6 次测试',
        icon: 'test',
        iconImage: assetUrl('/assets/images/mine/mine-record-test-icon.png'),
        bgClass: 'test-bg',
        background: assetUrl('/assets/images/mine/mine-test-record-card-bg.png'),
        action: 'quiz'
      }
    ],
    features: [
      { label: '邀请好友', iconImage: assetUrl('/assets/images/mine/mine-feature-invite.png'), action: 'invite' },
      { label: '意见反馈', iconImage: assetUrl('/assets/images/mine/mine-feature-feedback.png'), action: 'feedback' },
      { label: '设置', iconImage: assetUrl('/assets/images/mine/mine-feature-settings.png'), action: 'settings' },
      { label: '关于我们', iconImage: assetUrl('/assets/images/mine/mine-feature-about.png'), action: 'about' },
      { label: '联系客服', iconImage: assetUrl('/assets/images/mine/mine-feature-service.png'), action: 'service' },
      { label: '隐私政策', iconImage: assetUrl('/assets/images/mine/mine-feature-privacy.png'), action: 'privacy' },
      { label: '用户协议', iconImage: assetUrl('/assets/images/mine/mine-feature-agreement.png'), action: 'agreement' }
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

    this.setData({
      statusBarHeight,
      navHeight
    })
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
        user: {
          ...this.data.user,
          ...(config.user || {})
        },
        favorites: mergeListByKey(this.data.favorites, config.favorites, 'id'),
        records: mergeListByKey(this.data.records, config.records, 'action'),
        features: mergeListByKey(this.data.features, config.features, 'action')
      })
      this.syncCurrentUser()
    } catch (error) {
      console.warn('读取个人中心后台配置失败，使用默认配置', error)
      this.syncCurrentUser()
    }
  },

  syncCurrentUser() {
    const user = this.data.user || {}
    const quizRecord = (this.data.records || []).find(item => item.action === 'quiz')
    const quizCountMatch = quizRecord && quizRecord.desc ? String(quizRecord.desc).match(/\d+/) : null

    syncUserLogin({
      id: user.id || 'local-miniapp-user',
      nickname: user.name || user.nickname || '小程序用户',
      avatar: user.avatar || '',
      identity: user.identity || '',
      favoriteCount: Number(user.favoriteCount || 0),
      quizCount: quizCountMatch ? Number(quizCountMatch[0]) : 0,
      source: 'mine-page'
    }).catch(error => {
      console.warn('同步用户信息失败', error)
    })
  },

  onShow() {
    const tabBar = this.getTabBar && this.getTabBar()
    if (tabBar) {
      tabBar.setData({ selected: 2 })
    }
  },

  editProfile() {
    wx.showToast({ title: '个人资料功能建设中', icon: 'none' })
  },

  goFavorites() {
    wx.navigateTo({ url: '/subpkg/favorites/favorites' })
  },

  goDetail(event) {
    const id = event.currentTarget.dataset.id
    wx.navigateTo({ url: `/subpkg/detail/detail?id=${id}` })
  },

  handleRecord(event) {
    const action = event.currentTarget.dataset.action
    if (action === 'quiz') {
      wx.switchTab({ url: '/pages/quiz/quiz' })
      return
    }
    wx.showToast({ title: '浏览历史功能建设中', icon: 'none' })
  },

  handleFeature() {
    wx.showToast({ title: '功能建设中', icon: 'none' })
  }
})
