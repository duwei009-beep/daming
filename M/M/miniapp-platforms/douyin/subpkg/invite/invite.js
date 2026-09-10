const { assetUrl } = require('../../utils/assets')
const { loadMineConfig } = require('../../services/mine-config')
const {
  createInviteId,
  getClientId,
  trackEvent
} = require('../../services/analytics')
const { fetchPosterQrcode } = require('../services/poster-qrcode')
const { getDeviceLayout } = require('../../utils/layout')

const INVITE_ID_KEY = 'daming_mine_invite_id'
const isCancelSaveError = error => /cancel/i.test(
  String((error && (error.errMsg || error.message)) || error || '')
)

const defaultInvite = {
  title: '邀请好友',
  heroTitle: '邀好友，共探大明风华',
  heroSubtitle: '邀请好友加入，一起解锁更多明制文化内容',
  heroPosterImage: '',
  heroImage: assetUrl('/assets/images/mine/mine-profile-landscape.png'),
  posterBackground: '',
  qrTitle: '邀请好友加入',
  qrLineOne: '好友扫码即可加入',
  qrLineTwo: '一起探索大明风华',
  shareButtonText: '立即邀请',
  shareButtonImage: assetUrl('/subpkg/invite/assets/invite-button-share.png'),
  saveButtonText: '保存海报',
  saveButtonImage: assetUrl('/subpkg/invite/assets/invite-button-save.png'),
  rewardTitle: '邀请有礼',
  recordsTitle: '邀请记录',
  activityTitle: '活动说明',
  qrcodeFallback: assetUrl('/subpkg/assets/images/quiz/result-qr-placeholder.png'),
  rewardSteps: [
    {
      id: 'join',
      title: '好友加入',
      description: '好友扫码加入\n成为新用户',
      iconImage: assetUrl('/assets/images/mine/mine-feature-invite.png')
    },
    {
      id: 'quiz',
      title: '完成测试',
      description: '好友完成测试\n你得积分奖励',
      iconImage: assetUrl('/assets/images/mine/mine-record-test-icon.png')
    },
    {
      id: 'reward',
      title: '解锁奖励',
      description: '好友解锁收藏\n你得珍藏礼物',
      iconImage: assetUrl('/assets/images/mine/mine-favorite-summary-icon.png')
    }
  ],
  activityRules: [
    '通过分享二维码邀请好友，好友扫码加入后即可视为邀请成功。',
    '好友完成测试后，你将获得积分奖励，积分可在活动中兑换好礼。',
    '好友解锁收藏你将获得对应奖励，奖励将自动发放至账户。',
    '本活动最终解释权归本平台所有。'
  ]
}

const mergeSteps = (baseSteps, overrideSteps) => {
  if (!Array.isArray(overrideSteps) || !overrideSteps.length) return baseSteps
  const byId = overrideSteps.reduce((result, item) => {
    if (item && item.id) result[item.id] = item
    return result
  }, {})
  return baseSteps.map(item => ({ ...item, ...(byId[item.id] || {}) }))
}

