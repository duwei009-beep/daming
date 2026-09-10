const { getLocalQuizData } = require('../../utils/local-data')
const { withAssetUrls } = require('../../utils/assets')
const { getDeviceLayout } = require('../../utils/layout')
const { loadQuizConfig } = require('../../services/quiz-config')
const { loadResultConfig } = require('../services/result-config')
const { fetchPosterQrcode } = require('../services/poster-qrcode')
const {
  createEventId,
  createInviteId,
  getClientId,
  trackEvent
} = require('../../services/analytics')

const { profiles, resultPage } = getLocalQuizData()
const defaultInviteRewardTip = {
  visible: true,
  title: '邀请好友一起测试',
  text: '好友完成测试后，即有机会获得限量周边',
  note: '数量有限 · 先到先得'
}

const buildInviteRewardTip = (limitedReward = {}) => {
  const enabled = limitedReward.enabled !== false
  const visible = limitedReward.visible !== false
  const totalQuota = Number(limitedReward.totalQuota || 0)
  const remainingCount = Number(limitedReward.remainingCount)
  const hasRemaining = Number.isFinite(remainingCount)
    ? remainingCount > 0
    : totalQuota !== 0

  if (!enabled || !visible || !hasRemaining) {
    return {
      ...defaultInviteRewardTip,
      visible: false
    }
  }

  const unit = limitedReward.unit || '份'
  const remainingText = Number.isFinite(remainingCount) && remainingCount > 0
    ? `剩余 ${remainingCount} ${unit}`
    : (limitedReward.soldOutText || defaultInviteRewardTip.note)

  return {
    visible: true,
    title: '邀请好友一起测试',
    text: '好友完成测试后，即有机会获得限量周边',
    note: remainingText
  }
}

const normalizeInterpretation = value => {
  if (Array.isArray(value)) {
    return value
      .map(item => String(item || '').trim())
      .filter(Boolean)
  }

  return String(value || '')
    .split(/\r?\n/)
    .map(item => item.trim())
    .filter(Boolean)
}

const normalizeTags = value => {
  if (Array.isArray(value)) {
    return value
      .map(item => String(item || '').trim())
      .filter(Boolean)
      .slice(0, 3)
  }

  return String(value || '')
    .split(/[，,\n\r]/)
    .map(item => item.trim())
    .filter(Boolean)
    .slice(0, 3)
}

const getIdentity = (type, backendConfig = {}) => {
  const profile = profiles[type] || profiles.elegant
  const pageConfig = {
    ...resultPage,
    ...(backendConfig.resultPage || {})
  }
  const baseResult = profile.result || {}
  const result = {
    ...baseResult,
    ...(backendConfig.result || {})
  }

  const configuredOutfits = Array.isArray(result.outfits)
    ? result.outfits
    : pageConfig.defaultOutfits

  return withAssetUrls({
    title: result.title || profile.title,
    copy: profile.resultCopy || result.subtitle || '',
    tags: normalizeTags(result.keywords || profile.keywords),
    heroImage: result.heroImage || pageConfig.defaultHeroImage || '',
    characterImage: result.characterImage
      || pageConfig.defaultCharacterImage
      || '',
    shareImage: result.sharePortrait || result.heroImage || '',
    interpretation: normalizeInterpretation(result.interpretation || profile.interpretation),
    outfits: Array.isArray(configuredOutfits)
      ? configuredOutfits
        .map(item => (
          typeof item === 'string'
            ? { image: item }
            : item
        ))
        .filter(item => item && item.image)
        .slice(0, 3)
      : []
  })
}

const getPosterData = (type, backendConfig = {}, limitedReward = {}) => {
  const profile = profiles[type] || profiles.elegant
  const pageConfig = {
    ...resultPage,
    ...(backendConfig.resultPage || {})
  }
  const baseResult = profile.result || {}
  const resultOverride = backendConfig.result || {}
  const result = {
    ...baseResult,
    ...resultOverride
  }
  const configuredPoster = {
    ...(baseResult.poster || {}),
    ...(resultOverride.poster || {})
  }
  const posterDefaults = pageConfig.poster || {}

  return withAssetUrls({
    ...posterDefaults,
    ...configuredPoster,
    identityName: configuredPoster.identityName
      || result.title
      || profile.title
      || '',
    identitySubtitle: configuredPoster.identitySubtitle
      || result.shareSubtitle
      || result.subtitle
      || profile.resultCopy
      || '',
    tags: Array.isArray(configuredPoster.tags)
      ? configuredPoster.tags.filter(Boolean)
      : (Array.isArray(profile.keywords) ? profile.keywords.filter(Boolean) : []),
    characterImage: configuredPoster.characterImage
      || result.characterImage
      || profile.image
      || pageConfig.defaultCharacterImage
      || '',
    identityImage: configuredPoster.identityImage
      || posterDefaults.identityImage
      || '',
    rewardImage: configuredPoster.rewardImage
      || posterDefaults.rewardImage
      || limitedReward.rewardImage
      || '',
    bottomImage: configuredPoster.bottomImage
      || posterDefaults.bottomImage
      || '',
    brandImage: configuredPoster.brandImage
      || posterDefaults.brandImage
      || '',
    posterBg: configuredPoster.posterBg
      || posterDefaults.posterBg
      || result.heroImage
      || pageConfig.defaultHeroImage
      || '',
    qrcode: configuredPoster.qrcode || posterDefaults.qrcode || '',
    qrcodeApi: configuredPoster.qrcodeApi || posterDefaults.qrcodeApi || '',
    qrcodePage: configuredPoster.qrcodePage
      || posterDefaults.qrcodePage
      || 'pages/quiz/quiz'
  })
}

