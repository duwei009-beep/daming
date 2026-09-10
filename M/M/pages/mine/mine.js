const { assetUrl } = require('../../utils/assets')
const { getBrowseHistoryCount } = require('../../utils/browse-history')
const { readFavorites, getFavoriteCount } = require('../../utils/favorites')
const { getTestRecordCount, readTestRecords } = require('../../utils/test-records')
const { loadMineConfig } = require('../../services/mine-config')
const { syncUserLogin } = require('../../services/user-sync')
const { getDeviceLayout } = require('../../utils/layout')
const { DEFAULT_AVATAR, getStoredProfile, hasWechatPhoneLogin, maskPhone } = require('../../services/auth')
const { getLocalQuizData } = require('../../utils/local-data')

const { identityCards: defaultIdentityCards, profiles: defaultProfiles } = getLocalQuizData()

const RECORD_ROUTES = {
  identity: { url: '/subpkg/identity-gallery/identity-gallery', title: '身份图鉴' },
  history: { url: '/subpkg/history/history', title: '浏览历史' },
  quiz: { url: '/subpkg/test-records/test-records', title: '身份测试记录' }
}

const FEATURE_ROUTES = {
  invite: { url: '/subpkg/invite/invite', title: '邀请好友' },
  agreement: { url: '/subpkg/legal/agreement', title: '用户协议' },
  privacy: { url: '/subpkg/legal/privacy', title: '隐私政策' },
  about: { url: '/subpkg/legal/about', title: '关于我们' },
  feedback: { url: '/subpkg/feedback/feedback', title: '意见反馈' },
  service: { url: '/subpkg/feedback/feedback', title: '联系客服' },
  settings: { url: '/subpkg/settings/settings', title: '设置' }
}

