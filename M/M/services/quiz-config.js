const {
  landing: defaultLanding,
  answerPage: defaultAnswerPage,
  questions: defaultQuestions,
  identityCards: defaultIdentityCards
} = require('../data/quiz')
const { withAssetUrls } = require('../utils/assets')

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

const request = options => new Promise((resolve, reject) => {
  wx.request({
    ...options,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response)
        return
      }
      reject(new Error(`测试页配置请求失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const getPayload = response => {
  const body = response && response.data
  if (!body || typeof body !== 'object') return {}
  return body.data && typeof body.data === 'object' ? body.data : body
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

const loadQuizConfig = async () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  const inlineConfig = globalData.quizConfig || {}
  const apiUrl = globalData.quizConfigApi || ''
  let remoteConfig = {}

  if (apiUrl) {
    try {
      const response = await request({
        url: apiUrl,
        method: 'GET'
      })
      remoteConfig = getPayload(response)
    } catch (error) {
      console.warn('读取线上测试页配置失败，已使用本地默认测试配置', error)
    }
  }

  return withAssetUrls(mergeQuizConfig(inlineConfig, remoteConfig))
}

module.exports = {
  loadQuizConfig
}