const request = options => new Promise((resolve, reject) => {
  tt.request({
    ...options,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response.data && response.data.data ? response.data.data : response.data)
        return
      }
      reject(new Error(`请求失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const loadCanvasImage = (canvas, url) => new Promise((resolve, reject) => {
  if (!url) {
    resolve(null)
    return
  }
  const image = canvas.createImage()
  image.onload = () => resolve(image)
  image.onerror = reject
  image.src = url
})

const drawCover = (ctx, image, x, y, width, height) => {
  if (!image) return
  const sourceRatio = image.width / image.height
  const targetRatio = width / height
  let sx = 0
  let sy = 0
  let sw = image.width
  let sh = image.height
  if (sourceRatio > targetRatio) {
    sw = image.height * targetRatio
    sx = (image.width - sw) / 2
  } else {
    sh = image.width / targetRatio
    sy = (image.height - sh) / 2
  }
  ctx.drawImage(image, sx, sy, sw, sh, x, y, width, height)
}

Page({
  data: {
    statusBarHeight: 44,
    navHeight: 132,
    assets: {
      pageBg: assetUrl('/assets/images/mine/mine-page-bg.png'),
      sectionBg: assetUrl('/assets/images/mine/mine-section-bg.png'),
      defaultAvatar: assetUrl('/assets/images/mine/mine-avatar.png')
    },
    invite: defaultInvite,
    inviteId: '',
    qrcode: '',
    qrcodeLoading: true,
    savingPoster: false,
    records: [],
    visibleRecords: [],
    showAllRecords: false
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
    const inviteId = tt.getStorageSync(INVITE_ID_KEY) || createInviteId()
    tt.setStorageSync(INVITE_ID_KEY, inviteId)
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navHeight: layout.navHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom,
      inviteId
    })
    this.loadPage()
  },

  async loadPage() {
    try {
      const config = await loadMineConfig()
      const remoteInvite = config.invite || {}
      this.setData({
        assets: {
          ...this.data.assets,
          ...(config.pageImages || {})
        },
        invite: {
          ...defaultInvite,
          ...remoteInvite,
          rewardSteps: mergeSteps(defaultInvite.rewardSteps, remoteInvite.rewardSteps),
          activityRules: Array.isArray(remoteInvite.activityRules) && remoteInvite.activityRules.length
            ? remoteInvite.activityRules
            : defaultInvite.activityRules
        }
      })
    } catch (error) {
      console.warn('邀请页后台配置加载失败，使用默认配置', error)
    }
    await Promise.allSettled([this.loadQrcode(), this.loadRecords()])
  },

  getApiBase() {
    const app = getApp()
    return app && app.globalData ? (app.globalData.apiBase || '') : ''
  },

  async loadQrcode() {
    const apiBase = this.getApiBase()
    if (!apiBase) {
      this.setData({ qrcodeLoading: false })
      return
    }
    this.setData({ qrcodeLoading: true })
    try {
      const qrcode = await fetchPosterQrcode({
        apiUrl: `${apiBase}/poster-qrcode`,
        page: 'pages/quiz/quiz',
        scene: `i=${this.data.inviteId}`,
        width: 430,
        fallbackUrl: this.data.invite.qrcodeFallback || ''
      })
      this.setData({ qrcode, qrcodeLoading: false })
      trackEvent('invite_share', {
        inviteId: this.data.inviteId,
        metadata: { source: 'invite-qrcode' }
      })
    } catch (error) {
      console.error('生成邀请二维码失败', error)
      this.setData({ qrcodeLoading: false })
    }
  },

  async loadRecords() {
    const apiBase = this.getApiBase()
    if (!apiBase) return
    try {
      const payload = await request({
        url: `${apiBase}/invite-records?inviterId=${encodeURIComponent(getClientId())}`,
        method: 'GET'
      })
      const records = Array.isArray(payload.records) ? payload.records : []
      this.setData({
        records,
        visibleRecords: this.data.showAllRecords ? records : records.slice(0, 3)
      })
    } catch (error) {
      console.warn('加载邀请记录失败', error)
    }
  },

  toggleAllRecords() {
    const showAllRecords = !this.data.showAllRecords
    this.setData({
      showAllRecords,
      visibleRecords: showAllRecords ? this.data.records : this.data.records.slice(0, 3)
    })
  },

  goBack() {
    tt.navigateBack({
      fail: () => tt.switchTab({ url: '/pages/mine/mine' })
    })
  },

  onShareAppMessage() {
    const inviteId = this.data.inviteId
    const inviterId = getClientId()
    trackEvent('invite_share', {
      inviteId,
      inviterId,
      metadata: { source: 'invite-share-button' }
    })
    trackEvent('share_click', {
      inviteId,
      inviterId,
      metadata: { source: 'invite-page' }
    })
    return {
      title: this.data.invite.heroTitle || '邀好友，共探大明风华',
      path: `/pages/quiz/quiz?inviteId=${encodeURIComponent(inviteId)}&inviter=${encodeURIComponent(inviterId)}`,
      imageUrl: this.data.invite.heroPosterImage || this.data.invite.heroImage || ''
    }
  },

  async getPosterCanvas() {
    return new Promise((resolve, reject) => {
      tt.createSelectorQuery()
        .select('#invitePosterCanvas')
        .fields({ node: true, size: true })
        .exec((result) => {
          const item = result && result[0]
          if (!item || !item.node) {
            reject(new Error('海报画布初始化失败'))
            return
          }
          resolve(item.node)
        })
    })
  },

  async renderPoster() {
    const canvas = await this.getPosterCanvas()
    const width = 750
    const height = 1000
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    const [posterBackground, heroImage, qrcode] = await Promise.all([
      loadCanvasImage(canvas, this.data.invite.posterBackground).catch(() => null),
      loadCanvasImage(canvas, this.data.invite.heroImage).catch(() => null),
      loadCanvasImage(canvas, this.data.qrcode)
    ])

    ctx.fillStyle = '#fff4df'
    ctx.fillRect(0, 0, width, height)
    if (posterBackground) {
      drawCover(ctx, posterBackground, 0, 0, width, height)
    } else {
      drawCover(ctx, heroImage, 28, 28, 694, 360)
      ctx.strokeStyle = '#c98f37'
      ctx.lineWidth = 3
      ctx.strokeRect(18, 18, width - 36, height - 36)
    }

    ctx.textAlign = 'center'
    ctx.fillStyle = '#4b2716'
    ctx.font = 'bold 48px serif'
    ctx.fillText(this.data.invite.heroTitle || '邀好友，共探大明风华', width / 2, 438)
    ctx.font = '26px serif'
    ctx.fillText(this.data.invite.qrLineOne || '好友扫码即可加入', width / 2, 482)

    ctx.fillStyle = 'rgba(255, 250, 239, 0.96)'
    ctx.fillRect(230, 520, 290, 290)
    ctx.drawImage(qrcode, 245, 535, 260, 260)

    ctx.fillStyle = '#8e261d'
    ctx.font = 'bold 36px serif'
    ctx.fillText(this.data.invite.qrTitle || '邀请好友加入', width / 2, 866)
    ctx.fillStyle = '#7a5631'
    ctx.font = '24px serif'
    ctx.fillText(this.data.invite.qrLineTwo || '一起探索大明风华', width / 2, 910)

    return new Promise((resolve, reject) => {
      tt.canvasToTempFilePath({
        canvas,
        x: 0,
        y: 0,
        width,
        height,
        destWidth: width * 2,
        destHeight: height * 2,
        fileType: 'png',
        quality: 1,
        success: result => resolve(result.tempFilePath),
        fail: reject
      })
    })
  },

  async savePoster() {
    if (this.data.savingPoster) return
    if (!this.data.qrcode) {
      tt.showToast({ title: '邀请二维码尚未生成', icon: 'none' })
      return
    }
    this.setData({ savingPoster: true })
    try {
      const filePath = await this.renderPoster()
      await new Promise((resolve, reject) => {
        tt.saveImageToPhotosAlbum({ filePath, success: resolve, fail: reject })
      })
      tt.showToast({ title: '海报已保存', icon: 'success' })
    } catch (error) {
      console.error('保存邀请海报失败', error)
      const denied = error && /auth deny|authorize/i.test(error.errMsg || error.message || '')
      if (isCancelSaveError(error)) {
        tt.showToast({ title: '已取消保存', icon: 'none' })
        return
      }
      if (denied) {
        tt.showModal({
          title: '需要相册权限',
          content: '请在设置中允许保存图片到相册。',
          confirmText: '去设置',
          success: result => {
            if (result.confirm) tt.openSetting()
          }
        })
      } else {
        tt.showToast({ title: '海报保存失败，请重试', icon: 'none' })
      }
    } finally {
      this.setData({ savingPoster: false })
    }
  }
})
