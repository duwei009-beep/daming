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
    isLoggedIn: false,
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
  },

  onShow() {
    return this.loadProfile()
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
      displayPhone: displayPhone(user.phone || user.boundPhone),
      isLoggedIn
    })
  },

  goBack() {
    tt.navigateBack({
      fail: () => tt.switchTab({ url: '/pages/mine/mine' })
    })
  },

  chooseAvatar(event = {}) {
    const detailAvatar = String(((event.detail || {}).avatarUrl) || '').trim()
    if (detailAvatar) {
      this.updateProfile({ avatar: detailAvatar, avatarUrl: detailAvatar, source: 'settings-avatar-auth' }, '头像已更新')
      return
    }

    const handleSuccess = (result = {}) => {
      const tempFiles = Array.isArray(result.tempFiles) ? result.tempFiles : []
      const avatar = String(
        (tempFiles[0] && (tempFiles[0].tempFilePath || tempFiles[0].path))
        || (Array.isArray(result.tempFilePaths) && result.tempFilePaths[0])
        || ''
      ).trim()
      if (!avatar) {
        tt.showToast({ title: '未获取到抖音头像', icon: 'none' })
        return
      }
      this.updateProfile({ avatar, avatarUrl: avatar, source: 'settings-avatar-auth' }, '头像已更新')
    }

    const handleFail = error => {
      const message = String((error && (error.errMsg || error.message)) || error || '')
      if (/cancel/i.test(message)) return
      tt.showToast({ title: '头像选择失败，请重试', icon: 'none' })
    }

    if (typeof tt.chooseMedia === 'function') {
      tt.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
        success: handleSuccess,
        fail: handleFail
      })
      return
    }

    if (typeof tt.chooseImage === 'function') {
      tt.chooseImage({
        count: 1,
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
        success: handleSuccess,
        fail: handleFail
      })
      return
    }

    tt.showToast({ title: '当前抖音版本暂不支持头像选择', icon: 'none' })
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
      tt.showToast({ title: '昵称不能为空', icon: 'none' })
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

  openTextEditor({ title, field, value, placeholder, maxLength, allowEmpty = false }) {
    tt.showModal({
      title,
      editable: true,
      content: String(value || ''),
      placeholderText: placeholder,
      success: result => {
        if (!result.confirm) return
        const nextValue = String(result.content || '').trim().slice(0, maxLength)
        if (!allowEmpty && !nextValue) {
          tt.showToast({ title: `${title.replace('修改', '')}不能为空`, icon: 'none' })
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
    tt.showLoading({ title: '保存中', mask: true })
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
        isLoggedIn: hasWechatPhoneLogin(synced),
        savingProfile: false
      })
      tt.hideLoading()
      tt.showToast({ title: message, icon: 'success' })
    } catch (error) {
      tt.hideLoading()
      console.warn('同步个人资料失败', error)
      const localUser = saveStoredProfile(nextUser)
      this.setData({
        user: localUser,
        displayPhone: displayPhone(localUser.phone || localUser.boundPhone),
        isLoggedIn: hasWechatPhoneLogin(localUser),
        savingProfile: false
      })
      tt.showToast({ title: error.message || '保存失败，请稍后重试', icon: 'none' })
    }
  },

  logout() {
    if (!this.data.isLoggedIn) {
      this.setData({
        user: { ...defaultUser },
        displayPhone: displayPhone(defaultUser.phone),
        isLoggedIn: false,
        savingProfile: false
      })
      return
    }

    tt.showModal({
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
          displayPhone: displayPhone(defaultUser.phone),
          isLoggedIn: false,
          savingProfile: false
        })
        tt.showToast({ title: '已退出登录', icon: 'success' })
      }
    })
  }
})
