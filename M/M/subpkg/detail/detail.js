const { getLocalCostumeById } = require('../../utils/local-data')
const { assetUrl, withAssetUrls } = require('../../utils/assets')
const { saveBrowseHistory } = require('../../utils/browse-history')
const { isFavorite, saveFavorite, removeFavorite } = require('../../utils/favorites')
const { loadDetailConfig } = require('../services/detail-config')
const { createEventId, trackEvent } = require('../../services/analytics')
const { getDeviceLayout } = require('../../utils/layout')
const { loadTryOnConfig, createTryOn, getTryOn, deleteTryOn } = require('../services/tryon')

const DEFAULT_PAGE_IMAGES = {
  pageBg: assetUrl('/subpkg/assets/images/detail/detail-page-bg-v2.jpg'),
  topFrameBg: assetUrl('/subpkg/assets/images/detail/detail-top-frame-bg.jpg'),
  panelFrameBg: assetUrl('/subpkg/assets/images/detail/detail-panel-frame.png'),
  wearerTitle: assetUrl('/subpkg/assets/images/detail/detail-title-wearer.png'),
  sceneTitle: assetUrl('/subpkg/assets/images/detail/detail-title-scene.png'),
  structureTitle: assetUrl('/subpkg/assets/images/detail/detail-title-structure.png'),
  favoriteButton: assetUrl('/subpkg/assets/images/detail/detail-action-favorite-red.png'),
  shareButton: assetUrl('/subpkg/assets/images/detail/detail-action-share-v2.png'),
  periodIcon: assetUrl('/subpkg/assets/images/detail/icons/detail-icon-period.png'),
  identityIcon: assetUrl('/subpkg/assets/images/detail/icons/detail-icon-identity.png'),
  sceneIcon: assetUrl('/subpkg/assets/images/detail/icons/detail-icon-scene.png'),
  wearerIcon: assetUrl('/subpkg/assets/images/detail/icons/detail-icon-wearer.png'),
  whenWearIcon: assetUrl('/subpkg/assets/images/detail/icons/detail-icon-when-wear.png'),
  wearerCardBg: assetUrl('/subpkg/assets/images/detail/detail-usage-wearer-bg.png'),
  whenWearCardBg: assetUrl('/subpkg/assets/images/detail/detail-usage-when-wear-bg.png')
}

const DEFAULT_BADGES = [
  { icon: '◎', label: '数字复原' },
  { icon: '盾', label: 'A级依据' },
  { icon: '冠', label: '明制服饰' }
]

const DEFAULT_STRUCTURE_NAMES = [
  '翟冠',
  '翟衣',
  '中单',
  '下裳',
  '大带',
  '玉佩',
  '蔽膝',
  '绣鞋'
]

const DEFAULT_EFFECT_LABELS = [
  '正面全身',
  '背面',
  '局部纹样',
  '冠饰细节',
  '试穿效果 / 侧面',
  '内里与层次结构',
  '结构参考 / 局部细节'
]

const DEFAULT_EVIDENCE_CARDS = [
  {
    icon: '册',
    title: '制度文献',
    text: '以礼制文献与服饰制度为主，校验名称、等级与使用场景。'
  },
  {
    icon: '画',
    title: '画像资料',
    text: '参考明代相关绘画、礼仪图像与人物形制记录。'
  },
  {
    icon: '物',
    title: '实物参考',
    text: '结合出土织物、传世服饰与考古结构资料交叉比对。'
  },
  {
    icon: '注',
    title: '说明',
    text: '当前复原以公开资料为依据，后续可在后台补充更完整溯源。'
  }
]

const cleanText = value => {
  if (value === undefined || value === null) return ''
  if (Array.isArray(value)) return value.filter(Boolean).join('、')
  return String(value).trim()
}

const hasOwn = (object, key) => (
  object
  && typeof object === 'object'
  && Object.prototype.hasOwnProperty.call(object, key)
)

const hasAnyOwn = (object, keys = []) => keys.some(key => hasOwn(object, key))

const ensureArray = value => {
  if (!value) return []
  return Array.isArray(value) ? value.filter(Boolean) : [value]
}

