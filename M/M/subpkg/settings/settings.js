const { assetUrl } = require('../../utils/assets')
const { loadMineConfig } = require('../../services/mine-config')
const { getDeviceLayout } = require('../../utils/layout')
const {
  DEFAULT_AVATAR,
  clearStoredProfile,
  getStoredProfile,
  hasWechatPhoneLogin,
  maskPhone,
  saveStoredProfile,
  syncWechatProfile
} = require('../../services/auth')

const defaultUser = {
  id: '',
  name: '',
  nickname: '',
  avatar: DEFAULT_AVATAR,
  signature: '',
  phone: ''
}

const displayPhone = phone => maskPhone(phone) || '未绑定'

Page({
  data: {
    statusBarHeight: 44,
    navHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    pageBg: assetUrl('/assets/images/mine/mine-page-bg.png'),
    defaultAvatar: DEFAULT_AVATAR,
    settingIcons: {
      avatar: '',
      nickname: '',
      signature: '',
      phone: ''
    },
    user: { ...defaultUser },
    displayPhone: displayPhone(defaultUser.phone),
    savingProfile: false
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
    this.loadProfile()
  },

  async loadProfile() {
    let pageBg = this.data.pageBg
    let settingIcons = { ...this.data.settingIcons }

    try {
      const config = await loadMineConfig()
      const pageImages = config.pageImages || {}
      pageBg = pageImages.pageBg || pageBg
      settingIcons = {
        avatar: pageImages.settingsAvatarIcon || settingIcons.avatar,
        nickname: pageImages.settingsNicknameIcon || settingIcons.nickname,
        signature: pageImages.settingsSignatureIcon || settingIcons.signature,
        phone: pageImages.settingsPhoneIcon || settingIcons.phone
      }
    } catch (error) {
      console.warn('读取个人中心配置失败，使用默认资料', error)
    }

    const storedUser = getStoredProfile()

    const user = {
      ...defaultUser,
      ...storedUser
    }
    const isLoggedIn = hasWechatPhoneLogin(user)
    if (!isLoggedIn) {
      user.name = ''
      user.nickname = ''
    }
    if (!user.nickname) user.nickname = user.name
    if (!user.avatar) user.avatar = DEFAULT_AVATAR

    this.setData({
      pageBg,
      settingIcons,
      user,
      displayPhone: displayPhone(user.phone || user.boundPhone)
    })
  },

  goBack() {
    wx.navigateBack({
      fail: () => wx.switchTab({ url: '/pages/mine/mine' })
    })
  },

  chooseAvatar(event) {
    const avatar = String(((event.detail || {}).avatarUrl) || '').trim()
    if (!avatar) {
      wx.showToast({ title: '未获取到微信头像', icon: 'none' })
      return
    }
    this.updateProfile({ avatar, avatarUrl: avatar, source: 'settings-avatar-auth' }, '头像已更新')
  },

  handleNicknameInput(event) {
    const name = String((event.detail || {}).value || '').trim().slice(0, 20)
    this.setData({
      user: {
        ...this.data.user,
        name,
        nickname: name
      }
    })
  },

  handleNicknameBlur(event) {
    const name = String((event.detail || {}).value || this.data.user.name || '').trim().slice(0, 20)
    if (!name) {
      wx.showToast({ title: '昵称不能为空', icon: 'none' })
      return
    }
    this.updateProfile({ name, nickname: name, source: 'settings-nickname-auth' }, '昵称已更新')
  },

  editSignature() {
    this.openTextEditor({
      title: '修改个性签名',
      field: 'signature',
      value: this.data.user.signature,
      placeholder: '请输入个性签名',
      maxLength: 40,
      allowEmpty: true
    })
  },

  handlePhoneNumber(event) {
    const detail = event.detail || {}
    const errMsg = String(detail.errMsg || '')
    if (errMsg && !/ok/i.test(errMsg)) {
      wx.showToast({ title: '需要授权微信手机号', icon: 'none' })
      return
    }
    if (!detail.code && !detail.encryptedData) {
      wx.showToast({ title: '未获取到手机号授权', icon: 'none' })
      return
    }
    this.updateProfile({
      phoneCode: detail.code || '',
      encryptedData: detail.encryptedData || '',
      iv: detail.iv || '',
      source: 'settings-phone-auth'
    }, '手机号已绑定')
  },

  openTextEditor({ title, field, value, placeholder, maxLength, allowEmpty = false }) {
    wx.showModal({
      title,
      editable: true,
      content: String(value || ''),
      placeholderText: placeholder,
      success: result => {
        if (!result.confirm) return
        const nextValue = String(result.content || '').trim().slice(0, maxLength)
        if (!allowEmpty && !nextValue) {
          wx.showToast({ title: `${title.replace('修改', '')}不能为空`, icon: 'none' })
          return
        }
        this.updateProfile({ [field]: nextValue }, '保存成功')
      }
    })
  },

  async updateProfile(changes, message) {
    if (this.data.savingProfile) return
    const nextUser = {
      ...this.data.user,
      ...changes
    }

    if (nextUser.name && nextUser.avatar && /^1\d{10}$/.test(String(nextUser.phone || ''))) {
      nextUser.profileCompletedAt = nextUser.profileCompletedAt || new Date().toISOString()
    }

    this.setData({ savingProfile: true })
    wx.showLoading({ title: '保存中', mask: true })
    try {
      const nickname = nextUser.name
        ? nextUser.name
        : ''
      const avatar = nextUser.avatar && nextUser.avatar !== DEFAULT_AVATAR
        ? nextUser.avatar
        : ''
      const synced = await syncWechatProfile({
        ...nextUser,
        name: nickname,
        nickname,
        avatar,
        avatarUrl: avatar,
        source: changes.source || 'settings-page'
      })
      this.setData({
        user: {
          ...this.data.user,
          ...synced
        },
        displayPhone: displayPhone(synced.phone || synced.boundPhone),
        savingProfile: false
      })
      wx.hideLoading()
      wx.showToast({ title: message, icon: 'success' })
    } catch (error) {
      wx.hideLoading()
      console.warn('同步个人资料失败', error)
      const localUser = saveStoredProfile(nextUser)
      this.setData({
        user: localUser,
        displayPhone: displayPhone(localUser.phone || localUser.boundPhone),
        savingProfile: false
      })
      wx.showToast({ title: error.message || '保存失败，请稍后重试', icon: 'none' })
    }
  },

  logout() {
    wx.showModal({
      title: '退出登录',
      content: '退出后将清除本机保存的个人资料，确认退出吗？',
      confirmColor: '#a76420',
      success: result => {
        if (!result.confirm) return
        try {
          clearStoredProfile()
        } catch (error) {
          console.warn('清除个人资料失败', error)
        }
        this.setData({
          user: { ...defaultUser },
          displayPhone: displayPhone(defaultUser.phone)
        })
        wx.showToast({ title: '已退出登录', icon: 'success' })
      }
    })
  }
})
