const { getLocalCostumesData } = require('../../utils/local-data')
const {
  DEFAULT_BRAND_SUBTITLE,
  defaultAtlasConfig,
  loadAtlasConfig,
  readCachedAtlasConfig
} = require('../../services/atlas-config')
const { assetUrl, withAssetUrls } = require('../../utils/assets')
const { getHeaderMetrics } = require('../../utils/layout')

const { costumes: costumeData } = getLocalCostumesData()
const pageAssets = {
  topBg: assetUrl('/assets/images/home/top-bg.png'),
  title: assetUrl('/assets/images/home/atlas-title.png'),
  searchBox: assetUrl('/assets/images/home/atlas-search-box.png'),
  searchButton: assetUrl('/assets/images/home/atlas-search-button.png'),
  infoBg: assetUrl('/assets/images/home/atlas-info-bg.png'),
  itemFrame: assetUrl('/assets/images/home/atlas-card-frame.png')
}

const createModeFilters = modeFilters => modeFilters.map(item => ({
  key: item.key,
  label: item.label || item.key,
  range: item.range || '',
  parentKey: item.parentKey || ''
}))

const defaultModeFilters = createModeFilters(defaultAtlasConfig.modeFilters)
const defaultCategoryFilters = createModeFilters(defaultAtlasConfig.categoryFilters)

const buildActiveModeInfoText = mode => `当前分类：${(mode && mode.label) || ''}`
const buildVisibleCategoryFilters = (activeMode, categoryFilters) => {
  const filters = categoryFilters.filter(item => item && item.key && item.key !== 'all')
  const hasParentConfig = filters.some(item => item.parentKey)
  return hasParentConfig
    ? filters.filter(item => item.parentKey === activeMode)
    : filters
}

const getScopedCategoryKeys = (activeMode, categoryFilters) => buildVisibleCategoryFilters(activeMode, categoryFilters)
  .map(item => item.key)

const filterVisibleCostumes = ({
  keyword = '',
  activeMode = '',
  activeCategory = '',
  categoryFilters = [],
  costumes = []
}) => {
  const normalizedKeyword = String(keyword || '').trim()
  const scopedCategoryKeys = getScopedCategoryKeys(activeMode, categoryFilters)
  const hasParentConfig = categoryFilters.some(item => item && item.key !== 'all' && item.parentKey)

  return costumes.filter((item) => {
    const modeMatched = !item.modeKey || item.modeKey === activeMode
    const categoryMatched = !activeCategory
      ? (
          modeMatched
          && (
            !hasParentConfig
            || !item.group
            || !scopedCategoryKeys.length
            || scopedCategoryKeys.includes(item.group)
          )
        )
      : modeMatched && item.group === activeCategory
    const keywordMatched = !normalizedKeyword
      || item.displayName.indexOf(normalizedKeyword) !== -1
      || item.typeLabel.indexOf(normalizedKeyword) !== -1
    return categoryMatched && keywordMatched
  })
}

const findFirstModeWithChildren = (modeFilters, categoryFilters) => modeFilters.find(mode => (
  mode && mode.key && categoryFilters.some(category => category && category.parentKey === mode.key)
))

const defaultActiveMode = findFirstModeWithChildren(defaultModeFilters, defaultCategoryFilters) || defaultModeFilters[0]
const defaultVisibleCategoryFilters = buildVisibleCategoryFilters(defaultActiveMode.key, defaultCategoryFilters)
const defaultActiveCategory = (defaultVisibleCategoryFilters[0] || {}).key || ''

const atlasItems = [
  { sourceId: 'mamian', displayName: '马面裙', typeLabel: '女子 · 裙装', ribbon: '裙装', modeKey: 'volume_10', group: 'noble_female' },
  { sourceId: 'aoqun', displayName: '袄裙', typeLabel: '女子 · 套装', ribbon: '套装', modeKey: 'volume_10', group: 'noble_female' },
  { sourceId: 'bijia', displayName: '比甲', typeLabel: '女子 · 外衣', ribbon: '外衣', modeKey: 'volume_10', group: 'noble_female' },
  { sourceId: 'yuanling', displayName: '圆领袍', typeLabel: '男子 · 常服', ribbon: '常服', modeKey: 'volume_05', group: 'official' },
  { sourceId: 'bufu', displayName: '道袍', typeLabel: '男子 · 道服', ribbon: '道服', modeKey: 'volume_14', group: '' },
  { sourceId: 'xiapei', displayName: '霞帔', typeLabel: '命妇 · 外搭', ribbon: '外搭', modeKey: 'volume_06', group: 'mingfu' }
].map((item) => {
  const base = costumeData.find((costume) => costume.id === item.sourceId) || costumeData[0] || {}
  return withAssetUrls(Object.assign({}, base, {
    id: base.id,
    image: ''
  }, item))
})

