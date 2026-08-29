const { getDeviceLayout } = require('../../utils/layout')
const { submitRewardClaimInfo } = require('../../services/reward-popup')

const PROFILE_STORAGE_KEY = 'daming_user_profile'

const defaultForm = {
  recipientName: '',
  phone: '',
  region: '',
  regionArray: [],
  address: '',
  remark: ''
}

const readProfile = () => {
  try {
    return wx.getStorageSync(PROFILE_STORAGE_KEY) || {}
  } catch (error) {
    return {}
  }
}

const normalizePhone = value => String(value || '').replace(/\D/g, '').slice(0, 11)

Page({
  data: {
    claimId: '',
    statusBarHeight: 44,
    navHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    submitting: false,
    form: { ...defaultForm }
  },

  onLoad(options = {}) {
    const layout = getDeviceLayout()
    const profile = readProfile()
    this.setData({
      claimId: decodeURIComponent(options.claimId || ''),
      statusBarHeight: layout.statusBarHeight,
      navHeight: layout.navHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom,
      form: {
        ...defaultForm,
        recipientName: profile.name || profile.nickname || '',
        phone: /^1\d{10}$/.test(String(profile.phone || '')) ? profile.phone : ''
      }
    })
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

  goBack() {
    wx.navigateBack({
      fail: () => wx.switchTab({ url: '/pages/quiz/quiz' })
    })
  },

  onInput(event) {
    const field = event.currentTarget.dataset.field
    if (!field) return
    const rawValue = event.detail && event.detail.value
    const value = field === 'phone' ? normalizePhone(rawValue) : String(rawValue || '').trimStart()
    this.setData({
      [`form.${field}`]: value
    })
  },

  chooseRegion(event) {
    const regionArray = (event.detail && event.detail.value) || []
    this.setData({
      'form.regionArray': regionArray,
      'form.region': regionArray.join(' ')
    })
  },

  validateForm() {
    const form = this.data.form
    if (!String(form.recipientName || '').trim()) return '请输入收件人姓名'
    if (!/^1\d{10}$/.test(String(form.phone || ''))) return '请输入正确的手机号'
    if (!String(form.region || '').trim()) return '请选择所在地区'
    if (String(form.address || '').trim().length < 5) return '请输入详细收货地址'
    if (!this.data.claimId) return '领取资格不存在，请返回重新领取'
    return ''
  },

  async submitClaim() {
    if (this.data.submitting) return
    const message = this.validateForm()
    if (message) {
      wx.showToast({ title: message, icon: 'none' })
      return
    }

    this.setData({ submitting: true })
    try {
      await submitRewardClaimInfo(this.data.claimId, this.data.form)
      wx.showModal({
        title: '提交成功',
        content: '领取信息已提交，周边将在资格审核通过后尽快寄出。',
        showCancel: false,
        confirmColor: '#a83222',
        success: () => {
          wx.navigateBack({
            fail: () => wx.switchTab({ url: '/pages/quiz/quiz' })
          })
        }
      })
    } catch (error) {
      console.warn('提交周边领取信息失败', error)
      wx.showToast({ title: '提交失败，请稍后再试', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  }
})