const uniqueImages = images => {
  const result = []
  ensureArray(images).forEach(image => {
    if (image && result.indexOf(image) === -1) {
      result.push(image)
    }
  })
  return result
}

const findMetaValue = (metaRows, labels) => {
  const rows = ensureArray(metaRows)
  const keys = ensureArray(labels)
  const matched = rows.find(row => {
    const label = cleanText(row && row.label)
    return keys.some(key => label.indexOf(key) !== -1 || key.indexOf(label) !== -1)
  })
  return cleanText(matched && matched.value)
}

const buildTopSection = (costume, override = {}) => {
  const detail = costume.detail || {}
  const config = {
    ...(detail.topSection || {}),
    ...(override || {})
  }
  const configuredImages = ensureArray(config.images)
  const images = uniqueImages(hasOwn(override, 'images') ? configuredImages : [
    config.heroImage,
    detail.heroImage,
    costume.atlasImage,
    detail.structureImage,
    ...(ensureArray(detail.images))
  ])

  return withAssetUrls({
    title: hasOwn(override, 'title')
      ? cleanText(override.title)
      : cleanText(config.title || detail.title || costume.name),
    subtitle: hasOwn(override, 'subtitle')
      ? cleanText(override.subtitle)
      : cleanText(config.subtitle || costume.category || costume.dynasty),
    tags: hasOwn(override, 'tags')
      ? ensureArray(override.tags).map(cleanText).filter(Boolean)
      : ensureArray(detail.chips || costume.tags).map(cleanText),
    description: hasOwn(override, 'description')
      ? cleanText(override.description)
      : cleanText(config.description || detail.description || costume.slogan || costume.shortIntro),
    imageMode: cleanText(config.imageMode) || 'aspectFit',
    images
  })
}

const buildPageImages = (override = {}) => {
  const cleanOverride = Object.keys(override || {}).reduce((result, key) => {
    const value = cleanText(override[key])
    if (value) {
      result[key] = value
    }
    return result
  }, {})

  return withAssetUrls({
    ...DEFAULT_PAGE_IMAGES,
    ...cleanOverride
  })
}

const normalizeBadge = item => {
  if (typeof item === 'string') {
    return { icon: '◆', label: item }
  }

  return {
    icon: cleanText(item && item.icon) || '◆',
    label: cleanText(item && item.label)
  }
}

const buildBadges = (costume, topSection, config = {}) => {
  const detail = costume.detail || {}
  const configured = ensureArray(config.badges || detail.badges)
    .map(normalizeBadge)
    .filter(item => item.label)

  if (configured.length) return configured

  const badges = DEFAULT_BADGES.map(item => ({ ...item }))
  badges[2].label = topSection.tags[0] || costume.category || badges[2].label
  return badges
}

const normalizeInfoRow = item => {
  if (!item) return null
  if (Array.isArray(item)) {
    return {
      icon: '•',
      label: cleanText(item[0]),
      value: cleanText(item[1])
    }
  }

  return {
    icon: cleanText(item.icon) || '•',
    label: cleanText(item.label),
    value: cleanText(item.value)
  }
}

const buildBasicInfo = (costume, topSection, config = {}) => {
  const detail = costume.detail || {}
  const configured = ensureArray(config.basicInfo || detail.basicInfo)
    .map(normalizeInfoRow)
    .filter(item => item && item.label && item.value)

  if (Array.isArray(config.basicInfo)) return configured
  if (configured.length) return configured
  if (costume.isBackendOnly) return []

  const meta = ensureArray(detail.meta)
  const partNames = ensureArray(config.structureParts || detail.structureParts || costume.parts)
    .map(item => cleanText(item && item.name ? item.name : item))
    .filter(Boolean)

  return [
    {
      icon: '历',
      label: '所属时期',
      value: findMetaValue(meta, ['所属时期', '流行时期', '朝代']) || costume.dynasty || '明代'
    },
    {
      icon: '身',
      label: '适用身份',
      value: findMetaValue(meta, ['适用身份', '身份']) || costume.category || '明代人物'
    },
    {
      icon: '宫',
      label: '使用场景',
      value: findMetaValue(meta, ['使用场景', '场景']) || '日常、礼仪与人物穿搭参考'
    },
    {
      icon: '冠',
      label: '服饰等级',
      value: cleanText(config.level || detail.level || topSection.tags[1] || costume.category || '图鉴服饰')
    },
    {
      icon: '组',
      label: '主要组成',
      value: cleanText(config.composition || detail.composition || partNames.join('、') || topSection.tags.join('、'))
    }
  ].filter(item => item.value)
}

