const fallbackIdentity = {
  type: 'jiangnan_shizu_xiaojie',
  title: '江南士族小姐',
  name: '江南士族小姐',
  image: '',
  revealImage: '',
  resultCopy: '温婉端庄，典雅大方',
  keywords: ['温婉', '雅致', '端庄'],
  collectionGroup: '士庶妻冠服',
  collectionRarity: 'common',
  outfitTypes: [],
  result: {
    title: '江南士族小姐',
    subtitle: '温婉端庄，典雅大方',
    interpretation: ['你的气质与江南士族小姐最为相合。'],
    outfits: []
  }
}

const fallbackProfiles = {
  jiangnan_shizu_xiaojie: fallbackIdentity,
  elegant: fallbackIdentity
}

const fallbackQuizData = {
  landing: {},
  answerPage: {},
  questions: [],
  profiles: fallbackProfiles,
  identityCards: [fallbackIdentity],
  resultPage: {}
}

const fallbackCostumes = [{
  id: 'mamian',
  name: '马面裙',
  dynasty: '明制',
  category: '女子常服',
  atlasImage: '',
  visualClass: 'mamian-skirt',
  slogan: '',
  shortIntro: '',
  tags: [],
  detail: {},
  parts: [],
  learnCards: []
}]

const fallbackCostumesData = {
  costumes: fallbackCostumes,
  getCostumeById(id) {
    return fallbackCostumes.find(item => item.id === id) || fallbackCostumes[0]
  }
}

const fallbackAtlasData = {
  atlasConfig: {
    brandSubtitle: '3 分钟看懂明朝服饰',
    modeFilters: [{ key: 'volume_10', label: '卷之十 士庶妻冠服', range: '士庶妻冠服' }],
    categoryFilters: [{ key: 'noble_female', label: '士族女服', parentKey: 'volume_10' }]
  }
}

const loadOptionalData = (loader, fallback, label) => {
  try {
    return loader() || fallback
  } catch (error) {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(`${label}未打包，使用线上配置或内置兜底`)
    }
    return fallback
  }
}

const getLocalQuizData = () => loadOptionalData(
  () => require('./douyin-quiz-fallback'),
  fallbackQuizData,
  '测试默认数据'
)

const getLocalCostumesData = () => loadOptionalData(
  () => require('../data/costumes'),
  fallbackCostumesData,
  '图鉴默认数据'
)

const getLocalAtlasData = () => loadOptionalData(
  () => require('../data/atlas-config'),
  fallbackAtlasData,
  '图鉴分类默认数据'
)

const getLocalCostumeById = id => {
  const costumesData = getLocalCostumesData()
  if (typeof costumesData.getCostumeById === 'function') {
    return costumesData.getCostumeById(id)
  }
  const costumes = Array.isArray(costumesData.costumes) ? costumesData.costumes : []
  return costumes.find(item => item.id === id) || costumes[0] || fallbackCostumes[0]
}

module.exports = {
  getLocalAtlasData,
  getLocalCostumeById,
  getLocalCostumesData,
  getLocalQuizData
}