const pageAssets = {
  pageBg: assetUrl('/assets/images/mine/mine-page-bg.png'),
  defaultAvatar: DEFAULT_AVATAR,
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

const INVALID_RECORD_STATUSES = ['无效', '已删除', '取消']

const cleanText = value => String(value || '').trim()

const emptyPrivateRecords = records => (Array.isArray(records) ? records : []).map(item => ({
  ...item,
  desc: ''
}))

const getIdentityTypeFromRecord = record => cleanText(
  record && (record.identityType || record.type || record.resultType || ((record.result || {}).type))
)

const getRecordTimestamp = record => {
  const candidates = [
    record && record.timestamp,
    record && record.createdAt,
    record && record.finishedAt,
    record && record.completedAt,
    record && record.updatedAt,
    record && record.time
  ]

  for (const value of candidates) {
    if (!value) continue
    if (typeof value === 'number' && Number.isFinite(value)) return value
    const numericValue = Number(value)
    if (Number.isFinite(numericValue) && numericValue > 0) return numericValue
    const parsedTime = new Date(String(value).replace(/-/g, '/')).getTime()
    if (Number.isFinite(parsedTime)) return parsedTime
  }

  return 0
}

const getIdentityNameFromConfig = identityType => {
  const type = cleanText(identityType)
  if (!type) return ''
  const card = (defaultIdentityCards || []).find(item => item && item.type === type)
  const profile = defaultProfiles && defaultProfiles[type]
  return cleanText(
    (card && (card.title || card.name))
    || (profile && ((profile.result || {}).title || profile.title || profile.name))
  )
}

const getIdentityNameFromRecord = record => {
  if (!record) return ''
  const result = record.result || {}
  const directName = cleanText(record.identityName || record.identity || result.title || result.name)
  if (directName) return directName
  const identityType = getIdentityTypeFromRecord(record)
  return getIdentityNameFromConfig(identityType) || identityType
}

const getLatestIdentityName = (records, fallbackType) => {
  const latestRecord = (Array.isArray(records) ? records : [])
    .map((record, index) => ({
      record,
      index,
      timestamp: getRecordTimestamp(record)
    }))
    .filter(item => (
      item.record
      && !INVALID_RECORD_STATUSES.includes(cleanText(item.record.status))
      && (getIdentityTypeFromRecord(item.record) || getIdentityNameFromRecord(item.record))
    ))
    .sort((a, b) => (b.timestamp - a.timestamp) || (a.index - b.index))[0]

  if (latestRecord) return getIdentityNameFromRecord(latestRecord.record) || '暂未获得'
  return getIdentityNameFromConfig(fallbackType) || '暂未获得'
}

Page({
  data: {
    assets: pageAssets,
    statusBarHeight: 44,
    navHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    isLoggedIn: false,
    user: {
      name: '未登录',
      avatar: DEFAULT_AVATAR,
      identity: '',
      favoriteCount: 0
    },
    favorites: [],
    records: [
      {
        title: '身份图鉴',
        desc: '',
        icon: 'identity',
        iconImage: assetUrl('/assets/images/mine/mine-identity-pill-icon.png'),
        bgClass: 'identity-bg',
        background: assetUrl('/assets/images/mine/mine-record-card-bg.png'),
        action: 'identity'
      },
      {
        title: '浏览历史',
        desc: '',
        icon: 'history',
        iconImage: assetUrl('/assets/images/mine/mine-record-history-icon.png'),
        bgClass: 'history-bg',
        background: assetUrl('/assets/images/mine/mine-record-card-bg.png'),
        action: 'history'
      },
      {
        title: '测试记录',
        desc: '',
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

  async loadBackendConfig() {
    try {
      const config = await loadMineConfig()
      this.setData({
        assets: {
          ...this.data.assets,
          ...(config.pageImages || {})
        },
        records: mergeListByKey(this.data.records, config.records, 'action'),
        features: mergeListByKey(this.data.features, config.features, 'action')
      })
      this.refreshPrivateView({ force: true, syncRemote: true })
    } catch (error) {
      console.warn('读取个人中心后台配置失败，使用默认配置', error)
      this.refreshPrivateView({ force: true, syncRemote: true })
    }
  },

  syncCurrentUser() {
    const storedProfile = getStoredProfile()
    if (!hasWechatPhoneLogin(storedProfile)) return
    const user = {
      ...storedProfile,
      ...(this.data.user || {}),
      identity: (this.data.user || {}).identity || storedProfile.identity || ''
    }
    const quizRecord = (this.data.records || []).find(item => item.action === 'quiz')
    const quizCountMatch = quizRecord && quizRecord.desc ? String(quizRecord.desc).match(/\d+/) : null

    syncUserLogin({
      id: user.id || '',
      openid: user.openid || '',
      unionid: user.unionid || '',
      nickname: user.name || user.nickname || '',
      avatar: user.avatar || '',
      phone: user.boundPhone || user.phone || '',
      authSource: user.authSource || '',
      wechatAuthorizedAt: user.wechatAuthorizedAt || '',
      phoneAuthorizedAt: user.phoneAuthorizedAt || '',
      profileCompletedAt: user.profileCompletedAt || '',
      identity: user.identity || '',
      favoriteCount: Number(user.favoriteCount || 0),
      quizCount: quizCountMatch ? Number(quizCountMatch[0]) : getTestRecordCount(),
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
    this.refreshPrivateView()
  },

  getPrivateViewSnapshot() {
    const storedProfile = getStoredProfile()
    const isLoggedIn = hasWechatPhoneLogin(storedProfile)
    if (!isLoggedIn) return 'guest'

    const favorites = readFavorites()
    const testRecords = readTestRecords()
    const currentType = wx.getStorageSync('ming_profile_type') || ''

    return JSON.stringify({
      id: storedProfile.id || '',
      openid: storedProfile.openid || '',
      name: storedProfile.name || storedProfile.nickname || '',
      avatar: storedProfile.avatar || '',
      phone: storedProfile.phone || storedProfile.boundPhone || '',
      favoriteCount: getFavoriteCount(),
      favoriteIds: favorites.map(item => item && item.id).filter(Boolean),
      historyCount: getBrowseHistoryCount(),
      testRecordCount: getTestRecordCount(),
      currentType,
      latestIdentity: getLatestIdentityName(testRecords, currentType)
    })
  },

  refreshPrivateView(options = {}) {
    const snapshot = this.getPrivateViewSnapshot()
    if (!options.force && snapshot === this._privateViewSnapshot) return

    this._privateViewSnapshot = snapshot
    this.applyStoredProfile()
    this.syncFavorites()
    this.updateHistoryCount()
    this.updateTestRecordCount()
    this.updateIdentityCollectionCount()
    if (options.syncRemote) {
      this.syncCurrentUser()
    }
  },

  syncFavorites() {
    if (!hasWechatPhoneLogin(getStoredProfile())) {
      this.setData({
        favorites: [],
        user: {
          ...this.data.user,
          favoriteCount: 0
        }
      })
      return
    }

    const favorites = readFavorites()
    this.setData({
      favorites: favorites.slice(0, 3),
      user: {
        ...this.data.user,
        favoriteCount: getFavoriteCount()
      }
    })
  },

  applyStoredProfile() {
    const storedProfile = getStoredProfile()
    if (!hasWechatPhoneLogin(storedProfile)) {
      this.setData({
        isLoggedIn: false,
        favorites: [],
        records: emptyPrivateRecords(this.data.records),
        user: {
          ...this.data.user,
          id: '',
          openid: '',
          name: '未登录',
          nickname: '未登录',
          avatar: DEFAULT_AVATAR,
          identity: '',
          favoriteCount: 0
        }
      })
      return
    }

    const displayName = storedProfile.name || storedProfile.nickname || maskPhone(storedProfile.phone || storedProfile.boundPhone) || '已登录'
    this.setData({
      isLoggedIn: true,
      user: {
        ...this.data.user,
        ...storedProfile,
        name: displayName,
        nickname: displayName,
        avatar: storedProfile.avatar || DEFAULT_AVATAR
      }
    })
  },

  updateHistoryCount() {
    if (!hasWechatPhoneLogin(getStoredProfile())) {
      const records = (this.data.records || []).map(item => (
        item.action === 'history' ? { ...item, desc: '' } : item
      ))
      this.setData({ records })
      return
    }

    const count = getBrowseHistoryCount()
    const records = (this.data.records || []).map(item => (
      item.action === 'history'
        ? { ...item, desc: `最近浏览 ${count} 条` }
        : item
    ))
    this.setData({ records })
  },

  updateTestRecordCount() {
    if (!hasWechatPhoneLogin(getStoredProfile())) {
      const records = (this.data.records || []).map(item => (
        item.action === 'quiz' ? { ...item, desc: '' } : item
      ))
      this.setData({ records })
      return
    }

    const count = getTestRecordCount()
    const records = (this.data.records || []).map(item => (
      item.action === 'quiz'
        ? { ...item, desc: `已完成 ${count} 次测试` }
        : item
    ))
    this.setData({ records })
  },

  updateIdentityCollectionCount() {
    if (!hasWechatPhoneLogin(getStoredProfile())) {
      const records = (this.data.records || []).map(item => (
        item.action === 'identity' ? { ...item, desc: '' } : item
      ))
      this.setData({
        records,
        user: {
          ...this.data.user,
          identity: ''
        }
      })
      return
    }

    const testRecords = readTestRecords()
    const unlocked = new Set(
      testRecords
        .filter(item => item && !INVALID_RECORD_STATUSES.includes(cleanText(item.status)))
        .map(item => item.identityType || item.type || (item.result || {}).type)
        .filter(Boolean)
    )
    const currentType = wx.getStorageSync('ming_profile_type')
    if (currentType) unlocked.add(currentType)
    const latestIdentity = getLatestIdentityName(testRecords, currentType)
    const records = (this.data.records || []).map(item => (
      item.action === 'identity'
        ? { ...item, desc: `已解锁 ${unlocked.size} 个身份` }
        : item
    ))
    this.setData({
      records,
      user: {
        ...this.data.user,
        identity: latestIdentity
      }
    })
  },

  editProfile() {
    if (!hasWechatPhoneLogin(getStoredProfile())) {
      wx.navigateTo({
        url: `/subpkg/login/login?redirect=${encodeURIComponent('/subpkg/settings/settings')}&from=mine`,
        fail: () => wx.showToast({ title: '请先登录后再编辑资料', icon: 'none' })
      })
      return
    }
    this.navigateToPage(FEATURE_ROUTES.settings)
  },

  navigateToPage(route) {
    if (!route || !route.url) return

    wx.navigateTo({
      url: route.url,
      fail: (error) => {
        const errorMessage = error && error.errMsg ? error.errMsg : '未知错误'
        console.error(`打开${route.title || '页面'}失败`, error)
        wx.showModal({
          title: '页面打开失败',
          content: `${route.title || '该页面'}暂时无法打开，请重新编译小程序后再试。\n${errorMessage}`,
          showCancel: false
        })
      }
    })
  },

  requireLogin(redirect) {
    if (hasWechatPhoneLogin(getStoredProfile())) return false
    wx.navigateTo({
      url: `/subpkg/login/login?redirect=${encodeURIComponent(redirect || '/pages/mine/mine')}&from=mine`,
      fail: () => wx.showToast({ title: '请先登录后查看', icon: 'none' })
    })
    return true
  },

  goFavorites() {
    if (this.requireLogin('/subpkg/favorites/favorites')) return
    this.navigateToPage({ url: '/subpkg/favorites/favorites', title: '我的收藏' })
  },

  goDetail(event) {
    const id = String(event.currentTarget.dataset.id || '').trim()
    this.navigateToPage({
      url: `/subpkg/detail/detail?id=${encodeURIComponent(id)}`,
      title: '图鉴详情'
    })
  },

  handleRecord(event) {
    const action = String(event.currentTarget.dataset.action || '').trim()
    const route = RECORD_ROUTES[action]
    if (route) {
      if (this.requireLogin(route.url)) return
      this.navigateToPage(route)
      return
    }
    wx.showToast({ title: '功能建设中', icon: 'none' })
  },

  handleFeature(event) {
    const action = String(event.currentTarget.dataset.action || '').trim()
    const route = FEATURE_ROUTES[action]
    if (route) {
      this.navigateToPage(route)
      return
    }

    wx.showToast({ title: '功能建设中', icon: 'none' })
  }
})
