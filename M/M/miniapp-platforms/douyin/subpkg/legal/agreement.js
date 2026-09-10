const { assetUrl } = require('../../utils/assets')
const { loadMineConfig } = require('../../services/mine-config')
const { loadLegalConfig } = require('../services/legal-config')
const { getDeviceLayout } = require('../../utils/layout')

const DEFAULT_ASSETS = {
  pageBg: assetUrl('/assets/images/mine/mine-page-bg.png'),
  cardBg: assetUrl('/assets/images/legal/agreement-card-bg.png')
}
const CARD_TOP_OFFSET_RPX = 96

const DEFAULT_CONTENT = `
<p>欢迎您使用本小程序服务！</p>
<p>为保障您的合法权益，请您在使用我们的服务前，仔细阅读并充分理解本《用户协议》。您开始使用本小程序，即表示您已阅读、理解并同意接受本协议的全部条款。</p>
<h3>1. 协议的确认与接受</h3>
<p>1.1 本协议是您与本小程序运营者之间关于您使用本小程序及相关服务所订立的协议。您使用本小程序的行为，即表示您同意并接受本协议的全部条款。</p>
<p>1.2 若您不同意本协议的任何内容，您应立即停止使用本小程序。</p>
<hr>
<h3>2. 服务内容</h3>
<p>2.1 我们为您提供身份测试、结果记录、历史查看、个人信息管理等功能服务，具体功能以小程序实际提供为准。</p>
<p>2.2 我们有权根据业务需要对本服务内容进行变更、升级或终止，相关变更将以公告或通知方式在小程序内公布。</p>
`.trim()

Page({
  data: {
    assets: DEFAULT_ASSETS,
    statusBarHeight: 44,
    navHeight: 132,
    cardTop: 180,
    viewportHeight: 667,
    safeBottom: 0,
    title: '用户协议',
    updatedAt: '2025年06月28日',
    effectiveAt: '2025年06月28日',
    contentHtml: DEFAULT_CONTENT
  },

  onResize() {
    const layout = getDeviceLayout()
    const cardTop = layout.navHeight
      + Math.round((CARD_TOP_OFFSET_RPX * layout.windowWidth) / 750)

    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navHeight: layout.navHeight,
      cardTop,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
  },

  onLoad() {
    const layout = getDeviceLayout()
    const cardTop = layout.navHeight
      + Math.round((CARD_TOP_OFFSET_RPX * layout.windowWidth) / 750)

    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navHeight: layout.navHeight,
      cardTop,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
    this.loadBackendConfig()
    this.loadAgreement()
  },

  async loadBackendConfig() {
    try {
      const config = await loadMineConfig()
      const pageImages = config.pageImages || {}
      this.setData({
        assets: {
          ...this.data.assets,
          pageBg: pageImages.pageBg || this.data.assets.pageBg
        }
      })
    } catch (error) {
      console.warn('读取协议页背景配置失败，使用默认配置', error)
    }
  },

  async loadAgreement() {
    try {
      const config = await loadLegalConfig('agreement')
      this.setData({
        title: config.title || this.data.title,
        updatedAt: config.updatedAt || this.data.updatedAt,
        effectiveAt: config.effectiveAt || this.data.effectiveAt,
        contentHtml: config.contentHtml || config.content || this.data.contentHtml,
        assets: {
          ...this.data.assets,
          cardBg: assetUrl(config.cardBgImage || config.cardBackgroundImage || this.data.assets.cardBg)
        }
      })
    } catch (error) {
      console.warn('读取用户协议配置失败，使用默认协议', error)
    }
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      tt.navigateBack()
      return
    }
    tt.switchTab({ url: '/pages/mine/mine' })
  }
})