const createAtlasItems = items => items.map((item) => {
  const base = costumeData.find(costume => costume.id === item.id) || {}
  const group = item.group || item.categoryKey || base.group || ''
  return withAssetUrls({
    ...base,
    id: item.id,
    displayName: item.displayName || base.name || item.id,
    typeLabel: item.typeLabel || base.category || '',
    ribbon: item.ribbon || '',
    modeKey: item.modeKey || '',
    categoryKey: item.categoryKey || group,
    group,
    image: item.image || '',
    visualClass: item.visualClass || base.visualClass || ''
  })
})

const buildAtlasState = (config = {}, previous = {}) => {
  const modeFilters = createModeFilters(config.modeFilters && config.modeFilters.length ? config.modeFilters : defaultModeFilters)
  const categoryFilters = createModeFilters(config.categoryFilters && config.categoryFilters.length ? config.categoryFilters : defaultCategoryFilters)
  const activeMode = modeFilters.find(item => item.key === previous.activeMode)
    || findFirstModeWithChildren(modeFilters, categoryFilters)
    || modeFilters[0]
  const visibleCategoryFilters = buildVisibleCategoryFilters(activeMode.key, categoryFilters)
  const safeActiveCategory = visibleCategoryFilters.some(item => item.key === previous.activeCategory)
    ? previous.activeCategory
    : ((visibleCategoryFilters[0] || {}).key || '')
  const backendItems = createAtlasItems(config.items || [])
  const costumes = backendItems.length ? backendItems : atlasItems
  const visibleCostumes = filterVisibleCostumes({
    keyword: previous.keyword || '',
    activeMode: activeMode.key,
    activeCategory: safeActiveCategory,
    categoryFilters,
    costumes
  })

  return {
    assets: {
      ...pageAssets,
      ...(config.pageImages || {})
    },
    activeMode: activeMode.key,
    activeCategory: safeActiveCategory,
    modeFilters,
    categoryFilters,
    visibleCategoryFilters,
    costumes,
    visibleCostumes,
    brandSubtitle: config.brandSubtitle || DEFAULT_BRAND_SUBTITLE,
    activeModeLabel: activeMode.label,
    infoRange: activeMode.range,
    activeModeInfoText: buildActiveModeInfoText(activeMode)
  }
}

const initialAtlasState = buildAtlasState(readCachedAtlasConfig())

Page({
  data: {
    assets: initialAtlasState.assets,
    statusBarHeight: 44,
    headerHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    brandSubtitle: initialAtlasState.brandSubtitle,
    keyword: '',
    activeMode: initialAtlasState.activeMode,
    activeModeLabel: initialAtlasState.activeModeLabel,
    infoRange: initialAtlasState.infoRange,
    activeModeInfoText: initialAtlasState.activeModeInfoText,
    activeCategory: initialAtlasState.activeCategory,
    modeFilters: initialAtlasState.modeFilters,
    categoryFilters: initialAtlasState.categoryFilters,
    visibleCategoryFilters: initialAtlasState.visibleCategoryFilters,
    costumes: initialAtlasState.costumes,
    visibleCostumes: initialAtlasState.visibleCostumes
  },

  onResize() {
    const layout = getHeaderMetrics(172)
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      headerHeight: layout.headerHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
  },

  onLoad() {
    const layout = getHeaderMetrics(172)
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      headerHeight: layout.headerHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
    this.loadBackendConfig()
  },

  onShow() {
    const tabBar = this.getTabBar && this.getTabBar()
    if (tabBar) {
      tabBar.setData({ selected: 1 })
    }
  },

  handleKeyword(event) {
    this.setData({ keyword: event.detail.value })
  },

  handleSearch() {
    this.updateList()
  },

  async loadBackendConfig() {
    try {
      const config = await loadAtlasConfig()
      this.setData(buildAtlasState(config, this.data))
    } catch (error) {
      console.warn('读取图鉴后台配置失败，使用默认分类文字', error)
    }
  },

  selectMode(event) {
    const activeMode = event.currentTarget.dataset.key
    const copy = this.data.modeFilters.find(item => item.key === activeMode)
      || this.data.modeFilters[0]
    const visibleCategoryFilters = buildVisibleCategoryFilters(activeMode, this.data.categoryFilters)
    this.setData({
      activeMode,
      activeModeLabel: copy.label,
      infoRange: copy.range,
      activeModeInfoText: buildActiveModeInfoText(copy),
      visibleCategoryFilters,
      activeCategory: (visibleCategoryFilters[0] || {}).key || ''
    }, () => this.updateList())
  },

  selectCategory(event) {
    this.setData({
      activeCategory: event.currentTarget.dataset.key
    }, () => this.updateList())
  },

  updateList() {
    const visibleCostumes = filterVisibleCostumes({
      keyword: this.data.keyword,
      activeMode: this.data.activeMode,
      activeCategory: this.data.activeCategory,
      categoryFilters: this.data.categoryFilters,
      costumes: this.data.costumes
    })
    this.setData({ visibleCostumes })
  },

  goDetail(event) {
    const id = event.currentTarget.dataset.id
    wx.navigateTo({ url: '/subpkg/detail/detail?id=' + id })
  }
})

