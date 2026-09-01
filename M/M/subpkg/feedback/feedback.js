const { assetUrl } = require('../../utils/assets')
const { loadMineConfig } = require('../../services/mine-config')
const { submitFeedback, uploadFeedbackImage } = require('./feedback-service')
const { getDeviceLayout } = require('../../utils/layout')
const { getStoredProfile } = require('../../services/auth')

const FEEDBACK_TYPES = ['功能异常', '体验建议', '内容纠错', '界面问题', '其他']

Page({
  data: {
    statusBarHeight: 44,
    navHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    assets: {
      pageBg: assetUrl('/assets/images/mine/mine-page-bg.png'),
      sectionIcon: assetUrl('/assets/images/mine/mine-section-icon.png'),
      submitButton: assetUrl('/subpkg/feedback/assets/submit-feedback-button-transparent.png')
    },
    user: {
      id: '',
      name: '',
      phone: '',
      openid: ''
    },
    feedbackTypes: FEEDBACK_TYPES,
    selectedType: FEEDBACK_TYPES[0],
    content: '',
    contentFocused: false,
    contact: '',
    contactFocused: false,
    screenshots: [],
    submitting: false
  },

  onResize() {
    const layout = getDeviceLayout()
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navHeight: layout.navHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom,
      user: {
        ...this.data.user,
        ...getStoredProfile()
      }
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
      const pageImages = config.pageImages || {}
      this.setData({
        assets: {
          ...this.data.assets,
          pageBg: pageImages.pageBg || this.data.assets.pageBg,
          sectionIcon: pageImages.sectionIcon || this.data.assets.sectionIcon
        },
        user: {
          ...this.data.user,
          ...getStoredProfile()
        }
      })
    } catch (error) {
      console.warn('读取意见反馈页面配置失败，使用默认配置', error)
    }
  },

  selectType(event) {
    this.setData({ selectedType: event.currentTarget.dataset.type })
  },

  handleContentInput(event) {
    this.setData({ content: event.detail.value })
  },

  handleContentFocus() {
    this.setData({ contentFocused: true })
  },

  handleContentBlur() {
    this.setData({ contentFocused: false })
  },

  handleContactInput(event) {
    this.setData({ contact: event.detail.value })
  },

  handleContactFocus() {
    this.setData({ contactFocused: true })
  },

  handleContactBlur() {
    this.setData({ contactFocused: false })
  },

  chooseScreenshots() {
    const remaining = 3 - this.data.screenshots.length
    if (remaining <= 0) return
    wx.chooseMedia({
      count: remaining,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (result) => {
        const next = (result.tempFiles || []).map(item => ({
          path: item.tempFilePath,
          size: Number(item.size || 0)
        }))
        this.setData({ screenshots: [...this.data.screenshots, ...next].slice(0, 3) })
      }
    })
  },

  removeScreenshot(event) {
    const index = Number(event.currentTarget.dataset.index)
    this.setData({ screenshots: this.data.screenshots.filter((_, itemIndex) => itemIndex !== index) })
  },

  async handleSubmit() {
    const content = String(this.data.content || '').trim()
    if (!content) {
      wx.showToast({ title: '请填写反馈内容', icon: 'none' })
      return
    }
    if (this.data.submitting) return

    this.setData({ submitting: true })
    wx.showLoading({ title: '正在提交', mask: true })
    try {
      const images = await Promise.all(
        this.data.screenshots.map(async (item, index) => {
          const uploaded = await uploadFeedbackImage(item.path, index)
          return uploaded.url || uploaded.path
        })
      )
      const user = this.data.user || {}
      await submitFeedback({
        userId: user.id || '',
        openid: user.openid || '',
        nickname: user.name || user.nickname || '微信用户',
        phone: user.boundPhone || user.phone || '',
        type: this.data.selectedType,
        content,
        contact: String(this.data.contact || '').trim(),
        images,
        source: 'miniapp-feedback'
      })
      wx.hideLoading()
      wx.showModal({
        title: '提交成功',
        content: '感谢你的反馈，我们会认真查看并尽快处理。',
        showCancel: false,
        success: () => this.goBack()
      })
    } catch (error) {
      wx.hideLoading()
      wx.showToast({ title: error.message || '提交失败，请稍后重试', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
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
