const { getCostumeById } = require('../../data/costumes')
const { assetUrl, withAssetUrls } = require('../../utils/assets')
const { saveBrowseHistory } = require('../../utils/browse-history')
const { loadDetailConfig } = require('../services/detail-config')
const { createEventId, trackEvent } = require('../../services/analytics')

const BASE_PANEL_HEIGHTS = {
  top: 361,
  info: 254,
  culture: 136.5,
  outfit: 181.6,
  related: 165.4
}

const PANEL_GAP_TOTAL = 40
const BOTTOM_MENU_HEIGHT = 112

const DEFAULT_PAGE_IMAGES = {
  pageBg: assetUrl('/subpkg/assets/images/detail/detail-page-bg.png'),
  topPanelBg: assetUrl('/subpkg/assets/images/detail/detail-top-panel-bg.png'),
  panelNarrowBg: assetUrl('/subpkg/assets/images/detail/detail-panel-narrow-bg.png'),
  panelWideBg: assetUrl('/subpkg/assets/images/detail/detail-panel-wide-bg.png'),
  sectionIcon: assetUrl('/subpkg/assets/images/detail/detail-section-icon.png'),
  culturePanelBg: assetUrl('/subpkg/assets/images/detail/detail-culture-panel-bg.png'),
  outfitPanelBg: assetUrl('/subpkg/assets/images/detail/detail-outfit-panel-bg.png'),
  relatedPanelBg: assetUrl('/subpkg/assets/images/detail/detail-related-panel-bg.png'),
  actionWardrobe: assetUrl('/subpkg/assets/images/detail/detail-action-wardrobe.png'),
  actionFavorite: assetUrl('/subpkg/assets/images/detail/detail-action-favorite.png'),
  actionShare: assetUrl('/subpkg/assets/images/detail/detail-action-share.png'),
  actionRelated: assetUrl('/subpkg/assets/images/detail/detail-action-related.png')
}

const buildPanelLayout = (windowWidth, screenHeight, navHeight, safeBottom) => {
  const pxPerRpx = windowWidth / 750
  const basePanelTotal = Object.values(BASE_PANEL_HEIGHTS)
    .reduce((total, height) => total + height, 0)
  const fixedHeight = (PANEL_GAP_TOTAL + BOTTOM_MENU_HEIGHT) * pxPerRpx + safeBottom
  const availablePanelHeight = Math.max(
    basePanelTotal * pxPerRpx,
    screenHeight - navHeight - fixedHeight
  )
  const scale = availablePanelHeight / (basePanelTotal * pxPerRpx)
  const toScaledPx = height => Number((height * pxPerRpx * scale).toFixed(2))

  return {
    top: toScaledPx(BASE_PANEL_HEIGHTS.top),
    info: toScaledPx(BASE_PANEL_HEIGHTS.info),
    culture: toScaledPx(BASE_PANEL_HEIGHTS.culture),
    outfit: toScaledPx(BASE_PANEL_HEIGHTS.outfit),
    related: toScaledPx(BASE_PANEL_HEIGHTS.related),
    menu: Number((BOTTOM_MENU_HEIGHT * pxPerRpx).toFixed(2))
  }
}

const uniqueImages = (images) => {
  const result = []
  images.forEach((image) => {
    if (image && result.indexOf(image) === -1) {
      result.push(image)
    }
  })
  return result
}

const buildTopSection = (costume, override = {}) => {
  const detail = costume.detail || {}
  const config = {
    ...(detail.topSection || {}),
    ...override
  }
  const configuredImages = Array.isArray(config.images) ? config.images : []
  const fallbackImages = [
    detail.heroImage,
    costume.atlasImage,
    detail.structureImage
  ]
  const images = uniqueImages(configuredImages.length ? configuredImages : fallbackImages)

  return withAssetUrls({
    brandImage: config.brandImage || assetUrl('/subpkg/assets/images/detail/detail-brand-title.png'),
    title: config.title || detail.title || costume.name || '',
    subtitle: config.subtitle || costume.category || '',
    tags: Array.isArray(config.tags) ? config.tags : (detail.chips || costume.tags || []),
    description: config.description || detail.description || costume.slogan || costume.shortIntro || '',
    imageMode: config.imageMode || 'aspectFit',
    images
  })
}

const buildPageImages = (override = {}) => withAssetUrls({
  ...DEFAULT_PAGE_IMAGES,
  ...(override || {})
})

