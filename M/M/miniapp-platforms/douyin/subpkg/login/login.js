const { buildDeviceStyle, getDeviceLayout } = require('../../utils/layout')
const {
  getDouyinUserProfile,
  getStoredProfile,
  syncDouyinUserProfile,
  hasWechatPhoneLogin,
  maskPhone,
  preparePhoneLogin,
  syncWechatProfile
} = require('../../services/auth')
const { loadLoginConfig } = require('../services/login-config')
const { assetUrl } = require('../../utils/assets')
const { commitPendingQuizResult } = require('../../services/pending-quiz-result')

const QUIZ_AUTOSTART_KEY = 'ming_quiz_autostart'
const DEFAULT_REDIRECT = '/pages/quiz/quiz'
const DEFAULT_LOGIN_BACKGROUND = '/uploads/static/assets/images/login/login-page-bg.jpg'
const DEFAULT_LOGIN_BUTTON = '/uploads/static/assets/images/login/login-phone-button.png'
const DEFAULT_LOGIN_LOGO = ''
const TAB_PAGES = ['/pages/quiz/quiz', '/pages/atlas/atlas', '/pages/mine/mine']

const decodeOption = value => {
  try {
    return decodeURIComponent(String(value || ''))
  } catch (error) {
    return String(value || '')
  }
}

const normalizeRedirect = value => {
  const decoded = decodeOption(value).trim()
  if (!decoded) return DEFAULT_REDIRECT
  return decoded.charAt(0) === '/' ? decoded : `/${decoded}`
}

const isTruthy = value => ['1', 'true', 'yes'].includes(String(value || '').toLowerCase())

Page({
  data: {
    statusBarHeight: 44,
    navHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    deviceStyle: '',
    loading: false,
    agreementChecked: true,
    error: '',
    loggedPhone: '',
    assets: {
      backgroundImage: assetUrl(DEFAULT_LOGIN_BACKGROUND),
      buttonImage: assetUrl(DEFAULT_LOGIN_BUTTON),
      logoImage: assetUrl(DEFAULT_LOGIN_LOGO)
    }
  },

  onResize() {
    this.applyLayout()
  },

  onLoad(options = {}) {
    this.redirectUrl = normalizeRedirect(options.redirect)
    this.shouldAutoStart = isTruthy(options.autostart)
    this.shouldBindQuizResult = isTruthy(options.bindQuizResult)
    this.applyLayout()
    this.loadBackendConfig()
    preparePhoneLogin().catch(error => {
      console.warn('预备手机号登录状态失败', error)
    })

    const profile = getStoredProfile()
    if (hasWechatPhoneLogin(profile)) {
      this.setData({ loggedPhone: maskPhone(profile.phone || profile.boundPhone) })
      if (isTruthy(options.autoReturn)) {
        this.returnAfterLogin()
      }
    }
  },

  async loadBackendConfig() {
    try {
      const config = await loadLoginConfig()
      const pageImages = config.pageImages || {}
      this.setData({
        assets: {
          ...this.data.assets,
          backgroundImage: pageImages.backgroundImage || config.backgroundImage || assetUrl(DEFAULT_LOGIN_BACKGROUND),
          buttonImage: pageImages.buttonImage || config.buttonImage || assetUrl(DEFAULT_LOGIN_BUTTON),
          logoImage: pageImages.logoImage || config.logoImage || assetUrl(DEFAULT_LOGIN_LOGO)
        }
      })
    } catch (error) {
      console.warn('读取登录页配置失败', error)
    }
  },

  applyLayout() {
    const layout = getDeviceLayout()
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navHeight: layout.navHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom,
      deviceStyle: buildDeviceStyle(layout)
    })
  },

  async handlePhoneLogin(event) {
    if (this.data.loading) return
    if (!this.data.agreementChecked) {
      this.handleRequireAgreement()
      return
    }

    const detail = event.detail || {}
    const errMsg = String(detail.errMsg || '')

    if (errMsg && !/ok/i.test(errMsg)) {
      if (/not login|invalid session/i.test(errMsg)) {
        preparePhoneLogin({ force: true }).catch(error => {
          console.warn('刷新手机号登录状态失败', error)
        })
        this.setData({ error: '登录状态已刷新，请再次点击手机号登录' })
        return
      }
      this.setData({ error: '需要授权抖音绑定手机号后才能登录' })
      return
    }

    if (!detail.code && !detail.encryptedData) {
      this.setData({ error: '没有获取到手机号授权，请再试一次' })
      return
    }

    const profileRequest = getDouyinUserProfile({ force: true }).catch(error => {
      const profileErrMsg = String((error && (error.errMsg || error.message)) || error || '')
      if (!/auth deny|cancel|privacy permission is not authorized/i.test(profileErrMsg)) {
        console.warn('获取抖音用户资料失败', error)
      }
      return {}
    })

    this.setData({ loading: true, error: '' })
    try {
      const synced = await syncWechatProfile({
        phoneCode: detail.code || '',
        encryptedData: detail.encryptedData || '',
        iv: detail.iv || '',
        requirePhoneAuth: true,
        source: 'login-phone-auth'
      })

      profileRequest
        .then(profile => syncDouyinUserProfile(profile))
        .catch(error => console.warn('同步抖音用户资料失败', error))

      if (!hasWechatPhoneLogin(synced)) {
        throw new Error('登录资料不完整，请重新授权手机号')
      }

      this.setData({
        loading: false,
        loggedPhone: maskPhone(synced.phone || synced.boundPhone)
      })

      if (this.shouldBindQuizResult) {
        try {
          await commitPendingQuizResult(synced)
        } catch (error) {
          console.warn('登录后保存测验身份失败', error)
          this.setData({
            error: error && error.message ? error.message : '身份保存失败，请返回重试',
            loading: false
          })
          tt.showToast({ title: '身份保存失败，请返回重试', icon: 'none' })
          return
        }
      }

      tt.showToast({ title: '登录成功', icon: 'success' })
      setTimeout(() => this.returnAfterLogin(), 420)
    } catch (error) {
      console.warn('手机号一键登录失败', error)
      this.setData({
        loading: false,
        error: error && error.message ? error.message : '登录失败，请稍后重试'
      })
    }
  },

  toggleAgreement() {
    this.setData({
      agreementChecked: !this.data.agreementChecked,
      error: ''
    })
  },

  handleRequireAgreement() {
    this.setData({ error: '请先阅读并同意用户协议与隐私政策' })
    tt.showToast({
      title: '请先勾选协议',
      icon: 'none'
    })
  },

  handleGuestLogin() {
    this.setData({
      loading: false,
      error: ''
    })
    tt.switchTab({
      url: DEFAULT_REDIRECT,
      fail: () => tt.redirectTo({ url: DEFAULT_REDIRECT })
    })
  },

  returnAfterLogin() {
    const url = this.redirectUrl || DEFAULT_REDIRECT
    const pathOnly = url.split('?')[0]
    if (this.shouldAutoStart) {
      tt.setStorageSync(QUIZ_AUTOSTART_KEY, true)
    }

    if (TAB_PAGES.includes(pathOnly)) {
      tt.switchTab({ url: pathOnly })
      return
    }

    tt.redirectTo({
      url,
      fail: () => tt.switchTab({ url: '/pages/quiz/quiz' })
    })
  },

  goBack() {
    tt.navigateBack({
      fail: () => tt.switchTab({ url: '/pages/quiz/quiz' })
    })
  },

  goAgreement() {
    tt.navigateTo({ url: '/subpkg/legal/agreement' })
  },

  goPrivacy() {
    tt.navigateTo({ url: '/subpkg/legal/privacy' })
  }
})
