const {
  landing: defaultLanding,
  answerPage: defaultAnswerPage,
  questions: defaultQuestions,
  identityCards: defaultIdentityCards
} = require('../data/quiz')
const { withAssetUrls } = require('../utils/assets')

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
    questions: mergeQuestions(result.questions, source.questions),
    identityCards: mergeListByKey(result.identityCards, source.identityCards, 'type')
  }
}, {
  landing: defaultLanding,
  answerPage: defaultAnswerPage,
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
    const response = await request({
      url: apiUrl,
      method: 'GET'
    })
    remoteConfig = getPayload(response)
  }

  return withAssetUrls(mergeQuizConfig(inlineConfig, remoteConfig))
}

module.exports = {
  loadQuizConfig
}
