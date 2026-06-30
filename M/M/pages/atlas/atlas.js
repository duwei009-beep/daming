const { costumes } = require('../../data/costumes')
const {
  defaultAtlasConfig,
  loadAtlasConfig
} = require('../../services/atlas-config')
const { assetUrl, withAssetUrls } = require('../../utils/assets')

const modeFilterImages = {
  image: assetUrl('/assets/images/home/atlas-filters/filter-normal-bg.png'),
  activeImage: assetUrl('/assets/images/home/atlas-filters/filter-active-bg.png')
}

const pageAssets = {
  topBg: assetUrl('/assets/images/home/top-bg.png'),
  title: assetUrl('/assets/images/home/atlas-title.png'),
  searchBox: assetUrl('/assets/images/home/atlas-search-box.png'),
  searchButton: assetUrl('/assets/images/home/atlas-search-button.png'),
  infoBg: assetUrl('/assets/images/home/atlas-info-bg.png'),
  itemFrame: assetUrl('/assets/images/home/atlas-card-frame.png')
}

const createModeFilters = modeFilters => modeFilters.map(item => ({
  ...item,
  image: item.image || modeFilterImages.image,
  activeImage: item.activeImage || modeFilterImages.activeImage
}))

const defaultModeFilters = createModeFilters(defaultAtlasConfig.modeFilters)
const defaultCategoryFilters = createModeFilters(defaultAtlasConfig.categoryFilters)

const atlasItems = [
  { sourceId: 'mamian', displayName: '马面裙', typeLabel: '女子 · 裙装', ribbon: '裙装', group: 'female' },
  { sourceId: 'aoqun', displayName: '袄裙', typeLabel: '女子 · 套装', ribbon: '套装', group: 'female' },
  { sourceId: 'bijia', displayName: '比甲', typeLabel: '女子 · 外衣', ribbon: '外衣', group: 'female' },
  { sourceId: 'yuanling', displayName: '圆领袍', typeLabel: '男子 · 常服', ribbon: '常服', group: 'male' },
  { sourceId: 'bufu', displayName: '道袍', typeLabel: '男子 · 道服', ribbon: '道服', group: 'male' },
  { sourceId: 'xiapei', displayName: '曳撒', typeLabel: '通用 · 外搭', ribbon: '外搭', group: 'universal' }
].map((item) => {
  const base = costumes.find((costume) => costume.id === item.sourceId) || costumes[0]
  return withAssetUrls(Object.assign({}, base, {
    id: base.id,
    image: ''
  }, item))
})

Page({
  data: {
    assets: pageAssets,
    statusBarHeight: 44,
    headerHeight: 132,
    keyword: '',
    activeMode: 'gender',
    activeModeLabel: defaultModeFilters[0].label,
    infoRange: defaultModeFilters[0].range,
    activeCategory: 'all',
    modeFilters: defaultModeFilters,
    categoryFilters: defaultCategoryFilters,
    costumes: atlasItems,
    visibleCostumes: atlasItems
  },

  onLoad() {
    let statusBarHeight = 44
    let headerHeight = 132
    try {
      const systemInfo = wx.getSystemInfoSync()
      statusBarHeight = systemInfo.statusBarHeight || 44
      const windowWidth = systemInfo.windowWidth || 375
      headerHeight = statusBarHeight + (172 * windowWidth / 750)
    } catch (error) {
      console.warn('读取设备状态栏高度失败，使用默认高度', error)
    }
    this.setData({
      statusBarHeight,
      headerHeight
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
      const modeFilters = createModeFilters(config.modeFilters)
      const categoryFilters = createModeFilters(config.categoryFilters)
      const activeMode = modeFilters.find(item => item.key === this.data.activeMode)
        || modeFilters[0]

      this.setData({
        assets: {
          ...this.data.assets,
          ...(config.pageImages || {})
        },
        modeFilters,
        categoryFilters,
        activeModeLabel: activeMode.label,
        infoRange: activeMode.range
      })
    } catch (error) {
      console.warn('读取图鉴后台配置失败，使用默认分类文字', error)
    }
  },

  selectMode(event) {
    const activeMode = event.currentTarget.dataset.key
    const copy = this.data.modeFilters.find(item => item.key === activeMode)
      || this.data.modeFilters[0]
    this.setData({
      activeMode,
      activeModeLabel: copy.label,
      infoRange: copy.range,
      activeCategory: 'all'
    }, () => this.updateList())
  },

  selectCategory(event) {
    this.setData({ activeCategory: event.currentTarget.dataset.key }, () => this.updateList())
  },

  updateList() {
    const keyword = this.data.keyword.trim()
    const visibleCostumes = this.data.costumes.filter((item) => {
      const categoryMatched = this.data.activeCategory === 'all' || item.group === this.data.activeCategory
      const keywordMatched = !keyword || item.displayName.indexOf(keyword) !== -1 || item.typeLabel.indexOf(keyword) !== -1
      return categoryMatched && keywordMatched
    })
    this.setData({ visibleCostumes })
  },

  goDetail(event) {
    const id = event.currentTarget.dataset.id
    wx.navigateTo({ url: '/subpkg/detail/detail?id=' + id })
  }
})
