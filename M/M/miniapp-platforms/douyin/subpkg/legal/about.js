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
<p>大明衣冠局是一款以明代服饰文化为主题的小程序，致力于用轻松、直观的方式帮助用户认识传统服饰之美。</p>
<h3>我们的内容</h3>
<p>我们提供身份测试、服饰图鉴、服饰详情、收藏与浏览记录等功能，让传统服饰知识更容易被了解和使用。</p>
<hr>
<h3>我们的理念</h3>
<p>尊重历史资料，关注服饰形制与文化语境，在兼顾趣味体验的同时，持续完善内容的准确性与可读性。</p>
<hr>
<h3>联系我们</h3>
<p>如果您对内容有建议、发现资料需要修正，或希望开展合作，欢迎通过小程序中的“意见反馈”或“联系客服”与我们联系。</p>
`.trim()

Page({
  data: {
    assets: DEFAULT_ASSETS,
    statusBarHeight: 44,
    navHeight: 132,
    cardTop: 180,
    viewportHeight: 667,
    safeBottom: 0,
    title: '关于我们',
    updatedAt: '',
    effectiveAt: '',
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
    this.loadAbout()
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
      console.warn('读取关于我们页面背景配置失败，使用默认配置', error)
    }
  },

  async loadAbout() {
    try {
      const config = await loadLegalConfig('about')
      this.setData({
        title: config.title || this.data.title,
        updatedAt: config.updatedAt || '',
        effectiveAt: config.effectiveAt || '',
        contentHtml: config.contentHtml || config.content || this.data.contentHtml,
        assets: {
          ...this.data.assets,
          cardBg: assetUrl(config.cardBgImage || config.cardBackgroundImage || this.data.assets.cardBg)
        }
      })
    } catch (error) {
      console.warn('读取关于我们配置失败，使用默认内容', error)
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
