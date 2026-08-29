const { assetUrl } = require('../../utils/assets')
const { loadMineConfig } = require('../../services/mine-config')
const { syncUserLogin } = require('../../services/user-sync')
const { getDeviceLayout } = require('../../utils/layout')

const PROFILE_STORAGE_KEY = 'daming_user_profile'

const defaultUser = {
  id: 'local-miniapp-user',
  name: '江南小荷',
  avatar: assetUrl('/assets/images/mine/mine-avatar.png'),
  signature: '',
  phone: '138****5678'
}

const maskPhone = phone => {
  const value = String(phone || '').trim()
  if (!value) return '未绑定'
  if (/^1\d{10}$/.test(value)) return `${value.slice(0, 3)}****${value.slice(-4)}`
  return value
}

Page({
  data: {
    statusBarHeight: 44,
    navHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    pageBg: assetUrl('/assets/images/mine/mine-page-bg.png'),
    settingIcons: {
      avatar: '',
      nickname: '',
      signature: '',
      phone: ''
    },
    user: { ...defaultUser },
    displayPhone: maskPhone(defaultUser.phone)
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
    let backendUser = {}
    let pageBg = this.data.pageBg
    let settingIcons = { ...this.data.settingIcons }

    try {
      const config = await loadMineConfig()
      backendUser = config.user || {}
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

    let storedUser = {}
    try {
      storedUser = wx.getStorageSync(PROFILE_STORAGE_KEY) || {}
    } catch (error) {
      console.warn('读取本地个人资料失败', error)
    }

    const user = {
      ...defaultUser,
      ...backendUser,
      ...storedUser
    }

    this.setData({
      pageBg,
      settingIcons,
      user,
      displayPhone: maskPhone(user.phone)
    })
  },

  goBack() {
    wx.navigateBack({
      fail: () => wx.switchTab({ url: '/pages/mine/mine' })
    })
  },

  chooseAvatar() {
    if (!wx.chooseMedia) {
      wx.showToast({ title: '当前微信版本暂不支持更换头像', icon: 'none' })
      return
    }

    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: result => {
        const file = result.tempFiles && result.tempFiles[0]
        if (!file || !file.tempFilePath) return
        this.updateProfile({ avatar: file.tempFilePath }, '头像已更新')
      }
    })
  },

  editNickname() {
    this.openTextEditor({
      title: '修改昵称',
      field: 'name',
      value: this.data.user.name,
      placeholder: '请输入昵称',
      maxLength: 20
    })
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

  editPhone() {
    wx.showModal({
      title: '绑定手机号',
      editable: true,
      placeholderText: '请输入11位手机号',
      content: /^1\d{10}$/.test(String(this.data.user.phone || '')) ? this.data.user.phone : '',
      success: result => {
        if (!result.confirm) return
        const phone = String(result.content || '').trim()
        if (!/^1\d{10}$/.test(phone)) {
          wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
          return
        }
        this.updateProfile({ phone }, '手机号已更新')
      }
    })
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

  updateProfile(changes, message) {
    const user = {
      ...this.data.user,
      ...changes
    }

    this.setData({
      user,
      displayPhone: maskPhone(user.phone)
    })

    try {
      wx.setStorageSync(PROFILE_STORAGE_KEY, user)
    } catch (error) {
      console.warn('保存个人资料失败', error)
    }

    syncUserLogin({
      id: user.id || defaultUser.id,
      nickname: user.name || '小程序用户',
      avatar: user.avatar || '',
      phone: user.phone || '',
      signature: user.signature || '',
      source: 'settings-page'
    }).catch(error => console.warn('同步个人资料失败', error))

    wx.showToast({ title: message, icon: 'success' })
  },

  logout() {
    wx.showModal({
      title: '退出登录',
      content: '退出后将清除本机保存的个人资料，确认退出吗？',
      confirmColor: '#a76420',
      success: result => {
        if (!result.confirm) return
        try {
          wx.removeStorageSync(PROFILE_STORAGE_KEY)
        } catch (error) {
          console.warn('清除个人资料失败', error)
        }
        this.setData({
          user: { ...defaultUser },
          displayPhone: maskPhone(defaultUser.phone)
        })
        wx.showToast({ title: '已退出登录', icon: 'success' })
      }
    })
  }
})
