const { getLocalQuizData } = require('../../utils/local-data')
const { assetUrl, withAssetUrls } = require('../../utils/assets')
const { loadQuizConfig, loadQuizLandingConfig } = require('../../services/quiz-config')
const { savePendingQuizResult } = require('../../services/pending-quiz-result')
const { createEventId, trackEvent } = require('../../services/analytics')
const { getHeaderMetrics } = require('../../utils/layout')
const { getStoredProfile } = require('../../services/auth')

const { landing, answerPage, questions, identityCards } = getLocalQuizData()
const landingView = withAssetUrls(landing)
const answerPageView = withAssetUrls(answerPage)
const questionsView = withAssetUrls(questions)
const identityCardsView = withAssetUrls(identityCards)
const limitedRewardView = withAssetUrls({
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
})

const QUIZ_AUTOSTART_KEY = 'ming_quiz_autostart'

const pad = value => String(value).padStart(2, '0')

const formatDateTime = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`

const DEFAULT_IDENTITY_TYPE = 'jiangnan_shizu_xiaojie'

const normalizeScoreMap = value => {
  if (!value) return {}
  if (Array.isArray(value)) {
    return value.reduce((result, item) => {
      if (typeof item === 'string') {
        result[item] = (result[item] || 0) + 1
        return result
      }
      if (item && typeof item === 'object') {
        const key = item.key || item.tag || item.name || item.type
        if (key) result[key] = (result[key] || 0) + (Number(item.weight || item.score) || 1)
      }
      return result
    }, {})
  }
  if (typeof value === 'object') {
    return Object.keys(value).reduce((result, key) => {
      const score = Number(value[key])
      result[key] = Number.isFinite(score) ? score : 1
      return result
    }, {})
  }
  return {}
}

const addScoreMap = (target, source, multiplier = 1) => {
  Object.keys(source || {}).forEach((key) => {
    target[key] = (target[key] || 0) + source[key] * multiplier
  })
}

const getAnswerOption = (answerType, question = {}) => {
  const options = Array.isArray(question.options) ? question.options : []
  return options.find(option => option && option.type === answerType) || null
}

const fallbackPickType = answers => {
  const scores = (Array.isArray(answers) ? answers : []).reduce((all, type) => {
    if (type) all[type] = (all[type] || 0) + 1
    return all
  }, {})
  return Object.keys(scores).sort((a, b) => scores[b] - scores[a])[0] || DEFAULT_IDENTITY_TYPE
}

const calculateIdentityScores = (answers, questionsData = [], identities = []) => {
  const safeAnswers = Array.isArray(answers) ? answers : []
  const selectedOptions = safeAnswers
    .map((answerType, index) => getAnswerOption(answerType, questionsData[index] || {}))
    .filter(Boolean)
  const tagScores = {}
  const identityScores = {}
  let hasAdvancedScores = false

  selectedOptions.forEach((option) => {
    const optionTags = normalizeScoreMap(option.scoreTags || option.tags)
    const optionIdentityScores = normalizeScoreMap(option.identityScores || option.scoreTypes)

    if (Object.keys(optionTags).length || Object.keys(optionIdentityScores).length) {
      hasAdvancedScores = true
    }

    addScoreMap(tagScores, optionTags)
    addScoreMap(identityScores, optionIdentityScores)
    if (option.type) {
      identityScores[option.type] = (identityScores[option.type] || 0) + 2
    }
  })

  const ranked = (Array.isArray(identities) ? identities : [])
    .filter(identity => identity && identity.type)
    .map((identity, index) => {
      const identityTagWeights = normalizeScoreMap(identity.scoreTags || identity.matchTags || identity.tags)
      let score = identityScores[identity.type] || 0
      Object.keys(identityTagWeights).forEach((tag) => {
        score += (tagScores[tag] || 0) * identityTagWeights[tag]
      })
      if (
        identity.collectionRarity === 'legendary'
        && ((tagScores.legendary || 0) < 5 || (tagScores.royal || 0) < 6)
      ) {
        score -= 55
      }
      return {
        type: identity.type,
        score,
        directScore: identityScores[identity.type] || 0,
        order: Number(identity.order || index + 1) || index + 1
      }
    })
    .sort((a, b) => (
      b.score - a.score
      || b.directScore - a.directScore
      || a.order - b.order
    ))

  return { ranked, hasAdvancedScores }
}

const getMatchPercent = (finalType, answers, questionsData = questionsView, identities = identityCardsView) => {
  const safeAnswers = Array.isArray(answers) ? answers : []
  if (!safeAnswers.length) return 92
  const { ranked, hasAdvancedScores } = calculateIdentityScores(safeAnswers, questionsData, identities)

  if (hasAdvancedScores && ranked.length) {
    const current = ranked.find(item => item.type === finalType) || ranked[0]
    const second = ranked.find(item => item.type !== current.type)
    const lead = current.score - (second ? second.score : 0)
    return Math.min(96, Math.max(78, Math.round(82 + Math.min(10, current.score / 12) + Math.min(6, lead / 8))))
  }

  const matchCount = safeAnswers.filter(type => type === finalType).length
  return Math.min(92, Math.max(42, Math.round(42 + (matchCount / safeAnswers.length) * 50)))
}

const getQuestionTotal = (answerPageData = answerPageView, questionsData = questionsView) => {
  const configuredTotal = Number(answerPageData.totalCount)
  return configuredTotal > 0 ? configuredTotal : questionsData.length
}

const getQuestionView = (
  index,
  selectedOptionIndex = -1,
  answerPageData = answerPageView,
  questionsData = questionsView
) => {
  const question = questionsData[index] || {}
  const titleLines = Array.isArray(question.titleLines) && question.titleLines.length
    ? question.titleLines
    : [question.title || '']
  const prologue = question.prologue || answerPageData.prologueText || ''
  const prologueLines = Array.isArray(question.prologueLines) && question.prologueLines.length
    ? question.prologueLines
    : String(prologue)
      .split(/\r?\n/)
      .map(item => item.trim())
      .filter(Boolean)
  const tipTitle = question.tipTitle || answerPageData.tipTitle || ''
  const tipText = question.tipText || answerPageData.tipText || ''
  const options = (question.options || []).map((option, optionIndex) => ({
    ...option,
    label: option.label || String.fromCharCode(65 + optionIndex),
    image: option.image || '',
    selected: optionIndex === selectedOptionIndex
  }))

  return Object.assign({}, question, { titleLines, prologue, prologueLines, tipTitle, tipText, options })
}

const getProgressView = (currentNumber, total, answerPageData = answerPageView) => {
  const safeTotal = Math.max(1, Number(total) || 1)
  const safeCurrent = Math.min(Math.max(1, Number(currentNumber) || 1), safeTotal)
  const style = answerPageData.progressStyle || {}
  const progressDenominator = Math.max(1, safeTotal - 1)

  const getStep = questionNumber => {
    let state = 'upcoming'
    let color = style.upcomingColor

    if (questionNumber < safeCurrent) {
      state = 'completed'
      color = style.completedColor
    } else if (questionNumber === safeCurrent) {
      state = 'current'
      color = style.currentColor
    }

    return {
      questionNumber,
      state,
      left: (questionNumber - 1) / progressDenominator * 100,
      color
    }
  }

  const steps = Array.from(
    { length: Math.max(0, safeTotal - 2) },
    (_, index) => getStep(index + 2)
  )

  return {
    progressSteps: steps,
    progressStart: getStep(1),
    progressEnd: getStep(safeTotal),
    progressFillPercent: (safeCurrent - 1) / progressDenominator * 100
  }
}

Page({
  data: {
    statusBarHeight: 44,
    headerHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    started: false,
    showBetaBenefitFloat: true,
    assets: {
      betaBenefitFloat: assetUrl('/assets/images/beta-benefit-float.png')
    },
    landing: landingView,
    limitedReward: limitedRewardView,
    answerPage: answerPageView,
    identityCards: identityCardsView,
    questions: questionsView,
    questionTotal: getQuestionTotal(),
    currentNumber: 1,
    current: 0,
    currentQuestion: getQuestionView(0),
    selectedOptionIndex: -1,
    isOptionLocked: false,
    ...getProgressView(1, getQuestionTotal()),
    answers: []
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
    this.loadLandingConfig()
    if (typeof setTimeout === 'function') {
      this.quizConfigPreloadTimer = setTimeout(() => {
        this.quizConfigPreloadTimer = null
        this.loadBackendConfig()
      }, 1500)
    }
  },

  async loadLandingConfig() {
    try {
      const config = await loadQuizLandingConfig()
      this.setData({
        landing: config.landing || this.data.landing,
        limitedReward: {
          ...this.data.limitedReward,
          ...(config.limitedReward || {})
        }
      })
    } catch (error) {
      console.warn('读取测试页首屏配置失败，使用默认配置', error)
    }
  },

  async loadBackendConfig() {
    if (this._quizConfigLoadingPromise) return this._quizConfigLoadingPromise

    this._quizConfigLoadingPromise = this.applyBackendConfig()
      .finally(() => {
        this._quizConfigLoadingPromise = null
      })

    return this._quizConfigLoadingPromise
  },

  async applyBackendConfig() {
    try {
      const config = await loadQuizConfig()
      const nextLanding = config.landing || this.data.landing
      const nextAnswerPage = config.answerPage || this.data.answerPage
      const nextQuestions = Array.isArray(config.questions) && config.questions.length
        ? config.questions
        : this.data.questions
      const nextIdentityCards = Array.isArray(config.identityCards) && config.identityCards.length
        ? config.identityCards
        : this.data.identityCards
      const nextLimitedReward = {
        ...this.data.limitedReward,
        ...(config.limitedReward || {})
      }
      const questionTotal = getQuestionTotal(nextAnswerPage, nextQuestions)

      this.setData({
        landing: nextLanding,
        limitedReward: nextLimitedReward,
        answerPage: nextAnswerPage,
        identityCards: nextIdentityCards,
        questions: nextQuestions,
        questionTotal,
        currentQuestion: getQuestionView(
          this.data.current || 0,
          this.data.selectedOptionIndex,
          nextAnswerPage,
          nextQuestions
        ),
        ...getProgressView(this.data.currentNumber || 1, questionTotal, nextAnswerPage)
      })
      this._hasLoadedConfig = true
    } catch (error) {
      console.warn('读取测试页后台配置失败，使用默认配置', error)
    }
  },

  getQuestionTotal() {
    return getQuestionTotal(this.data.answerPage, this.data.questions)
  },

  getQuestionView(index, selectedOptionIndex = -1) {
    return getQuestionView(index, selectedOptionIndex, this.data.answerPage, this.data.questions)
  },

  getProgressView(currentNumber, total) {
    return getProgressView(currentNumber, total, this.data.answerPage)
  },

  onHide() {
    this.clearAutoNextTimer()
  },

  onUnload() {
    this.clearAutoNextTimer()
    if (this.quizConfigPreloadTimer) {
      clearTimeout(this.quizConfigPreloadTimer)
      this.quizConfigPreloadTimer = null
    }
  },

  shouldResetLandingState() {
    return Boolean(
      this.data.started
      || this.data.current
      || this.data.currentNumber !== 1
      || this.data.selectedOptionIndex !== -1
      || this.data.isOptionLocked
      || (this.data.answers || []).length
    )
  },

  resetLandingState() {
    const questionTotal = this.getQuestionTotal()
    this.setData({
      started: false,
      current: 0,
      currentNumber: 1,
      questionTotal,
      currentQuestion: this.getQuestionView(0),
      selectedOptionIndex: -1,
      isOptionLocked: false,
      ...this.getProgressView(1, questionTotal),
      answers: []
    })
    this.quizStartedAt = 0
    this.quizRunId = ''
  },

  trackHomeView() {
    const currentTime = Date.now()
    if (this._lastHomeViewTrackAt && currentTime - this._lastHomeViewTrackAt < 5000) return

    this._lastHomeViewTrackAt = currentTime
    this.homeViewId = createEventId('home')
    trackEvent('home_view', { entityId: this.homeViewId })
  },

  onShow() {
    const shouldAutoStart = tt.getStorageSync(QUIZ_AUTOSTART_KEY) === true
    if (shouldAutoStart) {
      tt.setStorageSync(QUIZ_AUTOSTART_KEY, false)
    }

    const tabBar = this.getTabBar && this.getTabBar()
    if (tabBar) {
      tabBar.setData({ selected: 0 })
    }

    this.clearAutoNextTimer()
    if (shouldAutoStart || this.shouldResetLandingState()) {
      this.resetLandingState()
    }
    this.trackHomeView()

    if (shouldAutoStart) {
      this.startQuiz()
    }
  },

  openLimitedReward() {
    tt.navigateTo({ url: '/subpkg/beta-benefit/beta-benefit' })
  },

  closeBetaBenefitFloat() {
    this.setData({ showBetaBenefitFloat: false })
  },

  async startQuiz() {
    this.clearAutoNextTimer()
    if (this.quizConfigPreloadTimer) {
      clearTimeout(this.quizConfigPreloadTimer)
      this.quizConfigPreloadTimer = null
    }
    if (!this._hasLoadedConfig) {
      await this.loadBackendConfig()
    }
    this.beginQuizFlow()
  },

  beginQuizFlow() {
    const questionTotal = this.getQuestionTotal()
    this.setData({
      started: true,
      current: 0,
      currentNumber: 1,
      questionTotal,
      currentQuestion: this.getQuestionView(0),
      selectedOptionIndex: -1,
      isOptionLocked: false,
      ...this.getProgressView(1, questionTotal),
      answers: []
    })
    this.quizStartedAt = Date.now()
    this.quizRunId = createEventId('quiz')
    const user = this.currentUser || getStoredProfile()
    trackEvent('quiz_start', {
      runId: this.quizRunId,
      userId: user.id || '',
      metadata: { questionTotal }
    })
  },

  selectOption(event) {
    if (this.data.isOptionLocked) return

    const selectedOptionIndex = Number(event.currentTarget.dataset.index)
    if (!Number.isInteger(selectedOptionIndex)) return
    const isFinalQuestion = this.data.current >= this.data.questions.length - 1

    this.setData({
      selectedOptionIndex,
      currentQuestion: this.getQuestionView(this.data.current, selectedOptionIndex),
      isOptionLocked: !isFinalQuestion
    })

    if (!isFinalQuestion) {
      this.clearAutoNextTimer()
      this.autoNextTimer = setTimeout(() => {
        this.autoNextTimer = null
        this.advanceQuestion()
      }, 500)
    }
  },

  nextQuestion() {
    if (this.data.isOptionLocked && this.autoNextTimer) return
    this.clearAutoNextTimer()
    this.advanceQuestion()
  },

  advanceQuestion() {
    const selectedOptionIndex = this.data.selectedOptionIndex
    const selectedOption = this.data.currentQuestion.options[selectedOptionIndex]
    if (!selectedOption) {
      tt.showToast({ title: '请选择一个答案', icon: 'none' })
      return
    }

    const answers = this.data.answers.slice()
    answers[this.data.current] = selectedOption.type
    const next = this.data.current + 1
    if (next >= this.data.questions.length) {
      const finalType = this.pickType(answers)
      const durationMs = this.quizStartedAt ? Date.now() - this.quizStartedAt : 0
      const user = this.currentUser || getStoredProfile()
      trackEvent('quiz_complete', {
        runId: this.quizRunId || createEventId('quiz'),
        userId: user.id || '',
        entityId: finalType,
        durationMs,
        metadata: { answerCount: answers.length }
      })
      tt.setStorageSync('ming_profile_type', finalType)
      this.savePendingTestRecord(finalType, answers)
      tt.navigateTo({ url: '/subpkg/reveal/reveal?type=' + finalType })
      return
    }
    const nextAnswer = answers[next]
    const nextSelectedOptionIndex = (this.data.questions[next].options || [])
      .findIndex(option => option.type === nextAnswer)

    this.setData({
      answers,
      current: next,
      currentNumber: next + 1,
      currentQuestion: this.getQuestionView(next, nextSelectedOptionIndex),
      selectedOptionIndex: nextSelectedOptionIndex,
      isOptionLocked: false,
      ...this.getProgressView(next + 1, this.data.questionTotal)
    })
  },

  previousQuestion() {
    if (this.data.current <= 0) return
    this.clearAutoNextTimer()

    const answers = this.data.answers.slice()
    const selectedOption = this.data.currentQuestion.options[this.data.selectedOptionIndex]
    if (selectedOption) {
      answers[this.data.current] = selectedOption.type
    }

    const previous = this.data.current - 1
    const previousAnswer = answers[previous]
    const selectedOptionIndex = (this.data.questions[previous].options || [])
      .findIndex(option => option.type === previousAnswer)

    this.setData({
      answers,
      current: previous,
      currentNumber: previous + 1,
      currentQuestion: this.getQuestionView(previous, selectedOptionIndex),
      selectedOptionIndex,
      isOptionLocked: false,
      ...this.getProgressView(previous + 1, this.data.questionTotal)
    })
  },

  clearAutoNextTimer() {
    if (!this.autoNextTimer) return
    clearTimeout(this.autoNextTimer)
    this.autoNextTimer = null
  },

  pickType(answers) {
    const { ranked, hasAdvancedScores } = calculateIdentityScores(
      answers,
      this.data.questions,
      this.data.identityCards
    )
    if (hasAdvancedScores && ranked.length && ranked[0].score > 0) {
      return ranked[0].type
    }
    return fallbackPickType(answers)
  },

  buildTestRecord(finalType, answers) {
    const user = this.currentUser || getStoredProfile()
    const identity = (this.data.identityCards || []).find(item => item.type === finalType) || {}
    const identityName = identity.title || identity.name || finalType
    const profile = (identity && identity.result) || identity || {}
    const outfits = Array.isArray(profile.outfits) ? profile.outfits : []
    const primaryOutfit = outfits[0] || {}
    const matchPercent = getMatchPercent(finalType, answers, this.data.questions, this.data.identityCards)
    const answerDetails = answers.map((answerType, index) => {
      const question = this.data.questions[index] || {}
      const option = (question.options || []).find(item => item.type === answerType) || {}
      const title = question.title || (Array.isArray(question.titleLines) ? question.titleLines.join('') : '')
      return {
        questionId: question.id || `q${index + 1}`,
        question: title || `第${index + 1}题`,
        answer: option.text || answerType,
        type: answerType
      }
    })

    return {
      recordId: `tr-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      userId: user.id || '',
      openid: user.openid || '',
      unionid: user.unionid || '',
      clientId: user.clientId || '',
      nickname: user.name || user.nickname || '抖音用户',
      phone: user.boundPhone || user.phone || '',
      identityType: finalType,
      identityName,
      avatar: user.avatar || user.avatarUrl || '',
      avatarUrl: user.avatar || user.avatarUrl || '',
      outfit: primaryOutfit.name || identity.costume || '马面裙',
      feature: (Array.isArray(identity.keywords) && identity.keywords.length)
        ? identity.keywords.join('，')
        : '温婉端庄，典雅大方',
      matchPercent,
      answerCount: answers.length,
      score: answers.length,
      duration: this.quizStartedAt ? Math.max(1, Math.round((Date.now() - this.quizStartedAt) / 1000)) : 0,
      status: '已完成',
      createdAt: formatDateTime(),
      answers: answerDetails,
      result: {
        type: finalType,
        title: identityName,
        avatar: identity.image || '',
        outfit: primaryOutfit.name || identity.costume || '',
        feature: (Array.isArray(identity.keywords) && identity.keywords.length)
          ? identity.keywords.join('，')
          : '',
        matchPercent
      },
      source: 'quiz-page'
    }
  },

  savePendingTestRecord(finalType, answers) {
    const record = this.buildTestRecord(finalType, answers)
    savePendingQuizResult(record)
  },

  returnQuizHome() {
    this.clearAutoNextTimer()
    this.resetLandingState()
  },

  restart() {
    this.clearAutoNextTimer()
    const questionTotal = this.getQuestionTotal()
    this.setData({
      current: 0,
      currentNumber: 1,
      questionTotal,
      currentQuestion: this.getQuestionView(0),
      selectedOptionIndex: -1,
      isOptionLocked: false,
      ...this.getProgressView(1, questionTotal),
      answers: []
    })
  }
})
