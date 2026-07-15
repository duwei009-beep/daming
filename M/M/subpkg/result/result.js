const { profiles, resultPage } = require('../../data/quiz')
const { withAssetUrls } = require('../../utils/assets')
const { loadResultConfig } = require('../services/result-config')
const { fetchPosterQrcode } = require('../services/poster-qrcode')
const {
  createEventId,
  createInviteId,
  getClientId,
  trackEvent
} = require('../../services/analytics')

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

  const configuredTagImages = Array.isArray(result.tagImages)
    ? result.tagImages
    : pageConfig.defaultTagImages
  const configuredOutfits = Array.isArray(result.outfits)
    ? result.outfits
    : pageConfig.defaultOutfits

  return withAssetUrls({
    title: result.title || profile.title,
    copy: profile.resultCopy || result.subtitle || '',
    tagImages: Array.isArray(configuredTagImages)
      ? configuredTagImages.filter(Boolean).slice(0, 3)
      : [],
    heroImage: result.heroImage || pageConfig.defaultHeroImage || '',
    characterImage: result.characterImage
      || pageConfig.defaultCharacterImage
      || '',
    shareImage: result.sharePortrait || result.heroImage || '',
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

const getPosterData = (type, backendConfig = {}) => {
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
    type: 'elegant',
    resultTitle: '身份已揭晓',
    identity: getIdentity('elegant'),
    posterData: getPosterData('elegant'),
    showPosterPopup: false,
    ...getResultPageImages()
  },

  onLoad(query) {
    let statusBarHeight = 44
    let navigationHeight = 44

    try {
      const systemInfo = wx.getSystemInfoSync()
      const menuButton = wx.getMenuButtonBoundingClientRect()
      statusBarHeight = systemInfo.statusBarHeight || statusBarHeight
      navigationHeight = menuButton.height
        + (menuButton.top - statusBarHeight) * 2
    } catch (error) {
      console.warn('读取结果页导航尺寸失败，使用默认值', error)
    }

    const type = query.type || wx.getStorageSync('ming_profile_type') || 'elegant'
    this.resultEnteredAt = Date.now()
    this.resultViewId = createEventId('result')

    this.setData({
      statusBarHeight,
      navigationHeight,
      type,
      identity: getIdentity(type),
      posterData: getPosterData(type),
      ...getResultPageImages()
    })

    this.loadBackendResultConfig(type)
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

      this.setData({
        identity: getIdentity(type, backendConfig),
        posterData: getPosterData(type, backendConfig),
        ...getResultPageImages(backendConfig)
      })

      this.loadPosterQrcode(type)
    } catch (error) {
      console.warn('读取结果页后台配置失败，使用本地默认配置', error)
    }
  },

  async loadPosterQrcode(type) {
    const posterData = this.data.posterData
    if (!posterData.qrcodeApi) return

    try {
      const qrcode = await fetchPosterQrcode({
        apiUrl: posterData.qrcodeApi,
        type,
        page: posterData.qrcodePage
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
      trackEvent('poster_save', {
        runId: this.resultViewId,
        entityId: this.data.type
      })
    }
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
