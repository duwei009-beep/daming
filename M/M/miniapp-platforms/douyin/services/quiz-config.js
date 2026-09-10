const { getLocalQuizData } = require('../utils/local-data')
const { withAssetUrls } = require('../utils/assets')
const { getTestRecordCount } = require('../utils/test-records')
const { loadCachedConfig } = require('../utils/config-cache')

const localQuizData = getLocalQuizData()
const defaultLanding = localQuizData.landing || {}
const defaultAnswerPage = localQuizData.answerPage || {}
const defaultQuestions = Array.isArray(localQuizData.questions) ? localQuizData.questions : []
const defaultIdentityCards = Array.isArray(localQuizData.identityCards) ? localQuizData.identityCards : []

const defaultLimitedReward = {
  enabled: true,
  totalQuota: 200,
  claimedCount: 0,
  remainingCount: 200,
  visible: true,
  title: '限量周边 · 前200名专享',
  heading: '邀请好友一起测试大明身份',
  highlight: '前200名即可获得精美周边！',
  footer: '传承明风文化 · 共探大明风华',
  remainingLabel: '剩余数量',
  unit: '份',
  soldOutText: '送完即止',
  sideText: '数量有限 先到先得',
  backgroundImage: '/uploads/static/quiz/limited-reward-background.png',
  rewardImage: ''
}

const PARTICIPANT_TEXT_SUFFIX = '人已参与'

const normalizeCount = value => {
  const count = Number(value)
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}

const formatParticipantCount = value => {
  const count = normalizeCount(value)
  if (count >= 10000) {
    const wan = count / 10000
    const text = (wan >= 100 ? Math.round(wan) : Number(wan.toFixed(1)))
      .toString()
    return `${text}w`
  }
  return String(count)
}

const getLocalParticipantCount = () => {
  try {
    return getTestRecordCount()
  } catch (error) {
    return 0
  }
}

const withParticipantAudience = config => {
  const landing = { ...((config || {}).landing || {}) }
  const virtualParticipantCount = normalizeCount(
    landing.virtualParticipantCount
    ?? landing.participantBaseCount
    ?? landing.baseParticipantCount
  )
  const actualParticipantCount = landing.actualParticipantCount === undefined
    ? getLocalParticipantCount()
    : normalizeCount(landing.actualParticipantCount)
  const totalParticipantCount = virtualParticipantCount + actualParticipantCount
  const participantTextSuffix = String(landing.participantTextSuffix || PARTICIPANT_TEXT_SUFFIX).trim() || PARTICIPANT_TEXT_SUFFIX

  return {
    ...config,
    landing: {
      ...landing,
      virtualParticipantCount,
      actualParticipantCount,
      totalParticipantCount,
      participantTextSuffix,
      audienceText: `${formatParticipantCount(totalParticipantCount)}${participantTextSuffix}`
    }
  }
}

const isPlainObject = value => (
  value
  && typeof value === 'object'
  && !Array.isArray(value)
)

const mergeDeep = (base = {}, override = {}) => {
  const result = { ...(base || {}) }
  Object.keys(override || {}).forEach((key) => {
    const nextValue = override[key]
    const baseValue = result[key]
    if (isPlainObject(baseValue) && isPlainObject(nextValue)) {
      result[key] = mergeDeep(baseValue, nextValue)
      return
    }
    result[key] = nextValue
  })
  return result
}

const mergeListByKey = (baseList = [], overrideList, key) => {
  if (!Array.isArray(overrideList)) return baseList

  const baseMap = baseList.reduce((result, item) => {
    if (item && item[key]) result[item[key]] = item
    return result
  }, {})

  return overrideList.map(item => mergeDeep(baseMap[item && item[key]] || {}, item || {}))
}

const mergeQuestions = (baseList = [], overrideList) => {
  if (!Array.isArray(overrideList)) return baseList

  return overrideList.map((item, index) => {
    const baseItem = baseList[index] || {}
    return mergeDeep(baseItem, item || {})
  })
}

const mergeQuizConfig = (...configs) => configs.reduce((result, config) => {
  const source = config || {}
  return {
    landing: mergeDeep(result.landing, source.landing || {}),
    answerPage: mergeDeep(result.answerPage, source.answerPage || {}),
    limitedReward: mergeDeep(result.limitedReward, source.limitedReward || {}),
    questions: mergeQuestions(result.questions, source.questions),
    identityCards: mergeListByKey(result.identityCards, source.identityCards, 'type')
  }
}, {
  landing: defaultLanding,
  answerPage: defaultAnswerPage,
  limitedReward: defaultLimitedReward,
  questions: defaultQuestions,
  identityCards: defaultIdentityCards
})

const withQueryParam = (url, key, value) => {
  if (!url) return ''
  const separator = url.indexOf('?') === -1 ? '?' : '&'
  return `${url}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`
}

const loadRemoteQuizConfig = async ({
  cacheKey,
  url,
  errorMessage
}) => loadCachedConfig({
  cacheKey,
  url,
  onError: error => console.warn(errorMessage, error)
})

const getQuizGlobalData = () => {
  const app = getApp()
  return app && app.globalData ? app.globalData : {}
}

const loadQuizConfig = async () => {
  const globalData = getQuizGlobalData()
  const inlineConfig = globalData.quizConfig || {}
  const apiUrl = globalData.quizConfigApi || ''
  const remoteConfig = await loadRemoteQuizConfig({
    cacheKey: 'quiz-config',
    url: apiUrl,
    errorMessage: '读取线上测试页配置失败，已使用本地默认测试配置'
  })

  return withAssetUrls(withParticipantAudience(mergeQuizConfig(inlineConfig, remoteConfig)))
}

const loadQuizLandingConfig = async () => {
  const globalData = getQuizGlobalData()
  const inlineConfig = globalData.quizConfig || {}
  const apiUrl = globalData.quizLandingConfigApi || withQueryParam(globalData.quizConfigApi || '', 'scope', 'landing')
  const remoteConfig = await loadRemoteQuizConfig({
    cacheKey: 'quiz-landing-config',
    url: apiUrl,
    errorMessage: '读取线上测试首页配置失败，已使用本地默认测试首页配置'
  })
  const config = mergeQuizConfig(inlineConfig, remoteConfig)

  return withAssetUrls(withParticipantAudience({
    landing: config.landing,
    limitedReward: config.limitedReward
  }))
}

module.exports = {
  loadQuizConfig,
  loadQuizLandingConfig
}
