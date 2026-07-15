const fs = require('fs/promises')
const path = require('path')
const { createDefaultConfig } = require('./default-config')

const clone = value => JSON.parse(JSON.stringify(value))

const mergeListByKey = (baseList = [], overrideList, key) => {
  if (!Array.isArray(overrideList)) return baseList

  const baseMap = new Map(baseList.map(item => [item && item[key], item]))
  const usedKeys = new Set()
  const merged = overrideList.map((item) => {
    const itemKey = item && item[key]
    usedKeys.add(itemKey)
    return {
      ...(baseMap.get(itemKey) || {}),
      ...(item || {})
    }
  })

  baseList.forEach((item) => {
    const itemKey = item && item[key]
    if (!usedKeys.has(itemKey)) merged.push(item)
  })

  return merged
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

const mergeQuestions = (baseList = [], overrideList) => {
  if (!Array.isArray(overrideList)) return baseList
  return overrideList.map((item, index) => mergeDeep(baseList[index] || {}, item || {}))
}

const mergeQuizConfig = (baseQuiz = {}, overrideQuiz = {}) => ({
  landing: mergeDeep((baseQuiz || {}).landing || {}, (overrideQuiz || {}).landing || {}),
  answerPage: mergeDeep((baseQuiz || {}).answerPage || {}, (overrideQuiz || {}).answerPage || {}),
  questions: mergeQuestions((baseQuiz || {}).questions || [], (overrideQuiz || {}).questions),
  identityCards: Array.isArray((overrideQuiz || {}).identityCards)
    ? overrideQuiz.identityCards.map(item => ({
        ...(((baseQuiz || {}).identityCards || []).find(baseItem => baseItem && baseItem.type === (item && item.type)) || {}),
        ...(item || {})
      }))
    : ((baseQuiz || {}).identityCards || [])
})

const mergeDetailConfig = (baseDetail = {}, overrideDetail = {}) => ({
  ...baseDetail,
  ...overrideDetail,
  topSection: {
    ...((baseDetail || {}).topSection || {}),
    ...((overrideDetail || {}).topSection || {})
  },
  pageImages: {
    ...((baseDetail || {}).pageImages || {}),
    ...((overrideDetail || {}).pageImages || {})
  }
})

const mergeDetails = (baseDetails = {}, overrideDetails = {}) => {
  const keys = new Set([
    ...Object.keys(baseDetails || {}),
    ...Object.keys(overrideDetails || {})
  ])

  return Array.from(keys).reduce((result, key) => {
    result[key] = mergeDetailConfig(baseDetails[key] || {}, overrideDetails[key] || {})
    return result
  }, {})
}

const mergeResultProfile = (baseProfile = {}, overrideProfile = {}) => ({
  ...baseProfile,
  ...overrideProfile,
  result: {
    ...((baseProfile || {}).result || {}),
    ...((overrideProfile || {}).result || {}),
    poster: {
      ...(((baseProfile || {}).result || {}).poster || {}),
      ...(((overrideProfile || {}).result || {}).poster || {})
    }
  }
})

const mergeResultProfiles = (baseProfiles = {}, overrideProfiles = {}) => {
  const keys = new Set([
    ...Object.keys(baseProfiles || {}),
    ...Object.keys(overrideProfiles || {})
  ])

  return Array.from(keys).reduce((result, key) => {
    result[key] = mergeResultProfile(baseProfiles[key] || {}, overrideProfiles[key] || {})
    return result
  }, {})
}

const mergeConfig = (base, override = {}) => ({
  ...base,
  ...override,
  quiz: mergeQuizConfig(base.quiz, override.quiz),
  atlas: {
    ...base.atlas,
    ...(override.atlas || {}),
    pageImages: {
      ...((base.atlas || {}).pageImages || {}),
      ...((override.atlas || {}).pageImages || {})
    }
  },
  details: mergeDetails(base.details, override.details),
  results: {
    ...base.results,
    ...(override.results || {}),
    resultPage: {
      ...base.results.resultPage,
      ...((override.results || {}).resultPage || {}),
      poster: {
        ...((base.results.resultPage || {}).poster || {}),
        ...(((override.results || {}).resultPage || {}).poster || {})
      }
    },
    profiles: mergeResultProfiles(
      (base.results || {}).profiles,
      ((override.results || {}).profiles || {})
    )
  },
  mine: {
    ...base.mine,
    ...(override.mine || {}),
    pageImages: {
      ...((base.mine || {}).pageImages || {}),
      ...((override.mine || {}).pageImages || {})
    },
    user: {
      ...((base.mine || {}).user || {}),
      ...((override.mine || {}).user || {})
    },
    favorites: mergeListByKey((base.mine || {}).favorites || [], (override.mine || {}).favorites, 'id'),
    records: mergeListByKey((base.mine || {}).records || [], (override.mine || {}).records, 'action'),
    features: mergeListByKey((base.mine || {}).features || [], (override.mine || {}).features, 'action')
  },
  legal: mergeDeep(base.legal || {}, override.legal || {}),
  adminManagement: mergeDeep(base.adminManagement || {}, override.adminManagement || {}),
  qrcode: {
    ...base.qrcode,
    ...(override.qrcode || {})
  }
})

class ConfigStore {
  constructor({ dataFile, publicBaseUrl }) {
    this.dataFile = dataFile
    this.publicBaseUrl = publicBaseUrl
  }

  async ensure() {
    await fs.mkdir(path.dirname(this.dataFile), { recursive: true })
    try {
      await fs.access(this.dataFile)
    } catch (error) {
      await this.write(createDefaultConfig(this.publicBaseUrl))
    }
  }

  async read() {
    await this.ensure()
    const raw = await fs.readFile(this.dataFile, 'utf8')
    const parsed = raw.trim() ? JSON.parse(raw) : {}
    return mergeConfig(createDefaultConfig(this.publicBaseUrl), parsed)
  }

  async write(config) {
    const normalized = mergeConfig(createDefaultConfig(this.publicBaseUrl), config)
    await fs.mkdir(path.dirname(this.dataFile), { recursive: true })
    await fs.writeFile(this.dataFile, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8')
    return clone(normalized)
  }

  async update(updater) {
    const config = await this.read()
    const next = await updater(clone(config))
    return this.write(next || config)
  }
}

module.exports = {
  ConfigStore,
  clone
}
