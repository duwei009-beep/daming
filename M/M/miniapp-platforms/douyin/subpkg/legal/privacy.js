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
<p>我们非常重视您的个人信息与隐私保护。为了帮助您了解我们如何收集、使用、存储、共享和保护您的个人信息，请您在使用本小程序前仔细阅读本《隐私协议》。</p>
<h3>1. 信息收集范围</h3>
<p>1.1 为实现身份测试、结果记录、收藏、浏览历史和个人中心等功能，我们可能会收集您的抖音授权信息、使用记录、测试结果、收藏记录及必要的设备和日志信息。</p>
<p>1.2 如涉及手机号绑定、客服沟通等功能，我们仅会在您主动授权或填写后收集相关信息。</p>
<hr>
<h3>2. 信息使用目的</h3>
<p>2.1 我们会将收集的信息用于提供、维护和优化小程序服务，包括生成身份测试结果、保存历史记录、同步收藏内容和改善用户体验。</p>
<p>2.2 未经您的同意，我们不会将您的个人信息用于本协议未载明的其他用途。</p>
<hr>
<h3>3. 信息存储与保护</h3>
<p>3.1 我们会在实现服务目的所必需的期限内保存您的信息，并采取合理的安全措施保护数据安全。</p>
<p>3.2 如您清除记录、取消授权或依法要求删除相关信息，我们将根据法律法规和产品能力进行处理。</p>
<hr>
<h3>4. 信息共享</h3>
<p>4.1 除法律法规要求、获得您的明确同意或为实现必要服务功能外，我们不会向第三方共享、转让或公开披露您的个人信息。</p>
<p>4.2 如使用云存储、统计分析等基础服务，我们会要求相关服务提供方遵守数据安全与隐私保护要求。</p>
<hr>
<h3>5. 您的权利</h3>
<p>5.1 您可以在小程序内查看、管理、清除部分使用记录，也可以通过客服渠道联系我们处理个人信息相关请求。</p>
`.trim()

Page({
  data: {
    assets: DEFAULT_ASSETS,
    statusBarHeight: 44,
    navHeight: 132,
    cardTop: 180,
    viewportHeight: 667,
    safeBottom: 0,
    title: '隐私协议',
    updatedAt: '2025年06月28日',
    effectiveAt: '2025年06月28日',
    contentHtml: DEFAULT_CONTENT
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
    this.loadPrivacy()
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
      console.warn('读取隐私页背景配置失败，使用默认配置', error)
    }
  },

  async loadPrivacy() {
    try {
      const config = await loadLegalConfig('privacy')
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
      console.warn('读取隐私协议配置失败，使用默认协议', error)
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