Page({
  data: {
    statusBarHeight: 44,
    navHeight: 88,
    costumeId: '',
    inWardrobe: false,
    favorite: false,
    panelLayout: {
      top: 180.5,
      info: 127,
      culture: 68.25,
      outfit: 90.8,
      related: 82.7,
      menu: 56
    },
    topSection: {
      brandImage: '',
      title: '',
      subtitle: '',
      tags: [],
      description: '',
      imageMode: 'aspectFit',
      images: []
    },
    pageImages: buildPageImages(),
    activeImageIndex: 0,
    activeImage: ''
  },

  onLoad(query) {
    let statusBarHeight = 44
    let navHeight = 88
    let windowWidth = 375
    let screenHeight = 812
    let safeBottom = 0

    try {
      const systemInfo = wx.getSystemInfoSync()
      statusBarHeight = systemInfo.statusBarHeight || 44
      windowWidth = systemInfo.windowWidth || 375
      screenHeight = systemInfo.screenHeight || systemInfo.windowHeight || 812
      safeBottom = systemInfo.safeArea
        ? Math.max(0, screenHeight - systemInfo.safeArea.bottom)
        : 0
      navHeight = statusBarHeight + 44
    } catch (error) {
      console.warn('读取设备状态栏高度失败，使用默认高度', error)
    }

    const costume = getCostumeById(query && query.id)
    const topSection = buildTopSection(costume)
    const panelLayout = buildPanelLayout(windowWidth, screenHeight, navHeight, safeBottom)

    this.setData({
      statusBarHeight,
      navHeight,
      costumeId: costume.id,
      panelLayout,
      topSection,
      activeImageIndex: 0,
      activeImage: topSection.images[0] || ''
    })

    this.detailViewId = createEventId('detail')
    trackEvent('detail_view', {
      runId: this.detailViewId,
      entityId: costume.id
    })

    this.recordBrowseHistory(costume, topSection)
    this.loadBackendTopSection(costume)
  },

  async loadBackendTopSection(costume) {
    try {
      const config = await loadDetailConfig(costume.id)
      const topSectionOverride = config.topSection || {}
      const pageImagesOverride = config.pageImages || {}

      if (
        !Object.keys(topSectionOverride).length
        && !Object.keys(pageImagesOverride).length
      ) {
        return
      }

      const topSection = buildTopSection(costume, topSectionOverride)
      this.setData({
        topSection,
        pageImages: buildPageImages(pageImagesOverride),
        activeImageIndex: 0,
        activeImage: topSection.images[0] || ''
      })
      this.recordBrowseHistory(costume, topSection)
    } catch (error) {
      console.warn('读取图鉴详情后台配置失败，使用本地默认配置', error)
    }
  },

  recordBrowseHistory(costume, topSection = {}) {
    saveBrowseHistory({
      id: costume.id,
      name: topSection.title || costume.name,
      image: (topSection.images || [])[0] || costume.atlasImage,
      category: '服饰',
      dynasty: costume.dynasty || '明制',
      tags: ['服饰', costume.dynasty || '明制']
    })
  },

  switchTopImage(event) {
    const index = Number(event.currentTarget.dataset.index)
    const images = this.data.topSection.images

    if (!Number.isInteger(index) || !images[index]) {
      return
    }

    this.setData({
      activeImageIndex: index,
      activeImage: images[index]
    })
  },

  toggleWardrobe() {
    const inWardrobe = !this.data.inWardrobe
    this.setData({ inWardrobe })
    wx.showToast({
      title: inWardrobe ? '已加入衣柜' : '已移出衣柜',
      icon: 'none'
    })
  },

  toggleFavorite() {
    const favorite = !this.data.favorite
    this.setData({ favorite })
    if (favorite) {
      trackEvent('atlas_favorite_add', {
        runId: this.detailViewId,
        entityId: this.data.costumeId
      })
    }
    wx.showToast({
      title: favorite ? '已收藏图鉴' : '已取消收藏',
      icon: 'none'
    })
  },

  goRelated() {
    wx.switchTab({ url: '/pages/atlas/atlas' })
  },

  onShareAppMessage() {
    const title = this.data.topSection.title || '服饰图鉴'
    const costumeId = this.data.costumeId || 'mamian'

    return {
      title: `${title} - 大明衣冠局`,
      path: `/subpkg/detail/detail?id=${costumeId}`
    }
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }

    wx.switchTab({ url: '/pages/atlas/atlas' })
  }
})
