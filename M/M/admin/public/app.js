const { createApp } = Vue

const clone = value => JSON.parse(JSON.stringify(value || {}))
const ensureArray = value => (Array.isArray(value) ? value : [])
const nowText = () => {
  const date = new Date()
  const pad = value => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const emptyConfig = () => ({
  quiz: {
    landing: { stats: [] },
    answerPage: { optionGridStyle: {}, actionStyle: {} },
    questions: [],
    identityCards: []
  },
  atlas: {
    pageImages: {},
    modeFilters: [],
    categoryFilters: []
  },
  details: {},
  results: {
    resultPage: { poster: {}, defaultTagImages: [], defaultOutfits: [] },
    profiles: {}
  },
  mine: {
    pageImages: {},
    user: {},
    favorites: [],
    records: [],
    features: []
  },
  qrcode: {}
})

const emptyManagement = () => ({
  dashboard: { title: '大明衣冠局后台', subtitle: '小程序运营管理后台', notices: [] },
  analytics: {
    todayUsers: 0,
    quizCompletions: 0,
    favoriteCount: 0,
    posterSaves: 0,
    qrcodeScans: 0,
    shares: 0,
    sevenDayTrend: [0, 0, 0, 0, 0, 0, 0]
  },
  users: [],
  testRecords: [],
  roles: [],
  accounts: [],
  logs: []
})

createApp({
  data() {
    return {
      origin: window.location.origin,
      activeMenu: 'dashboard',
      settingsPanel: 'atlas',
      keyword: '',
      userFilters: {
        nickname: '',
        phone: '',
        status: '',
        registeredFrom: '',
        registeredTo: ''
      },
      userPage: 1,
      userPageSize: 10,
      selectedUserIds: [],
      activeUser: null,
      recordFilters: {
        nickname: '',
        phone: '',
        identity: '',
        status: '',
        dateFrom: '',
        dateTo: ''
      },
      recordPage: 1,
      recordPageSize: 10,
      selectedRecordIds: [],
      activeTestRecord: null,
      atlasFilters: {
        name: '',
        tag: '',
        id: ''
      },
      atlasPage: 1,
      atlasPageSize: 10,
      selectedAtlasIds: [],
      activeAtlasDraft: null,
      activeAtlasOriginalId: '',
      message: '',
      messageType: 'success',
      messageTimer: null,
      config: emptyConfig(),
      management: emptyManagement(),
      activeDetailId: 'mamian',
      detailDraft: { id: 'mamian', name: '', topSection: { images: [] }, pageImages: {} },
      activeResultType: 'elegant',
      resultDraft: { type: 'elegant', name: '', result: { poster: {}, tagImages: [], outfits: [] } },
      uploadFolder: 'common',
      uploadedUrl: '',
      menuItems: [
        { key: 'dashboard', label: '首页', icon: '⌂', group: '总览' },
        { key: 'users', label: '用户管理', icon: '人', group: '用户' },
        { key: 'testRecords', label: '测试记录', icon: '测', group: '数据' },
        { key: 'atlas', label: '图鉴管理', icon: '册', group: '内容' },
        { key: 'settings', label: '系统配置', icon: '设', group: '配置' },
        { key: 'analytics', label: '统计分析', icon: '数', group: '数据' },
        { key: 'permissions', label: '权限和账号分配', icon: '权', group: '权限' },
        { key: 'logs', label: '操作日志', icon: '志', group: '审计' }
      ],
      settingTabs: [
        { key: 'atlas', label: '图鉴页' },
        { key: 'detail', label: '详情页' },
        { key: 'quiz', label: '测试页' },
        { key: 'result', label: '结果/海报' },
        { key: 'mine', label: '个人中心' },
        { key: 'qrcode', label: '二维码' },
        { key: 'upload', label: '图片上传' }
      ],
      quizLandingImageFields: [
        { key: 'backgroundImage', label: '首页背景图' },
        { key: 'paperBackgroundImage', label: '首页纸张背景' },
        { key: 'buttonImage', label: '开始按钮图' },
        { key: 'hotBadgeImage', label: '热门角标图' },
        { key: 'audienceIconImage', label: '参与人数图标' },
        { key: 'dividerImage', label: '标题分割图' },
        { key: 'ctaDividerImage', label: '按钮下分割图' },
        { key: 'portraitImage', label: '身份卡主图' }
      ],
      quizAnswerImageFields: [
        { key: 'backgroundImage', label: '答题背景图' },
        { key: 'introFrameImage', label: '题目装饰框' },
        { key: 'tipImage', label: '提示框背景' }
      ],
      quizOptionImageFields: [
        { key: 'frameImage', label: '选项未选中框' },
        { key: 'selectedFrameImage', label: '选项选中框' },
        { key: 'checkImage', label: '选中标记' }
      ],
      quizActionImageFields: [
        { key: 'homeImage', label: '返回首页按钮' },
        { key: 'nextImage', label: '下一步按钮' },
        { key: 'previousImage', label: '上一题按钮' },
        { key: 'middleNextImage', label: '中间下一题按钮' },
        { key: 'revealImage', label: '揭晓按钮' }
      ],
      atlasPageImageFields: [
        { key: 'topBg', label: '顶部背景' },
        { key: 'title', label: '图鉴标题图' },
        { key: 'searchBox', label: '搜索框背景' },
        { key: 'searchButton', label: '搜索按钮' },
        { key: 'infoBg', label: '分类提示背景' },
        { key: 'itemFrame', label: '服饰卡片背景框' }
      ],
      detailPageImageFields: [
        { key: 'pageBg', label: '页面背景' },
        { key: 'topPanelBg', label: '顶部大背景框' },
        { key: 'panelNarrowBg', label: '窄背景框' },
        { key: 'panelWideBg', label: '宽背景框' },
        { key: 'sectionIcon', label: '栏目标题图标' },
        { key: 'culturePanelBg', label: '文化解读背景框' },
        { key: 'outfitPanelBg', label: '适合搭配背景框' },
        { key: 'relatedPanelBg', label: '相关推荐背景框' },
        { key: 'actionWardrobe', label: '加入衣柜按钮' },
        { key: 'actionFavorite', label: '收藏图鉴按钮' },
        { key: 'actionShare', label: '分享按钮' },
        { key: 'actionRelated', label: '查看同类按钮' }
      ],
      resultPageImageFields: [
        { key: 'backgroundImage', label: '结果页背景' },
        { key: 'identityBadgeImage', label: '身份标签图' },
        { key: 'heroFrameImage', label: '主图背景框' },
        { key: 'interpretationBackgroundImage', label: '解读背景框' },
        { key: 'outfitTitleImage', label: '穿搭标题图' },
        { key: 'outfitCardBackgroundImage', label: '穿搭卡片背景' },
        { key: 'shareHeadingImage', label: '分享标题图' },
        { key: 'retestButtonImage', label: '再测一次按钮' },
        { key: 'shareButtonImage', label: '保存/分享按钮' },
        { key: 'defaultHeroImage', label: '默认场景图' },
        { key: 'defaultCharacterImage', label: '默认人物图' }
      ],
      posterImageFields: [
        { key: 'identityImage', label: '海报身份图' },
        { key: 'bottomImage', label: '海报二维码底栏' },
        { key: 'brandImage', label: '海报品牌底栏' },
        { key: 'qrcode', label: '二维码占位图' }
      ],
      resultProfileImageFields: [
        { key: 'heroImage', label: '身份场景图' },
        { key: 'characterImage', label: '身份人物图' },
        { key: 'sharePortrait', label: '分享图' }
      ],
      minePageImageFields: [
        { key: 'pageBg', label: '个人中心背景' },
        { key: 'avatarEdit', label: '头像编辑图标' },
        { key: 'identityPillIcon', label: '身份胶囊图标' },
        { key: 'sectionBg', label: '栏目背景框' },
        { key: 'sectionIcon', label: '栏目标题图标' },
        { key: 'favoriteSummaryIcon', label: '收藏服饰图标' },
        { key: 'bottomLotus', label: '收藏页底部莲花' },
        { key: 'recordTestIcon', label: '测试记录图标' },
        { key: 'recordHistoryIcon', label: '浏览历史图标' }
      ]
    }
  },

  computed: {
    activeMenuItem() {
      return this.menuItems.find(item => item.key === this.activeMenu) || this.menuItems[0]
    },
    detailOptions() {
      return Object.values(this.config.details || {}).filter(item => item && !item.deleted)
    },
    resultTypes() {
      return Object.keys((this.config.results || {}).profiles || {})
    },
    atlasRows() {
      return Object.values(this.config.details || {})
        .filter(item => item && !item.deleted)
        .map(item => {
          const topSection = {
            images: [],
            tags: [],
            ...(item.topSection || {})
          }
          topSection.images = ensureArray(topSection.images)
          topSection.tags = ensureArray(topSection.tags)
          return {
            ...item,
            topSection,
            pageImages: item.pageImages || {}
          }
        })
    },
    filteredAtlasRows() {
      const keyword = this.keyword.trim().toLowerCase()
      const filters = this.atlasFilters
      return this.atlasRows.filter(item => {
        const tags = ensureArray(item.topSection.tags).join(' ')
        const text = [
          item.id,
          item.name,
          item.topSection.title,
          item.topSection.subtitle,
          item.topSection.description,
          tags
        ].join(' ').toLowerCase()
        if (keyword && !text.includes(keyword)) return false
        if (filters.id && !String(item.id || '').includes(filters.id)) return false
        if (filters.name && !`${item.name || ''}${item.topSection.title || ''}`.includes(filters.name)) return false
        if (filters.tag && !tags.includes(filters.tag)) return false
        return true
      })
    },
    totalAtlasPages() {
      return Math.max(1, Math.ceil(this.filteredAtlasRows.length / this.atlasPageSize))
    },
    pagedAtlasRows() {
      const start = (this.atlasPage - 1) * this.atlasPageSize
      return this.filteredAtlasRows.slice(start, start + this.atlasPageSize)
    },
    visibleAtlasPages() {
      const total = this.totalAtlasPages
      const start = Math.max(1, Math.min(this.atlasPage - 2, Math.max(1, total - 4)))
      return Array.from({ length: Math.min(5, total) }, (_, index) => start + index)
    },
    allPagedAtlasSelected() {
      return this.pagedAtlasRows.length > 0 && this.pagedAtlasRows.every(item => this.selectedAtlasIds.includes(item.id))
    },
    recentLogs() {
      return ensureArray(this.management.logs).slice(0, 5)
    },
    filteredUsers() {
      const keyword = this.keyword.trim().toLowerCase()
      const filters = this.userFilters
      return this.management.users.filter(user => {
        const text = `${user.nickname}${user.phone}${user.boundPhone}${user.identity}${user.role}${user.status}`.toLowerCase()
        const phone = user.boundPhone || user.phone || ''
        const registeredAt = user.registeredAt || user.registerTime || ''
        if (keyword && !text.includes(keyword)) return false
        if (filters.nickname && !String(user.nickname || '').includes(filters.nickname)) return false
        if (filters.phone && !String(phone).includes(filters.phone)) return false
        if (filters.status && user.status !== filters.status) return false
        if (filters.registeredFrom && registeredAt && registeredAt < filters.registeredFrom) return false
        if (filters.registeredTo && registeredAt && registeredAt > filters.registeredTo) return false
        return true
      })
    },
    totalUserPages() {
      return Math.max(1, Math.ceil(this.filteredUsers.length / this.userPageSize))
    },
    pagedUsers() {
      const start = (this.userPage - 1) * this.userPageSize
      return this.filteredUsers.slice(start, start + this.userPageSize)
    },
    visibleUserPages() {
      const total = this.totalUserPages
      const start = Math.max(1, Math.min(this.userPage - 2, Math.max(1, total - 4)))
      return Array.from({ length: Math.min(5, total) }, (_, index) => start + index)
    },
    allPagedUsersSelected() {
      return this.pagedUsers.length > 0 && this.pagedUsers.every(user => this.selectedUserIds.includes(user.id))
    },
    testRecordRows() {
      return ensureArray(this.management.testRecords).map((record, index) => {
        const answers = ensureArray(record.answers)
        const user = ensureArray(this.management.users).find(item => (
          item.id === record.userId
          || (record.openid && item.openid === record.openid)
          || (record.phone && (item.boundPhone === record.phone || item.phone === record.phone))
        )) || {}
        const identityName = record.identityName
          || record.identity
          || (record.result && (record.result.title || record.result.name))
          || '-'
        return {
          ...record,
          id: record.id || `record-${index + 1}`,
          userId: record.userId || user.id || '-',
          nickname: record.nickname || user.nickname || '未命名用户',
          phone: record.boundPhone || record.phone || user.boundPhone || user.phone || '',
          identityName,
          identityType: record.identityType || record.type || record.resultType || '-',
          score: Number(record.score ?? answers.length ?? 0),
          answerCount: Number(record.answerCount ?? answers.length ?? 0),
          durationText: record.durationText || (record.duration ? `${record.duration}秒` : '-'),
          status: record.status || '有效',
          source: record.source || user.source || 'miniapp',
          createdAt: record.createdAt || record.finishedAt || record.time || '-',
          answers
        }
      })
    },
    filteredTestRecords() {
      const keyword = this.keyword.trim().toLowerCase()
      const filters = this.recordFilters
      return this.testRecordRows.filter(record => {
        const text = [
          record.id,
          record.userId,
          record.nickname,
          record.phone,
          record.identityName,
          record.identityType,
          record.status,
          record.source
        ].join(' ').toLowerCase()
        const createdAt = record.createdAt || ''
        if (keyword && !text.includes(keyword)) return false
        if (filters.nickname && !String(record.nickname || '').includes(filters.nickname)) return false
        if (filters.phone && !String(record.phone || '').includes(filters.phone)) return false
        if (filters.identity && !`${record.identityName || ''}${record.identityType || ''}`.includes(filters.identity)) return false
        if (filters.status && record.status !== filters.status) return false
        if (filters.dateFrom && createdAt && createdAt < filters.dateFrom) return false
        if (filters.dateTo && createdAt && createdAt.slice(0, 10) > filters.dateTo) return false
        return true
      })
    },
    totalRecordPages() {
      return Math.max(1, Math.ceil(this.filteredTestRecords.length / this.recordPageSize))
    },
    pagedTestRecords() {
      const start = (this.recordPage - 1) * this.recordPageSize
      return this.filteredTestRecords.slice(start, start + this.recordPageSize)
    },
    visibleRecordPages() {
      const total = this.totalRecordPages
      const start = Math.max(1, Math.min(this.recordPage - 2, Math.max(1, total - 4)))
      return Array.from({ length: Math.min(5, total) }, (_, index) => start + index)
    },
    allPagedRecordsSelected() {
      return this.pagedTestRecords.length > 0 && this.pagedTestRecords.every(record => this.selectedRecordIds.includes(record.id))
    },
    filteredLogs() {
      const keyword = this.keyword.trim().toLowerCase()
      if (!keyword) return this.management.logs
      return this.management.logs.filter(log => (
        `${log.operator}${log.module}${log.action}${log.result}`.toLowerCase().includes(keyword)
      ))
    },
    statCards() {
      const analytics = this.management.analytics
      return [
        { label: '今日用户', value: analytics.todayUsers, icon: '人', tone: 'blue' },
        { label: '完成测试', value: analytics.quizCompletions, icon: '测', tone: 'green' },
        { label: '总收藏', value: analytics.favoriteCount, icon: '藏', tone: 'purple' },
        { label: '保存海报', value: analytics.posterSaves, icon: '报', tone: 'orange' },
        { label: '扫码次数', value: analytics.qrcodeScans, icon: '码', tone: 'cyan' },
        { label: '分享次数', value: analytics.shares, icon: '享', tone: 'violet' }
      ]
    },
    editableAnalytics() {
      return [
        { key: 'todayUsers', label: '今日用户', icon: '人', tone: 'blue' },
        { key: 'quizCompletions', label: '完成测试', icon: '测', tone: 'green' },
        { key: 'favoriteCount', label: '总收藏', icon: '藏', tone: 'purple' },
        { key: 'posterSaves', label: '保存海报', icon: '报', tone: 'orange' },
        { key: 'qrcodeScans', label: '扫码次数', icon: '码', tone: 'cyan' },
        { key: 'shares', label: '分享次数', icon: '享', tone: 'violet' }
      ]
    }
  },

  async mounted() {
    await this.loadAll()
  },

  methods: {
    notify(text, type = 'success') {
      this.message = text
      this.messageType = type
      window.clearTimeout(this.messageTimer)
      this.messageTimer = window.setTimeout(() => {
        this.message = ''
      }, 2600)
    },

    async request(url, options = {}) {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...(options.body && !(options.body instanceof File) ? { 'Content-Type': 'application/json' } : {}),
          ...(options.headers || {})
        }
      })
      const payload = await response.json()
      if (!response.ok || payload.code !== 0) {
        throw new Error(payload.message || '请求失败')
      }
      return payload.data
    },

    async loadAll() {
      try {
        const [config, management] = await Promise.all([
          this.request('/api/admin/config'),
          this.request('/api/admin/management')
        ])
        this.config = this.normalizeConfig(config)
        this.management = this.normalizeManagement(management)
        this.syncDetailDraft()
        this.syncResultDraft()
        this.notify('后台数据已刷新')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    normalizeConfig(config) {
      const base = emptyConfig()
      const next = {
        ...base,
        ...(config || {})
      }

      next.quiz = {
        ...base.quiz,
        ...(next.quiz || {}),
        landing: {
          ...base.quiz.landing,
          ...(((next.quiz || {}).landing) || {})
        },
        answerPage: {
          ...base.quiz.answerPage,
          ...(((next.quiz || {}).answerPage) || {}),
          optionGridStyle: {
            ...base.quiz.answerPage.optionGridStyle,
            ...((((next.quiz || {}).answerPage || {}).optionGridStyle) || {})
          },
          actionStyle: {
            ...base.quiz.answerPage.actionStyle,
            ...((((next.quiz || {}).answerPage || {}).actionStyle) || {})
          }
        },
        questions: ensureArray((next.quiz || {}).questions),
        identityCards: ensureArray((next.quiz || {}).identityCards)
      }

      next.atlas = {
        ...base.atlas,
        ...(next.atlas || {}),
        pageImages: { ...base.atlas.pageImages, ...(((next.atlas || {}).pageImages) || {}) },
        modeFilters: ensureArray((next.atlas || {}).modeFilters),
        categoryFilters: ensureArray((next.atlas || {}).categoryFilters)
      }

      next.details = next.details || {}
      next.results = {
        ...base.results,
        ...(next.results || {}),
        resultPage: {
          ...base.results.resultPage,
          ...(((next.results || {}).resultPage) || {}),
          poster: {
            ...base.results.resultPage.poster,
            ...((((next.results || {}).resultPage || {}).poster) || {})
          }
        },
        profiles: ((next.results || {}).profiles) || {}
      }

      next.mine = {
        ...base.mine,
        ...(next.mine || {}),
        pageImages: { ...base.mine.pageImages, ...(((next.mine || {}).pageImages) || {}) },
        user: { ...base.mine.user, ...(((next.mine || {}).user) || {}) },
        favorites: ensureArray((next.mine || {}).favorites),
        records: ensureArray((next.mine || {}).records),
        features: ensureArray((next.mine || {}).features)
      }

      next.qrcode = { ...base.qrcode, ...(next.qrcode || {}) }
      return next
    },

    normalizeManagement(management) {
      const base = emptyManagement()
      const next = {
        ...base,
        ...(management || {})
      }
      next.dashboard = {
        ...base.dashboard,
        ...(next.dashboard || {}),
        notices: ensureArray((next.dashboard || {}).notices)
      }
      next.analytics = {
        ...base.analytics,
        ...(next.analytics || {}),
        sevenDayTrend: ensureArray((next.analytics || {}).sevenDayTrend).length
          ? ensureArray((next.analytics || {}).sevenDayTrend)
          : base.analytics.sevenDayTrend
      }
      next.users = ensureArray(next.users).map((user, index) => ({
        id: user.id || `u-${index + 1}`,
        nickname: user.nickname || user.name || '未命名用户',
        phone: user.boundPhone || user.phone || '',
        boundPhone: user.boundPhone || user.phone || '',
        registeredAt: user.registeredAt || user.registerTime || '2026-06-24',
        favoriteCount: Number(user.favoriteCount || 0),
        quizCount: Number(user.quizCount || user.testCount || 0),
        status: user.status || '正常',
        lastActive: user.lastActive || user.lastActiveAt || '-',
        identity: user.identity || '-',
        role: user.role || '普通用户',
        avatar: user.avatar || '',
        openid: user.openid || '',
        source: user.source || 'miniapp',
        remark: user.remark || ''
      }))
      next.testRecords = ensureArray(next.testRecords).map((record, index) => ({
        id: record.id || `record-${index + 1}`,
        userId: record.userId || '',
        openid: record.openid || '',
        nickname: record.nickname || '',
        phone: record.boundPhone || record.phone || '',
        boundPhone: record.boundPhone || record.phone || '',
        identityName: record.identityName || record.identity || '',
        identityType: record.identityType || record.type || record.resultType || '',
        score: Number(record.score || 0),
        answerCount: Number(record.answerCount || ensureArray(record.answers).length || 0),
        duration: Number(record.duration || 0),
        durationText: record.durationText || '',
        status: record.status || '有效',
        createdAt: record.createdAt || record.finishedAt || record.time || '',
        source: record.source || 'miniapp',
        answers: ensureArray(record.answers),
        result: record.result || {},
        remark: record.remark || ''
      }))
      next.roles = ensureArray(next.roles).map(role => ({
        ...role,
        permissionText: ensureArray(role.permissions).join('，')
      }))
      next.accounts = ensureArray(next.accounts)
      next.logs = ensureArray(next.logs)
      return next
    },

    managementPayload() {
      const payload = clone(this.management)
      payload.roles = ensureArray(payload.roles).map(role => ({
        ...role,
        permissions: String(role.permissionText || '')
          .split(/[，,]/)
          .map(item => item.trim())
          .filter(Boolean)
      }))
      return payload
    },

    async saveManagement(options = {}) {
      try {
        const saved = await this.request('/api/admin/management', {
          method: 'PUT',
          body: JSON.stringify(this.managementPayload())
        })
        this.management = this.normalizeManagement(saved)
        if (!options.silent) this.notify('管理数据已保存')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    recordLog(module, action) {
      this.management.logs.unshift({
        id: `log-${Date.now()}`,
        time: nowText(),
        operator: 'admin',
        module,
        action,
        ip: '127.0.0.1',
        result: '成功'
      })
      this.management.logs = this.management.logs.slice(0, 80)
    },

    async saveCurrentSettings() {
      const map = {
        quiz: this.saveQuiz,
        atlas: this.saveAtlas,
        detail: this.saveDetail,
        result: this.saveResult,
        mine: this.saveMine,
        qrcode: this.saveQrcode,
        upload: async () => this.notify('图片上传不需要单独保存')
      }
      await (map[this.settingsPanel] || this.saveAtlas).call(this)
    },

    async saveQuiz() {
      try {
        this.config.quiz = await this.request('/api/admin/quiz', {
          method: 'PUT',
          body: JSON.stringify(this.config.quiz)
        })
        this.recordLog('系统配置', '保存测试页配置')
        await this.saveManagement({ silent: true })
        this.notify('测试页配置已保存')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    async saveAtlas() {
      try {
        this.config.atlas = await this.request('/api/admin/atlas', {
          method: 'PUT',
          body: JSON.stringify(this.config.atlas)
        })
        this.recordLog('系统配置', '保存图鉴页配置')
        await this.saveManagement({ silent: true })
        this.notify('图鉴页配置已保存')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    async saveDetail() {
      try {
        const id = this.activeDetailId || this.detailDraft.id
        const saved = await this.request(`/api/admin/details/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify({ ...this.detailDraft, id })
        })
        this.config.details[id] = saved
        this.recordLog('图鉴管理', `保存详情：${saved.name || id}`)
        await this.saveManagement({ silent: true })
        this.notify('详情页配置已保存')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    async saveResult() {
      try {
        this.config.results.resultPage = await this.request('/api/admin/results/page', {
          method: 'PUT',
          body: JSON.stringify(this.config.results.resultPage)
        })
        const type = this.activeResultType || this.resultDraft.type
        const saved = await this.request(`/api/admin/results/${encodeURIComponent(type)}`, {
          method: 'PUT',
          body: JSON.stringify({ ...this.resultDraft, type })
        })
        this.config.results.profiles[type] = saved
        this.recordLog('系统配置', `保存结果/海报：${saved.name || type}`)
        await this.saveManagement({ silent: true })
        this.notify('结果页和海报配置已保存')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    async saveMine() {
      try {
        this.config.mine = await this.request('/api/admin/mine', {
          method: 'PUT',
          body: JSON.stringify(this.config.mine)
        })
        this.recordLog('系统配置', '保存个人中心配置')
        await this.saveManagement({ silent: true })
        this.notify('个人中心配置已保存')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    async saveQrcode() {
      try {
        this.config.qrcode = await this.request('/api/admin/qrcode', {
          method: 'PUT',
          body: JSON.stringify(this.config.qrcode)
        })
        this.recordLog('系统配置', '保存二维码配置')
        await this.saveManagement({ silent: true })
        this.notify('二维码配置已保存')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    syncDetailDraft() {
      const keys = Object.keys(this.config.details || {})
      if (!keys.includes(this.activeDetailId)) this.activeDetailId = keys[0] || 'mamian'
      const detail = clone(this.config.details[this.activeDetailId] || { id: this.activeDetailId, name: '', topSection: {}, pageImages: {} })
      detail.topSection = {
        images: [],
        ...(detail.topSection || {})
      }
      detail.topSection.images = ensureArray(detail.topSection.images)
      detail.pageImages = detail.pageImages || {}
      this.detailDraft = detail
    },

    normalizeAtlasEditorDraft(item = {}) {
      const draft = clone(item)
      draft.id = draft.id || `detail-${Date.now()}`
      draft.name = draft.name || ''
      draft.topSection = {
        title: draft.name || '',
        subtitle: '',
        tags: [],
        description: '',
        imageMode: 'aspectFill',
        images: [],
        ...(draft.topSection || {})
      }
      draft.topSection.images = ensureArray(draft.topSection.images).slice()
      while (draft.topSection.images.length < 2) draft.topSection.images.push('')
      draft.topSection.tags = ensureArray(draft.topSection.tags)
      draft.tagText = draft.topSection.tags.join('，')
      draft.pageImages = draft.pageImages || {}
      draft.deleted = false
      return draft
    },

    atlasTagText(item) {
      return ensureArray(((item || {}).topSection || {}).tags).join('、')
    },

    searchAtlas() {
      this.atlasPage = 1
      this.selectedAtlasIds = []
    },

    resetAtlasFilters() {
      this.atlasFilters = { name: '', tag: '', id: '' }
      this.atlasPage = 1
      this.selectedAtlasIds = []
    },

    changeAtlasPage(page) {
      this.atlasPage = Math.min(Math.max(1, page), this.totalAtlasPages)
      this.selectedAtlasIds = []
    },

    toggleSelectAllAtlas(event) {
      const ids = this.pagedAtlasRows.map(item => item.id)
      if (event.target.checked) {
        this.selectedAtlasIds = Array.from(new Set([...this.selectedAtlasIds, ...ids]))
        return
      }
      this.selectedAtlasIds = this.selectedAtlasIds.filter(id => !ids.includes(id))
    },

    addAtlasRow() {
      this.activeAtlasOriginalId = ''
      this.activeAtlasDraft = this.normalizeAtlasEditorDraft({
        id: `detail-${Date.now()}`,
        name: '新图鉴',
        topSection: {
          title: '新图鉴',
          subtitle: '',
          tags: [],
          description: '',
          images: []
        },
        pageImages: {}
      })
    },

    editAtlasRow(item) {
      this.activeAtlasOriginalId = item.id
      this.activeAtlasDraft = this.normalizeAtlasEditorDraft(item)
    },

    closeAtlasEditor() {
      this.activeAtlasDraft = null
      this.activeAtlasOriginalId = ''
    },

    async saveAtlasDraft() {
      try {
        const draft = this.normalizeAtlasEditorDraft(this.activeAtlasDraft || {})
        const id = String(draft.id || '').trim()
        if (!id) {
          this.notify('请填写条目 ID', 'error')
          return
        }

        draft.id = id
        draft.name = String(draft.name || draft.topSection.title || id).trim()
        draft.topSection.title = String(draft.topSection.title || draft.name).trim()
        draft.topSection.subtitle = String(draft.topSection.subtitle || '').trim()
        draft.topSection.description = String(draft.topSection.description || '').trim()
        draft.topSection.imageMode = String(draft.topSection.imageMode || 'aspectFill').trim()
        draft.topSection.tags = String(draft.tagText || '')
          .split(/[，,、\n]/)
          .map(item => item.trim())
          .filter(Boolean)
        draft.topSection.images = ensureArray(draft.topSection.images)
          .map(item => String(item || '').trim())
          .filter(Boolean)
        draft.pageImages = draft.pageImages || {}
        draft.deleted = false
        delete draft.tagText

        const originalId = this.activeAtlasOriginalId
        if (originalId && originalId !== id) {
          await this.request(`/api/admin/details/${encodeURIComponent(originalId)}`, { method: 'DELETE' })
          this.config.details[originalId] = {
            ...(this.config.details[originalId] || {}),
            id: originalId,
            deleted: true
          }
        }

        const saved = await this.request(`/api/admin/details/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(draft)
        })
        this.config.details[id] = saved
        this.recordLog('图鉴管理', `${originalId ? '编辑' : '新增'}图鉴：${saved.name || id}`)
        await this.saveManagement({ silent: true })
        this.closeAtlasEditor()
        this.notify('图鉴条目已保存')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    async deleteAtlasRow(item) {
      try {
        const id = item && item.id
        if (!id) return
        if (!window.confirm(`确认删除图鉴「${item.name || id}」吗？`)) return
        await this.request(`/api/admin/details/${encodeURIComponent(id)}`, { method: 'DELETE' })
        this.config.details[id] = { ...(this.config.details[id] || item), id, deleted: true }
        this.selectedAtlasIds = this.selectedAtlasIds.filter(value => value !== id)
        this.recordLog('图鉴管理', `删除图鉴：${item.name || id}`)
        await this.saveManagement({ silent: true })
        this.notify('图鉴条目已删除')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    async deleteSelectedAtlas() {
      try {
        if (!this.selectedAtlasIds.length) {
          this.notify('请先选择图鉴条目', 'error')
          return
        }
        if (!window.confirm(`确认删除选中的 ${this.selectedAtlasIds.length} 个图鉴吗？`)) return
        const ids = [...this.selectedAtlasIds]
        for (const id of ids) {
          await this.request(`/api/admin/details/${encodeURIComponent(id)}`, { method: 'DELETE' })
          this.config.details[id] = { ...(this.config.details[id] || {}), id, deleted: true }
        }
        this.selectedAtlasIds = []
        this.recordLog('图鉴管理', `批量删除图鉴：${ids.length} 个`)
        await this.saveManagement({ silent: true })
        this.notify('已删除选中的图鉴')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    syncResultDraft() {
      const types = Object.keys((this.config.results || {}).profiles || {})
      if (!types.includes(this.activeResultType)) this.activeResultType = types[0] || 'elegant'
      const profile = clone(this.config.results.profiles[this.activeResultType] || { type: this.activeResultType, name: '', result: {} })
      profile.result = {
        poster: {},
        tagImages: [],
        outfits: [],
        ...(profile.result || {})
      }
      profile.result.poster = profile.result.poster || {}
      this.resultDraft = profile
    },

    editDetail(id) {
      this.activeMenu = 'settings'
      this.settingsPanel = 'detail'
      this.activeDetailId = id
      this.syncDetailDraft()
    },

    addDetail() {
      const id = `detail-${Date.now()}`
      this.config.details[id] = {
        id,
        name: '新图鉴',
        topSection: { title: '新图鉴', subtitle: '', images: [] },
        pageImages: {}
      }
      this.activeDetailId = id
      this.syncDetailDraft()
    },

    addResultProfile() {
      const type = `profile-${Date.now()}`
      this.config.results.profiles[type] = {
        type,
        name: '新身份',
        result: { title: '新身份', subtitle: '', poster: {} }
      }
      this.activeResultType = type
      this.syncResultDraft()
    },

    addUser() {
      this.management.users.unshift({
        id: `u-${Date.now()}`,
        nickname: '新用户',
        phone: '',
        boundPhone: '',
        registeredAt: nowText().slice(0, 10),
        identity: '',
        role: '普通用户',
        favoriteCount: 0,
        quizCount: 0,
        status: '正常',
        lastActive: nowText().slice(0, 10)
      })
    },

    resetUserFilters() {
      this.keyword = ''
      this.userFilters = {
        nickname: '',
        phone: '',
        status: '',
        registeredFrom: '',
        registeredTo: ''
      }
      this.userPage = 1
      this.selectedUserIds = []
    },

    searchUsers() {
      this.userPage = 1
      this.selectedUserIds = []
    },

    changeUserPage(page) {
      this.userPage = Math.min(Math.max(1, page), this.totalUserPages)
      this.selectedUserIds = []
    },

    toggleSelectAllUsers(event) {
      const checked = event.target.checked
      const ids = this.pagedUsers.map(user => user.id)
      if (checked) {
        this.selectedUserIds = Array.from(new Set([...this.selectedUserIds, ...ids]))
        return
      }
      this.selectedUserIds = this.selectedUserIds.filter(id => !ids.includes(id))
    },

    setSelectedUsersStatus(status) {
      if (!this.selectedUserIds.length) {
        this.notify('请先选择用户', 'error')
        return
      }
      this.management.users.forEach(user => {
        if (this.selectedUserIds.includes(user.id)) user.status = status
      })
      this.recordLog('用户管理', `批量设置用户状态：${status}`)
    },

    viewUser(user) {
      this.activeUser = clone(user)
    },

    closeUserDetail() {
      this.activeUser = null
    },

    userStatusClass(status) {
      return status === '禁用' ? 'red' : 'green'
    },

    formatRecordAnswers(record) {
      const answers = ensureArray((record || {}).answers)
      if (!answers.length) return '-'
      return answers.map((item, index) => {
        if (!item || typeof item !== 'object') return `${index + 1}. ${item}`
        const question = item.question || item.questionTitle || item.title || `第 ${index + 1} 题`
        const answer = item.answer || item.option || item.type || item.value || ''
        return `${index + 1}. ${question}：${answer}`
      }).join('\n')
    },

    formatRecordResult(record) {
      const result = (record || {}).result
      if (!result || (typeof result === 'object' && !Object.keys(result).length)) return '-'
      if (typeof result === 'string') return result
      return JSON.stringify(result, null, 2)
    },

    resetRecordFilters() {
      this.keyword = ''
      this.recordFilters = {
        nickname: '',
        phone: '',
        identity: '',
        status: '',
        dateFrom: '',
        dateTo: ''
      }
      this.recordPage = 1
      this.selectedRecordIds = []
    },

    searchRecords() {
      this.recordPage = 1
      this.selectedRecordIds = []
    },

    changeRecordPage(page) {
      this.recordPage = Math.min(Math.max(1, page), this.totalRecordPages)
      this.selectedRecordIds = []
    },

    toggleSelectAllRecords(event) {
      const checked = event.target.checked
      const ids = this.pagedTestRecords.map(record => record.id)
      if (checked) {
        this.selectedRecordIds = Array.from(new Set([...this.selectedRecordIds, ...ids]))
        return
      }
      this.selectedRecordIds = this.selectedRecordIds.filter(id => !ids.includes(id))
    },

    viewTestRecord(record) {
      this.activeTestRecord = clone(record)
    },

    closeTestRecordDetail() {
      this.activeTestRecord = null
    },

    async deleteSelectedRecords() {
      if (!this.selectedRecordIds.length) {
        this.notify('请先选择测试记录', 'error')
        return
      }
      if (!window.confirm(`确定删除 ${this.selectedRecordIds.length} 条测试记录吗？`)) return
      const selectedIds = new Set(this.selectedRecordIds)
      this.management.testRecords = ensureArray(this.management.testRecords).filter(record => !selectedIds.has(record.id))
      this.selectedRecordIds = []
      this.recordLog('测试记录', '批量删除测试记录')
      await this.saveManagement({ silent: true })
      this.notify('测试记录已删除')
    },

    addRole() {
      this.management.roles.push({
        id: `role-${Date.now()}`,
        name: '新角色',
        permissionText: '首页，图鉴管理',
        accountCount: 0,
        status: '启用'
      })
    },

    addAccount() {
      this.management.accounts.push({
        id: `account-${Date.now()}`,
        username: 'new-account',
        displayName: '新账号',
        role: '内容运营',
        status: '启用',
        lastLogin: '-'
      })
    },

    addLog() {
      this.recordLog('操作日志', '手动新增日志')
    },

    firstImage(item) {
      const image = (((item || {}).topSection || {}).images || [])[0] || '/assets/images/home/atlas-card-frame.png'
      if (/^https?:\/\//.test(image) || image.startsWith('/uploads/')) return image
      if (image.startsWith('/assets/') || image.startsWith('/subpkg/')) return `${this.origin}${image}`
      return image
    },

    async handleUpload(event) {
      const file = event.target.files && event.target.files[0]
      if (!file) return
      try {
        const url = `/api/admin/upload?folder=${encodeURIComponent(this.uploadFolder || 'common')}`
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'X-File-Name': file.name },
          body: file
        })
        const payload = await response.json()
        if (!response.ok || payload.code !== 0) throw new Error(payload.message || '上传失败')
        this.uploadedUrl = payload.data.url
        this.recordLog('系统配置', `上传图片：${file.name}`)
        await this.saveManagement({ silent: true })
        this.notify('图片上传成功')
      } catch (error) {
        this.notify(error.message, 'error')
      } finally {
        event.target.value = ''
      }
    }
  }
}).mount('#app')