const normalizeStructurePart = (item, index, fallbackImages = []) => {
  const name = cleanText(item && item.name ? item.name : item)
  if (!name) return null

  return withAssetUrls({
    name,
    text: cleanText(item && item.text),
    icon: cleanText(item && item.icon) || name.slice(0, 1),
    image: cleanText(item && item.image)
      || fallbackImages[index % Math.max(fallbackImages.length, 1)]
      || '',
    index
  })
}

const buildStructureParts = (costume, config = {}, fallbackImages = []) => {
  const configured = ensureArray(config.structureParts)
    .map((item, index) => normalizeStructurePart(item, index, fallbackImages))
    .filter(Boolean)

  return configured
}

const getInfoValue = (rows, labels, fallback = '') => {
  const matched = ensureArray(rows).find(row => {
    const label = cleanText(row && row.label)
    return ensureArray(labels).some(key => label.indexOf(key) !== -1)
  })
  return cleanText(matched && matched.value) || fallback
}

const buildDisplayInfo = (basicInfo, topSection, structureParts, options = {}) => {
  const fallback = options.strict ? '' : null

  return {
    period: getInfoValue(basicInfo, ['时期', '朝代'], fallback === null ? '明代' : fallback),
    identity: getInfoValue(basicInfo, ['身份'], fallback === null ? topSection.subtitle || '明代人物' : fallback),
    scene: getInfoValue(basicInfo, ['场景'], fallback === null ? '日常、礼仪' : fallback),
    composition: getInfoValue(
      basicInfo,
      ['组成'],
      fallback === null
        ? ensureArray(structureParts).map(item => item.name).filter(Boolean).join('、')
        : fallback
    )
  }
}

const buildSceneText = (displayInfo, config = {}) => cleanText(
  config.sceneText
  || config.whenText
  || config.sceneDescription
  || ''
) || `${displayInfo.scene}等场合穿着，体现服饰形制、身份秩序与礼仪之美。`

const buildDetailInfoCards = (displayInfo, pageImages = {}) => [
  {
    icon: '历',
    iconImage: pageImages.periodIcon,
    label: '时期',
    value: displayInfo.period
  },
  {
    icon: '身',
    iconImage: pageImages.identityIcon,
    label: '身份',
    value: displayInfo.identity
  },
  {
    icon: '宫',
    iconImage: pageImages.sceneIcon,
    label: '场景',
    value: displayInfo.scene
  }
].filter(item => item.value)

const buildSceneItems = sceneText => {
  const labels = cleanText(sceneText)
    .split(/[、，,。；;\/]/)
    .map(item => item.trim())
    .filter(Boolean)
    .slice(0, 4)

  const fallback = ['日常', '朝会', '祭祀', '重大礼仪']
  const result = labels.length ? labels : fallback
  return result.map((label, index) => ({
    label,
    icon: ['门', '朝', '礼', '典'][index] || '礼'
  }))
}

const normalizeSceneItem = (item, index) => {
  if (typeof item === 'string') {
    return {
      label: cleanText(item),
      icon: ['门', '朝', '礼', '典'][index] || '礼'
    }
  }

  return {
    label: cleanText(item && item.label),
    icon: cleanText(item && item.icon) || ['门', '朝', '礼', '典'][index] || '礼'
  }
}

const normalizeGalleryItem = (item, index, fallbackImages) => {
  if (typeof item === 'string') {
    return withAssetUrls({
      label: DEFAULT_EFFECT_LABELS[index] || `复原图 ${index + 1}`,
      image: item,
      wide: index >= 4
    })
  }

  return withAssetUrls({
    label: cleanText(item && item.label) || DEFAULT_EFFECT_LABELS[index] || `复原图 ${index + 1}`,
    image: cleanText(item && item.image) || fallbackImages[index % Math.max(fallbackImages.length, 1)] || '',
    mode: cleanText(item && item.mode) || 'aspectFill',
    wide: Boolean(item && item.wide) || index >= 4
  })
}