const getResultPageImages = (backendConfig = {}) => {
  const pageConfig = {
    ...resultPage,
    ...(backendConfig.resultPage || {})
  }

  return withAssetUrls({
    backgroundImage: pageConfig.backgroundImage || '',
    identityBadgeImage: pageConfig.identityBadgeImage || '',
    heroFrameImage: pageConfig.heroFrameImage || '',
    interpretationBackgroundImage: pageConfig.interpretationBackgroundImage || '',
    outfitTitleImage: pageConfig.outfitTitleImage || '',
    outfitCardBackgroundImage: pageConfig.outfitCardBackgroundImage || '',
    shareHeadingImage: pageConfig.shareHeadingImage || '',
    retestButtonImage: pageConfig.retestButtonImage || '',
    shareButtonImage: pageConfig.shareButtonImage || ''
  })
}

Page({
  data: {
    statusBarHeight: 44,
    navigationHeight: 44,
    viewportHeight: 667,
    safeBottom: 0,
    type: 'elegant',
    resultTitle: '身份已揭晓',
    identity: getIdentity('elegant'),
    posterData: getPosterData('elegant'),
    inviteRewardTip: defaultInviteRewardTip,
    showPosterPopup: false,
    ...getResultPageImages()
  },

  onResize() {
    const layout = getDeviceLayout()
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navigationHeight: layout.navigationHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
  },

  onLoad(query) {
    const layout = getDeviceLayout()
    const type = query.type || wx.getStorageSync('ming_profile_type') || 'elegant'
    this.resultEnteredAt = Date.now()
    this.resultViewId = createEventId('result')

    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navigationHeight: layout.navigationHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom,
      type,
      identity: getIdentity(type),
      posterData: getPosterData(type),
      ...getResultPageImages()
    })

    this.loadBackendResultConfig(type)
    this.loadInviteRewardTip()
    this.loadPosterQrcode(type)
    trackEvent('result_view', {
      runId: this.resultViewId,
      entityId: type
    })
  },

  onUnload() {
    if (!this.resultEnteredAt) return
    trackEvent('result_leave', {
      runId: this.resultViewId,
      entityId: this.data.type,
      durationMs: Date.now() - this.resultEnteredAt
    })
    this.resultEnteredAt = 0
  },

  async loadBackendResultConfig(type) {
    try {
      const backendConfig = await loadResultConfig(type)
      this.backendResultConfig = backendConfig

      this.setData({
        identity: getIdentity(type, backendConfig),
        posterData: getPosterData(type, backendConfig, this.limitedRewardConfig || {}),
        ...getResultPageImages(backendConfig)
      })

      this.loadPosterQrcode(type)
    } catch (error) {
      console.warn('读取结果页后台配置失败，使用本地默认配置', error)
    }
  },

  async loadInviteRewardTip() {
    try {
      const quizConfig = await loadQuizConfig()
      const limitedReward = (quizConfig || {}).limitedReward || {}
      const posterData = getPosterData(this.data.type, this.backendResultConfig || {}, limitedReward)
      const currentQrcode = this.data.posterData && this.data.posterData.qrcode

      if (currentQrcode) {
        posterData.qrcode = currentQrcode
      }

      this.limitedRewardConfig = limitedReward
      this.setData({
        inviteRewardTip: buildInviteRewardTip(limitedReward),
        posterData
      })
      this.loadPosterQrcode(this.data.type)
    } catch (error) {
      console.warn('读取限量周边配置失败，使用默认邀请提示', error)
    }
  },

  async loadPosterQrcode(type) {
    const posterData = this.data.posterData
    if (!posterData.qrcodeApi) return

    try {
      const qrcode = await fetchPosterQrcode({
        apiUrl: posterData.qrcodeApi,
        type,
        page: posterData.qrcodePage,
        scene: `u=${getClientId()}`,
        fallbackUrl: posterData.qrcode || ''
      })

      this.setData({
        'posterData.qrcode': qrcode
      })
    } catch (error) {
      console.error('获取小程序二维码失败，使用兜底图片', error)
    }
  },

  retest() {
    wx.switchTab({ url: '/pages/quiz/quiz' })
  },

  goBack() {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
    if (pages.length > 1) {
      wx.navigateBack({
        fail: () => wx.switchTab({ url: '/pages/quiz/quiz' })
      })
      return
    }
    wx.switchTab({ url: '/pages/quiz/quiz' })
  },

  openPosterPopup() {
    this.setData({ showPosterPopup: true })
  },

  closePosterPopup() {
    this.setData({ showPosterPopup: false })
  },

  savePoster(event) {
    const tempFilePath = event.detail && event.detail.tempFilePath
    if (tempFilePath) {
      this.posterTempFilePath = tempFilePath
      this.setData({ showPosterPopup: false })
      trackEvent('poster_save', {
        runId: this.resultViewId,
        entityId: this.data.type,
        metadata: {
          source: 'result-poster-save'
        }
      })
    }
  },

  cancelPosterSave() {
    this.setData({ showPosterPopup: false })
  },

  onShareAppMessage() {
    const inviteId = createInviteId()
    const inviterId = getClientId()
    trackEvent('share_click', {
      runId: this.resultViewId,
      entityId: this.data.type,
      inviteId
    })
    trackEvent('invite_share', {
      entityId: this.data.type,
      inviteId,
      inviterId
    })
    const shareConfig = {
      title: `我在大明的身份是${this.data.identity.title}`,
      path: `/subpkg/result/result?type=${encodeURIComponent(this.data.type)}&inviteId=${encodeURIComponent(inviteId)}&inviter=${encodeURIComponent(inviterId)}`
    }

    if (this.data.identity.shareImage) {
      shareConfig.imageUrl = this.data.identity.shareImage
    }

    return shareConfig
  }
})
