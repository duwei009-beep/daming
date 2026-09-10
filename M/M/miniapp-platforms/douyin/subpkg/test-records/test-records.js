const { assetUrl } = require('../../utils/assets')
const { loadMineConfig } = require('../../services/mine-config')
const { loadQuizConfig } = require('../../services/quiz-config')
const { getDeviceLayout } = require('../../utils/layout')
const {
  clearRemoteTestRecords,
  fetchTestRecords
} = require('../../services/test-record-sync')
const {
  clearTestRecords,
  mergeTestRecords,
  normalizeTestRecord,
  readTestRecords
} = require('../../utils/test-records')
const { getStoredProfile } = require('../../services/auth')

const DEFAULT_ASSETS = {
  pageBg: assetUrl('/assets/images/mine/mine-page-bg.png'),
  recordTestIcon: assetUrl('/assets/images/mine/mine-record-test-icon.png'),
  clearIcon: assetUrl('/assets/images/mine/mine-history-clear-icon.png')
}

const getUserRecordQuery = () => {
  const user = getStoredProfile()
  if (user.id) return { userId: user.id }
  if (user.openid) return { openid: user.openid }
  if (user.phone) return { phone: user.phone }
  return {}
}

Page({
  data: {
    assets: DEFAULT_ASSETS,
    statusBarHeight: 44,
    navHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    total: 0,
    activeTab: 'all',
    records: [],
    filteredRecords: []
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
    this.loadRecords()
  },

  onShow() {
    this.loadRecords()
  },

  async loadBackendConfig() {
    try {
      const config = await loadMineConfig()
      const pageImages = config.pageImages || {}
      this.setData({
        assets: {
          ...this.data.assets,
          pageBg: pageImages.pageBg || this.data.assets.pageBg,
          recordTestIcon: pageImages.recordTestIcon || this.data.assets.recordTestIcon,
          clearIcon: pageImages.testRecordClearIcon || pageImages.historyClearIcon || this.data.assets.clearIcon
        }
      })
    } catch (error) {
      console.warn('读取测试记录页面配置失败，使用默认配置', error)
    }
  },

  async loadRecords() {
    let records = []
    let identityCards = []

    try {
      const quizConfig = await loadQuizConfig()
      identityCards = Array.isArray(quizConfig.identityCards) ? quizConfig.identityCards : []
    } catch (error) {
      console.warn('读取答题身份头像配置失败，使用记录内头像', error)
    }

    try {
      const query = getUserRecordQuery()
      records = Object.keys(query).length ? await fetchTestRecords(query) : []
    } catch (error) {
      console.warn('读取后台测试记录失败，使用本地缓存', error)
      records = readTestRecords()
    }

    if (!records.length) {
      records = readTestRecords()
    }

    const normalizeOptions = { identityCards }
    const normalized = mergeTestRecords(records, normalizeOptions)
      .map(record => normalizeTestRecord(record, normalizeOptions))
      .sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0))

    this.setData({
      records: normalized,
      total: normalized.length
    })
    this.applyFilter()
  },

  applyFilter() {
    const filteredRecords = this.data.activeTab === 'done'
      ? this.data.records.filter(item => item.status === '已完成' || item.status === '有效')
      : this.data.records
    this.setData({ filteredRecords })
  },

  switchRecordTab(event) {
    const tab = event.currentTarget.dataset.tab || 'all'
    this.setData({ activeTab: tab })
    this.applyFilter()
  },

  clearRecords() {
    if (!this.data.total) {
      tt.showToast({ title: '暂无测试记录', icon: 'none' })
      return
    }

    tt.showModal({
      title: '清空记录',
      content: '确定清空全部身份测试记录吗？',
      confirmColor: '#a22a1d',
      success: async (result) => {
        if (!result.confirm) return
        clearTestRecords()
        this.setData({ records: [], filteredRecords: [], total: 0 })

        try {
          const query = getUserRecordQuery()
          if (Object.keys(query).length) await clearRemoteTestRecords(query)
        } catch (error) {
          console.warn('清空后台测试记录失败，仅清空本地记录', error)
        }

        tt.showToast({ title: '已清空', icon: 'none' })
      }
    })
  },

  openResult(event) {
    const type = event.currentTarget.dataset.type
    if (!type) return
    tt.navigateTo({ url: `/subpkg/result/result?type=${type}` })
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      tt.navigateBack()
      return
    }
    tt.switchTab({ url: '/pages/mine/mine' })
  }
})