const buildEffectGallery = (costume, topSection, config = {}) => {
  const detail = costume.detail || {}
  const fallbackImages = uniqueImages([
    ...(topSection.images || []),
    detail.heroImage,
    costume.atlasImage,
    detail.structureImage
  ])
  const configured = ensureArray(config.effectGallery || detail.effectGallery)

  if (Array.isArray(config.effectGallery)) {
    return configured
      .map((item, index) => normalizeGalleryItem(item, index, fallbackImages))
      .filter(item => item.label || item.image)
  }

  if (configured.length) {
    return configured
      .map((item, index) => normalizeGalleryItem(item, index, fallbackImages))
      .filter(item => item.label || item.image)
  }

  return DEFAULT_EFFECT_LABELS.map((label, index) => withAssetUrls({
    label,
    image: fallbackImages[index % Math.max(fallbackImages.length, 1)] || '',
    mode: 'aspectFill',
    wide: index >= 4
  }))
}

const normalizeEvidenceCard = (item, index) => {
  if (typeof item === 'string') {
    const fallback = DEFAULT_EVIDENCE_CARDS[index] || DEFAULT_EVIDENCE_CARDS[0]
    return {
      icon: fallback.icon,
      title: fallback.title,
      text: item
    }
  }

  const fallback = DEFAULT_EVIDENCE_CARDS[index] || DEFAULT_EVIDENCE_CARDS[0]
  return {
    icon: cleanText(item && item.icon) || fallback.icon,
    title: cleanText(item && item.title) || fallback.title,
    text: cleanText(item && item.text) || fallback.text
  }
}

const buildEvidenceCards = (costume, config = {}) => {
  const detail = costume.detail || {}
  const configured = ensureArray(config.evidenceCards || detail.evidenceCards)

  if (configured.length) {
    return configured.map(normalizeEvidenceCard).filter(item => item.title && item.text)
  }

  const learnCards = ensureArray(costume.learnCards || detail.learnCards)
  if (learnCards.length) {
    return DEFAULT_EVIDENCE_CARDS.map((item, index) => ({
      ...item,
      text: cleanText(learnCards[index]) || item.text
    }))
  }

  return DEFAULT_EVIDENCE_CARDS
}

const buildDetailView = (costume, config = {}) => {
  const topSection = buildTopSection(costume, config.topSection || {})
  const structureParts = buildStructureParts(costume, config, topSection.images || [])
  const gallery = buildEffectGallery(costume, topSection, config)
  const basicInfo = buildBasicInfo(costume, topSection, { ...config, structureParts })
  const strictBackendConfig = costume.isBackendOnly || Array.isArray(config.basicInfo)
  const displayInfo = buildDisplayInfo(basicInfo, topSection, structureParts, {
    strict: strictBackendConfig
  })
  const pageImages = buildPageImages(config.pageImages || {})
  const detailInfoCards = buildDetailInfoCards(displayInfo, pageImages)
  const heroImage = hasOwn(config, 'heroImage')
    ? cleanText(config.heroImage)
    : (
        (topSection.images && topSection.images[0])
        || assetUrl(cleanText(costume.atlasImage))
        || (gallery[0] && gallery[0].image)
        || ''
      )
  const wearerText = hasOwn(config, 'wearerText')
    ? cleanText(config.wearerText)
    : (
        costume.isBackendOnly
          ? ''
          : `${displayInfo.identity}可在${displayInfo.scene}等场合穿着，体现服饰形制与礼仪秩序。`
      )
  const sceneText = hasAnyOwn(config, ['sceneText', 'whenText', 'sceneDescription'])
    ? cleanText(config.sceneText || config.whenText || config.sceneDescription || '')
    : (costume.isBackendOnly ? '' : buildSceneText(displayInfo, config))

  return {
    pageImages,
    topSection,
    heroImage,
    badges: buildBadges(costume, topSection, config),
    basicInfo,
    displayInfo,
    detailInfoCards,
    periodBadge: cleanText(config.periodBadge) || displayInfo.period,
    wearerInitial: displayInfo.identity.slice(0, 1) || '人',
    portraitCaption: cleanText(config.portraitCaption) || '服饰复原正面图',
    wearerText,
    sceneText,
    sceneItems: ensureArray(config.sceneItems).length
      ? ensureArray(config.sceneItems).map(normalizeSceneItem).filter(item => item.label)
      : (strictBackendConfig && !displayInfo.scene ? [] : buildSceneItems(displayInfo.scene)),
    structureParts,
    effectGallery: gallery,
    evidenceCards: buildEvidenceCards(costume, config),
    verticalLabel: cleanText(config.verticalLabel) || '复原效果图',
    sealText: cleanText(config.sealText) || '图鉴',
    primaryActionText: cleanText(config.primaryActionText) || '查看完整溯源',
    secondaryActionText: cleanText(config.secondaryActionText) || '收藏图鉴'
  }
}

