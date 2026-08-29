const { loadQuizConfig } = require('../../services/quiz-config')
const { assetUrl } = require('../../utils/assets')
const { getDeviceLayout } = require('../../utils/layout')

const QUIZ_AUTOSTART_KEY = 'ming_quiz_autostart'

const defaultBenefit = {
  enabled: true,
  totalQuota: 200,
  claimedCount: 0,
  remainingCount: 200,
  visible: true,
  title: '限量周边 · 前200名专享',
  highlight: '完成测试即可获得精美周边领取资格',
  remainingLabel: '剩余名额',
  unit: '份',
  soldOutText: '本期福利已领完',
  rewardImage: ''
}

const getBenefitState = (source = {}) => {
  const benefit = { ...defaultBenefit, ...source }
  const totalQuota = Math.max(0, Number(benefit.totalQuota) || 0)
  const claimedCount = Math.min(totalQuota, Math.max(0, Number(benefit.claimedCount) || 0))
  const remainingCount = Math.max(0, Number.isFinite(Number(benefit.remainingCount))
    ? Number(benefit.remainingCount)
    : totalQuota - claimedCount)
  const progressPercent = totalQuota > 0
    ? Math.min(100, Math.max(0, Math.round((claimedCount / totalQuota) * 100)))
    : 100

  return {
    benefit: {
      ...benefit,
      totalQuota,
      claimedCount,
      remainingCount
    },
    progressPercent,
    isAvailable: benefit.enabled !== false && remainingCount > 0
  }
}

Page({
  data: {
    statusBarHeight: 20,
    navHeight: 64,
    viewportHeight: 667,
    safeBottom: 0,
    loading: true,
    assets: {
      benefitFloat: assetUrl('/assets/images/beta-benefit-float.png'),
      testButton: assetUrl('/subpkg/beta-benefit/assets/benefit-test-button.png')
    },
    ...getBenefitState(defaultBenefit)
  },

  onLoad() {
    this.updateLayout()
  },

  onShow() {
    this.loadBenefit()
  },

  onResize() {
    this.updateLayout()
  },

  updateLayout() {
    const layout = getDeviceLayout()
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navHeight: layout.navHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
  },

  async loadBenefit() {
    try {
      const config = await loadQuizConfig()
      this.setData({
        ...getBenefitState(config.limitedReward || {}),
        loading: false
      })
    } catch (error) {
      console.warn('内测福利配置加载失败，使用默认配置', error)
      this.setData({
        ...getBenefitState(this.data.benefit),
        loading: false
      })
    }
  },

  goBack() {
    wx.navigateBack({
      fail: () => wx.switchTab({ url: '/pages/quiz/quiz' })
    })
  },

  goTest() {
    if (!this.data.isAvailable) {
      wx.showToast({ title: this.data.benefit.soldOutText, icon: 'none' })
      return
    }
    wx.setStorageSync(QUIZ_AUTOSTART_KEY, true)
    wx.switchTab({
      url: '/pages/quiz/quiz',
      fail: () => {
        wx.setStorageSync(QUIZ_AUTOSTART_KEY, false)
        wx.showToast({ title: '暂时无法进入测试，请稍后重试', icon: 'none' })
      }
    })
  }
})
