const { landing, answerPage, questions, identityCards } = require('../../data/quiz')
const { withAssetUrls } = require('../../utils/assets')
const { loadQuizConfig } = require('../../services/quiz-config')
const { syncTestRecord } = require('../../services/test-record-sync')
const { createEventId, trackEvent } = require('../../services/analytics')

const landingView = withAssetUrls(landing)
const answerPageView = withAssetUrls(answerPage)
const questionsView = withAssetUrls(questions)
const identityCardsView = withAssetUrls(identityCards)

const pad = value => String(value).padStart(2, '0')

const formatDateTime = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`

const getMatchPercent = (finalType, answers) => {
  const safeAnswers = Array.isArray(answers) ? answers : []
  if (!safeAnswers.length) return 92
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
  const tipTitle = question.tipTitle || answerPageData.tipTitle || ''
  const tipText = question.tipText || answerPageData.tipText || ''
  const options = (question.options || []).map((option, optionIndex) => ({
    ...option,
    label: option.label || String.fromCharCode(65 + optionIndex),
    image: option.image || '',
    selected: optionIndex === selectedOptionIndex
  }))

  return Object.assign({}, question, { titleLines, prologue, tipTitle, tipText, options })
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
    started: false,
    landing: landingView,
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

  async loadBackendConfig() {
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
      const questionTotal = getQuestionTotal(nextAnswerPage, nextQuestions)

      this.setData({
        landing: nextLanding,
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
    } catch (error) {
      console.warn('璇诲彇娴嬭瘯椤靛悗鍙伴厤缃け璐ワ紝浣跨敤榛樿閰嶇疆', error)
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
  },

  onShow() {
    const tabBar = this.getTabBar && this.getTabBar()
    if (tabBar) {
      tabBar.setData({ selected: 0 })
    }

    this.clearAutoNextTimer()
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
    this.homeViewId = createEventId('home')
    trackEvent('home_view', { entityId: this.homeViewId })
  },

  startQuiz() {
    this.clearAutoNextTimer()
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
    trackEvent('quiz_start', {
      runId: this.quizRunId,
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
      wx.showToast({ title: '请选择一个答案', icon: 'none' })
      return
    }

    const answers = this.data.answers.slice()
    answers[this.data.current] = selectedOption.type
    const next = this.data.current + 1
    if (next >= this.data.questions.length) {
      const finalType = this.pickType(answers)
      const durationMs = this.quizStartedAt ? Date.now() - this.quizStartedAt : 0
      trackEvent('quiz_complete', {
        runId: this.quizRunId || createEventId('quiz'),
        entityId: finalType,
        durationMs,
        metadata: { answerCount: answers.length }
      })
      wx.setStorageSync('ming_profile_type', finalType)
      this.reportTestRecord(finalType, answers)
      wx.navigateTo({ url: '/subpkg/reveal/reveal?type=' + finalType })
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
    const scores = answers.reduce((all, type) => {
      all[type] = (all[type] || 0) + 1
      return all
    }, {})
    return Object.keys(scores).sort((a, b) => scores[b] - scores[a])[0] || 'bright'
  },

  reportTestRecord(finalType, answers) {
    const identity = (this.data.identityCards || []).find(item => item.type === finalType) || {}
    const identityName = identity.title || identity.name || finalType
    const profile = (identity && identity.result) || identity || {}
    const outfits = Array.isArray(profile.outfits) ? profile.outfits : []
    const primaryOutfit = outfits[0] || {}
    const matchPercent = getMatchPercent(finalType, answers)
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

    syncTestRecord({
      recordId: `tr-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      userId: 'local-miniapp-user',
      nickname: '小程序用户',
      identityType: finalType,
      identityName,
      avatar: identity.image || '',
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
    }).catch(error => {
      console.warn('同步测试记录失败', error)
    })
  },

  returnQuizHome() {
    this.clearAutoNextTimer()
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