const resolveDetailCostume = rawId => {
  const requestedId = cleanText(rawId) || 'mamian'
  const costume = getLocalCostumeById(requestedId)
  if (costume && costume.id === requestedId) return costume

  return {
    id: requestedId,
    name: '',
    dynasty: '',
    category: '',
    atlasImage: '',
    visualClass: '',
    slogan: '',
    shortIntro: '',
    tags: [],
    detail: {},
    parts: [],
    learnCards: [],
    isBackendOnly: true
  }
}

Page({
  data: {
    statusBarHeight: 44,
    navHeight: 88,
    viewportHeight: 667,
    safeBottom: 0,
    costumeId: '',
    inWardrobe: false,
    favorite: false,
    topSection: {
      title: '',
      subtitle: '',
      tags: [],
      description: '',
      imageMode: 'aspectFit',
      images: []
    },
    pageImages: buildPageImages(),
    heroImage: '',
    badges: [],
    basicInfo: [],
    detailInfoCards: [],
    displayInfo: {
      period: '',
      identity: '',
      scene: '',
      composition: ''
    },
    periodBadge: '',
    wearerText: '',
    sceneText: '',
    wearerInitial: '人',
    portraitCaption: '服饰复原正面图',
    sceneItems: [],
    structureParts: [],
    effectGallery: [],
    evidenceCards: [],
    verticalLabel: '复原效果图',
    sealText: '图鉴',
    primaryActionText: '查看完整溯源',
    secondaryActionText: '收藏图鉴',
    tryOnOpen: false,
    tryOnEnabled: false,
    tryOnConfigLoading: false,
    tryOnPhoto: '',
    tryOnConsent: false,
    tryOnBusy: false,
    tryOnStatus: '',
    tryOnMessage: '',
    tryOnError: '',
    tryOnResult: '',
    tryOnSaving: false,
    tryOnComparing: false
  },

  onHide() {
    this.tryOnHidden = true
    clearTimeout(this.tryOnTimer)
  },

  onShow() {
    this.tryOnHidden = false
    this.tryOnDisposed = false
    if (this.tryOnJob && this.data.tryOnBusy) this.pollTryOn()
  },

  onUnload() {
    this.tryOnDisposed = true
    clearTimeout(this.tryOnTimer)
  },

  async openTryOn() {
    this.setData({ tryOnOpen: true, tryOnConfigLoading: true, tryOnError: '' })
    if (this.tryOnJob && this.data.tryOnBusy) this.pollTryOn()
    try {
      const config = await loadTryOnConfig(this.data.costumeId)
      if (!this.tryOnDisposed) this.setData({ tryOnEnabled: config.enabled === true, tryOnMessage: config.message || '' })
    } catch (error) {
      if (!this.tryOnDisposed) this.setData({ tryOnEnabled: false, tryOnMessage: '试穿服务暂不可用，请稍后再试' })
    } finally {
      if (!this.tryOnDisposed) this.setData({ tryOnConfigLoading: false })
    }
  },

  closeTryOn() {
    this.setData({ tryOnOpen: false })
  },

  stopTryOnTap() {},

  chooseTryOnPhoto() {
    if (this.data.tryOnBusy) return
    wx.chooseImage({
      count: 1, sizeType: ['compressed'], sourceType: ['album', 'camera'],
      success: result => {
        const filePath = (result.tempFilePaths || [])[0]
        if (!filePath) return
        wx.getImageInfo({
          src: filePath,
          success: async info => {
            if (info.width <= 512 || info.height <= 512) {
              this.setData({ tryOnError: '照片太小，请选择清晰的正面单人照' })
              return
            }
            if (this.tryOnJob) {
              try { await deleteTryOn(this.tryOnJob) } catch (error) {
                this.setData({ tryOnError: '上一张试穿图未删除，请稍后重试' })
                return
              }
            }
            this.tryOnJob = null
            this.setData({ tryOnPhoto: filePath, tryOnResult: '', tryOnConsent: false, tryOnComparing: false, tryOnError: '', tryOnStatus: '' })
          },
          fail: () => this.setData({ tryOnError: '照片无法读取，请重新选择' })
        })
      },
      fail: error => {
        if (!/cancel/i.test(error.errMsg || '')) this.setData({ tryOnError: '无法打开相册，请检查相册或相机权限' })
      }
    })
  },

  toggleTryOnConsent() {
    if (!this.data.tryOnBusy) this.setData({ tryOnConsent: !this.data.tryOnConsent })
  },

  async generateTryOn() {
    if (this.data.tryOnBusy || !this.data.tryOnEnabled) return
    if (!this.data.tryOnPhoto) { this.chooseTryOnPhoto(); return }
    if (!this.data.tryOnConsent) { this.setData({ tryOnError: '请先确认照片使用授权' }); return }
    this.setData({ tryOnBusy: true, tryOnError: '', tryOnStatus: '照片上传中' })
    try {
      if (this.tryOnJob) await deleteTryOn(this.tryOnJob)
      this.tryOnJob = await createTryOn({ costumeId: this.data.costumeId, photoPath: this.data.tryOnPhoto, consent: true })
      if (this.tryOnDisposed) return
      this.tryOnStartedAt = Date.now()
      this.setData({ tryOnResult: '', tryOnStatus: '正在为你试穿' })
      this.pollTryOn()
    } catch (error) {
      if (!this.tryOnDisposed) this.setData({ tryOnBusy: false, tryOnError: error.message || '试穿提交失败，请重试', tryOnStatus: '' })
    }
  },

  async pollTryOn() {
    clearTimeout(this.tryOnTimer)
    if (!this.tryOnJob || this.tryOnDisposed || this.tryOnHidden || this.tryOnPolling) return
    this.tryOnPolling = true
    try {
      const result = await getTryOn(this.tryOnJob)
      if (this.tryOnDisposed) return
      if (result.status === 'succeeded') {
        this.setData({ tryOnBusy: false, tryOnResult: result.resultUrl, tryOnStatus: '', tryOnError: '' })
        return
      }
      if (['failed', 'expired'].includes(result.status)) throw new Error(result.error || '试穿失败，请重新生成')
      this.setData({ tryOnStatus: result.status === 'queued' ? '正在排队，请稍候' : '正在为你试穿' })
    } catch (error) {
      this.setData({ tryOnBusy: false, tryOnError: error.message || '无法查询试穿进度', tryOnStatus: '' })
      return
    } finally { this.tryOnPolling = false }
    if (Date.now() - (this.tryOnStartedAt || Date.now()) > 10 * 60 * 1000) {
      this.setData({ tryOnBusy: false, tryOnError: '生成等待较久，请点击查询结果', tryOnStatus: '' })
      return
    }
    if (!this.tryOnHidden) this.tryOnTimer = setTimeout(() => this.pollTryOn(), 3000)
  },

  checkTryOnResult() {
    if (this.tryOnJob) {
      this.tryOnStartedAt = Date.now()
      this.setData({ tryOnBusy: true, tryOnError: '' })
      this.pollTryOn()
    }
  },

  toggleTryOnCompare() {
    this.setData({ tryOnComparing: !this.data.tryOnComparing })
  },

  previewTryOn() {
    if (this.data.tryOnResult) wx.previewImage({ current: this.data.tryOnResult, urls: [this.data.tryOnResult] })
  },

  async deleteTryOnResult() {
    if (this.data.tryOnBusy) return
    try {
      if (this.tryOnJob) await deleteTryOn(this.tryOnJob)
      this.tryOnJob = null
      this.setData({ tryOnPhoto: '', tryOnResult: '', tryOnConsent: false, tryOnComparing: false, tryOnError: '' })
    } catch (error) { this.setData({ tryOnError: '删除失败，请稍后重试' }) }
  },

  async saveTryOnResult() {
    if (!this.tryOnJob || this.data.tryOnSaving) return
    this.setData({ tryOnSaving: true, tryOnError: '' })
    try {
      const result = await getTryOn(this.tryOnJob)
      if (!result.resultUrl) throw new Error('试穿结果不可用')
      const download = await new Promise((resolve, reject) => wx.downloadFile({ url: result.resultUrl, success: resolve, fail: reject }))
      if (download.statusCode !== 200) throw new Error('下载失败')
      await new Promise((resolve, reject) => wx.saveImageToPhotosAlbum({ filePath: download.tempFilePath, success: resolve, fail: reject }))
      wx.showToast({ title: '已保存到相册', icon: 'success' })
    } catch (error) {
      this.setData({ tryOnError: /auth|deny|permission/i.test(error.errMsg || '')
        ? '保存需要相册权限，请在小程序设置中开启' : '保存失败，请稍后重试' })
    } finally { this.setData({ tryOnSaving: false }) }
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

  onLoad(query) {
    const layout = getDeviceLayout()
    const costume = resolveDetailCostume(query && query.id)
    const detailView = buildDetailView(costume)

    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navHeight: layout.navHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom,
      costumeId: costume.id,
      favorite: isFavorite(costume.id),
      ...detailView
    })

    this.detailViewId = createEventId('detail')
    trackEvent('detail_view', {
      runId: this.detailViewId,
      entityId: costume.id
    })

    this.recordBrowseHistory(costume, detailView.topSection)
    this.loadBackendDetailConfig(costume)
  },

  async loadBackendDetailConfig(costume) {
    try {
      const config = await loadDetailConfig(costume.id)
      const hasConfig = Object.keys(config || {}).some(key => {
        if (key === 'topSection' || key === 'pageImages') {
          return Object.keys(config[key] || {}).length
        }
        return config[key] !== undefined && config[key] !== null
      })

      if (!hasConfig) return

      const detailView = buildDetailView(costume, config)
      this.setData({
        ...detailView,
        favorite: isFavorite(costume.id)
      })
      this.recordBrowseHistory(costume, detailView.topSection)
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

  previewImage(event) {
    const current = event.currentTarget.dataset.image
    const urls = uniqueImages([
      this.data.heroImage,
      ...(this.data.structureParts || []).map(item => item.image),
      ...(this.data.effectGallery || []).map(item => item.image)
    ]).filter(Boolean)

    if (!current || !urls.length) return

    wx.previewImage({
      current,
      urls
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

    if (favorite) {
      saveFavorite({
        id: this.data.costumeId,
        name: (this.data.topSection || {}).title,
        image: this.data.heroImage || ((this.data.topSection || {}).images || [])[0],
        tags: (this.data.topSection || {}).tags,
        category: (this.data.topSection || {}).subtitle,
        dynasty: (this.data.displayInfo || {}).period,
        imageClass: this.data.costumeId
      })
      trackEvent('atlas_favorite_add', {
        runId: this.detailViewId,
        entityId: this.data.costumeId
      })
    } else {
      removeFavorite(this.data.costumeId)
    }

    this.setData({ favorite: isFavorite(this.data.costumeId) })
    wx.showToast({
      title: favorite ? '已收藏图鉴' : '已取消收藏',
      icon: 'none'
    })
  },

  goTraceSource() {
    wx.navigateTo({
      url: `/subpkg/learn/learn?id=${this.data.costumeId || 'mamian'}`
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
