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
  legal: {
    agreement: {
      title: '用户协议',
      updatedAt: '2025年06月28日',
      effectiveAt: '2025年06月28日',
      cardBgImage: '/assets/images/legal/agreement-card-bg.png',
      contentHtml: ''
    },
    privacy: {
      title: '隐私协议',
      updatedAt: '2025年06月28日',
      effectiveAt: '2025年06月28日',
      cardBgImage: '/assets/images/legal/agreement-card-bg.png',
      contentHtml: ''
    },
    about: {
      title: '关于我们',
      updatedAt: '',
      effectiveAt: '',
      cardBgImage: '/assets/images/legal/agreement-card-bg.png',
      contentHtml: ''
    }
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
  feedbacks: [],
  roles: [],
  accounts: [],
  logs: []
})

const ADMIN_PERMISSION_OPTIONS = [
  '首页',
  '用户管理',
  '意见反馈',
  '测试记录',
  '题目管理',
  '答题身份',
  '图鉴管理',
  '系统配置',
  '统计分析',
  '权限和账号分配',
  '操作日志'
]

const emptyAnalyticsReport = () => ({
  days: 30,
  from: '',
  to: '',
  generatedAt: '',
  summary: {
    todayActiveUsers: 0,
    periodActiveUsers: 0,
    quizCompletions: 0,
    posterSaves: 0,
    favoriteAdds: 0,
    shareClicks: 0,
    totalEvents: 0
  },
  metrics: [],
  trend: []
})

const ImageUploadField = {
  props: {
    modelValue: { type: String, default: '' },
    label: { type: String, default: '图片' },
    folder: { type: String, default: 'common' },
    uploadHandler: { type: Function, required: true },
    compact: { type: Boolean, default: false },
    guide: { type: Object, default: null }
  },
  emits: ['update:modelValue'],
  data() {
    return {
      uploading: false,
      message: '',
      messageType: ''
    }
  },
  computed: {
    previewUrl() {
      return this.modelValue || ''
    },
    resolvedGuide() {
      if (this.guide) return this.guide
      if (typeof window.resolveImageUploadGuide !== 'function') return null
      return window.resolveImageUploadGuide({ label: this.label, folder: this.folder })
    }
  },
  methods: {
    async selectFile(event) {
      const file = event.target.files && event.target.files[0]
      if (!file) return
      this.uploading = true
      this.message = ''
      try {
        const url = await this.uploadHandler(file, this.folder)
        this.$emit('update:modelValue', url)
        this.message = '上传成功'
        this.messageType = 'success'
      } catch (error) {
        this.message = error.message || '上传失败'
        this.messageType = 'error'
      } finally {
        this.uploading = false
        event.target.value = ''
      }
    },
    clearImage() {
      this.$emit('update:modelValue', '')
      this.message = '已移除，保存配置后生效'
      this.messageType = ''
    }
  },
  template: `
    <div class="image-upload-field" :class="{ compact }">
      <span v-if="!compact" class="image-upload-title">{{ label }}</span>
      <span class="image-upload-control">
        <span class="image-upload-preview" :class="{ empty: !previewUrl }">
          <img v-if="previewUrl" :src="previewUrl" :alt="label">
          <span v-else>暂无图片</span>
        </span>
        <span class="image-upload-actions">
          <span class="image-upload-button" :class="{ disabled: uploading }">
            {{ uploading ? '上传中...' : (previewUrl ? '替换图片' : '选择图片') }}
            <input type="file" accept="image/*" :disabled="uploading" @change="selectFile">
          </span>
          <button v-if="previewUrl" type="button" class="image-remove-button" @click.prevent="clearImage">移除</button>
          <span v-if="resolvedGuide" class="image-upload-guide">
            <span class="image-upload-guide-badges">
              <b>推荐 {{ resolvedGuide.size }}</b>
              <span>比例 {{ resolvedGuide.ratio }}</span>
              <span>{{ resolvedGuide.format }}</span>
            </span>
            <small>{{ resolvedGuide.fit }}</small>
            <small v-if="resolvedGuide.note">{{ resolvedGuide.note }}</small>
            <small>{{ resolvedGuide.maxSize }}</small>
          </span>
          <small v-if="message" class="image-upload-message" :class="messageType">{{ message }}</small>
        </span>
      </span>
    </div>
  `
}

createApp({
  components: { ImageUploadField },
  data() {
    return {
      origin: window.location.origin,
      authReady: false,
      authToken: window.localStorage.getItem('daming-admin-token') || '',
      currentAdmin: null,
      loginForm: {
        username: '',
        password: ''
      },
      loginLoading: false,
      loginError: '',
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
      feedbackFilters: {
        user: '',
        type: '',
        status: '',
        dateFrom: '',
        dateTo: ''
      },
      feedbackPage: 1,
      feedbackPageSize: 10,
      activeFeedback: null,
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
      permissionView: 'roles',
      permissionOptions: ADMIN_PERMISSION_OPTIONS,
      roleFilters: {
        keyword: '',
        permission: '',
        status: ''
      },
      accountFilters: {
        keyword: '',
        roleId: '',
        status: ''
      },
      roleEditorOpen: false,
      roleEditorIndex: -1,
      roleDraft: null,
      accountEditorOpen: false,
      accountEditorIndex: -1,
      accountDraft: null,
      questionFilters: {
        keyword: '',
        identityType: ''
      },
      activeQuestionDraft: null,
      activeQuestionIndex: -1,
      identityFilters: {
        keyword: '',
        theme: ''
      },
      activeIdentityDraft: null,
      activeIdentityOriginalType: '',
      logFilters: {
        operator: '',
        module: '',
        result: '',
        dateFrom: '',
        dateTo: ''
      },
      logPage: 1,
      logPageSize: 10,
      activeLog: null,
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
      analyticsDays: 30,
      analyticsLoading: false,
      analyticsTimer: null,
      liveAnalytics: emptyAnalyticsReport(),
      menuItems: [
        { key: 'dashboard', label: '首页', icon: '⌂', group: '总览' },
        { key: 'users', label: '用户管理', icon: '人', group: '用户' },
        { key: 'feedbacks', label: '意见反馈', icon: '馈', group: '用户' },
        { key: 'testRecords', label: '测试记录', icon: '测', group: '数据' },
        { key: 'questions', label: '题目管理', icon: '题', group: '答题' },
        { key: 'identities', label: '答题身份', icon: '身', group: '答题' },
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
        { key: 'legal', label: '协议配置' },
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
        { key: 'pageBg', label: '个人中心/浏览历史背景' },
        { key: 'avatarEdit', label: '头像编辑图标' },
        { key: 'identityPillIcon', label: '身份胶囊图标' },
        { key: 'sectionBg', label: '栏目背景框' },
        { key: 'sectionIcon', label: '栏目标题图标' },
        { key: 'favoriteSummaryIcon', label: '收藏服饰图标' },
        { key: 'bottomLotus', label: '收藏页底部莲花' },
        { key: 'recordTestIcon', label: '测试记录图标' },
        { key: 'recordHistoryIcon', label: '浏览历史卡片图标' },
        { key: 'historyPageIcon', label: '浏览历史页面图标' },
        { key: 'historyClearIcon', label: '浏览历史清空图标' },
        { key: 'testRecordClearIcon', label: '测试记录清空图标' }
      ]
    }
  },

  computed: {
    visibleMenuItems() {
      return this.menuItems.filter(item => this.canAccessPermission(item.label))
    },
    activeMenuItem() {
      return this.visibleMenuItems.find(item => item.key === this.activeMenu) || this.visibleMenuItems[0] || this.menuItems[0]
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
    filteredRoles() {
      const filters = this.roleFilters
      const keyword = String(filters.keyword || '').trim().toLowerCase()
      return ensureArray(this.management.roles).filter(role => {
        const permissions = ensureArray(role.permissions).length
          ? ensureArray(role.permissions)
          : String(role.permissionText || '').split(/[，,]/).map(item => item.trim()).filter(Boolean)
        const text = `${role.id || ''}${role.name || ''}${permissions.join('')}`.toLowerCase()
        if (keyword && !text.includes(keyword)) return false
        if (filters.permission && !permissions.includes(filters.permission)) return false
        if (filters.status && role.status !== filters.status) return false
        return true
      })
    },
    filteredAccounts() {
      const filters = this.accountFilters
      const keyword = String(filters.keyword || '').trim().toLowerCase()
      return ensureArray(this.management.accounts).filter(account => {
        const text = `${account.username || ''}${account.displayName || ''}${account.role || ''}`.toLowerCase()
        if (keyword && !text.includes(keyword)) return false
        if (filters.roleId && account.roleId !== filters.roleId) return false
        if (filters.status && account.status !== filters.status) return false
        return true
      })
    },
    enabledRoles() {
      return ensureArray(this.management.roles).filter(role => role.status === '启用')
    },
    feedbackRows() {
      return ensureArray(this.management.feedbacks).map((feedback, index) => {
        const user = ensureArray(this.management.users).find(item => (
          item.id === feedback.userId
          || (feedback.openid && item.openid === feedback.openid)
          || (feedback.phone && (item.boundPhone === feedback.phone || item.phone === feedback.phone))
        )) || {}
        return {
          ...feedback,
          id: feedback.id || `feedback-${index + 1}`,
          nickname: feedback.nickname || user.nickname || '小程序用户',
          phone: feedback.phone || user.boundPhone || user.phone || '',
          type: feedback.type || '其他',
          content: feedback.content || '',
          images: ensureArray(feedback.images),
          contact: feedback.contact || '',
          status: feedback.status || '待处理',
          createdAt: feedback.createdAt || '-',
          updatedAt: feedback.updatedAt || '',
          reply: feedback.reply || '',
          handler: feedback.handler || ''
        }
      })
    },
    filteredFeedbacks() {
      const keyword = this.keyword.trim().toLowerCase()
      const filters = this.feedbackFilters
      return this.feedbackRows.filter(feedback => {
        const userText = `${feedback.nickname}${feedback.phone}${feedback.contact}${feedback.userId}`
        const text = `${feedback.id}${userText}${feedback.type}${feedback.content}${feedback.status}`.toLowerCase()
        const createdAt = String(feedback.createdAt || '')
        if (keyword && !text.includes(keyword)) return false
        if (filters.user && !userText.includes(filters.user)) return false
        if (filters.type && feedback.type !== filters.type) return false
        if (filters.status && feedback.status !== filters.status) return false
        if (filters.dateFrom && createdAt && createdAt < filters.dateFrom) return false
        if (filters.dateTo && createdAt && createdAt.slice(0, 10) > filters.dateTo) return false
        return true
      })
    },
    totalFeedbackPages() {
      return Math.max(1, Math.ceil(this.filteredFeedbacks.length / this.feedbackPageSize))
    },
    pagedFeedbacks() {
      const start = (this.feedbackPage - 1) * this.feedbackPageSize
      return this.filteredFeedbacks.slice(start, start + this.feedbackPageSize)
    },
    visibleFeedbackPages() {
      const total = this.totalFeedbackPages
      const start = Math.max(1, Math.min(this.feedbackPage - 2, Math.max(1, total - 4)))
      return Array.from({ length: Math.min(5, total) }, (_, index) => start + index)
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
    questionRows() {
      return ensureArray(this.config.quiz.questions).map((question, index) => ({
        ...question,
        id: question.id || `question-${index + 1}`,
        order: index + 1,
        sourceIndex: index,
        options: ensureArray(question.options)
      }))
    },
    filteredQuestionRows() {
      const keyword = String(this.questionFilters.keyword || this.keyword || '').trim().toLowerCase()
      const identityType = this.questionFilters.identityType
      return this.questionRows.filter((question) => {
        const optionText = question.options.map(option => `${option.label || ''}${option.text || ''}${option.type || ''}`).join(' ')
        const text = `${question.id || ''}${question.title || ''}${question.prologue || ''}${question.tipText || ''}${optionText}`.toLowerCase()
        if (keyword && !text.includes(keyword)) return false
        if (identityType && !question.options.some(option => option.type === identityType)) return false
        return true
      })
    },
    identityRows() {
      const profiles = ((this.config.results || {}).profiles) || {}
      return ensureArray(this.config.quiz.identityCards).map((card, index) => {
        const profile = profiles[card.type] || {}
        const result = profile.result || {}
        const keywords = ensureArray(profile.keywords || card.keywords)
        const referenceCount = this.questionRows.reduce((count, question) => (
          count + question.options.filter(option => option.type === card.type).length
        ), 0)
        return {
          ...card,
          title: card.title || profile.title || result.title || card.type,
          subtitle: result.subtitle || profile.resultCopy || '',
          keywords,
          costume: profile.costume || card.costume || '',
          resultCopy: profile.copy || card.copy || '',
          result,
          order: index + 1,
          sourceIndex: index,
          referenceCount
        }
      })
    },
    filteredIdentityRows() {
      const keyword = String(this.identityFilters.keyword || this.keyword || '').trim().toLowerCase()
      const theme = String(this.identityFilters.theme || '').trim()
      return this.identityRows.filter((identity) => {
        const text = [
          identity.type,
          identity.title,
          identity.subtitle,
          identity.theme,
          identity.keywords.join(' '),
          identity.costume,
          identity.resultCopy
        ].join(' ').toLowerCase()
        if (keyword && !text.includes(keyword)) return false
        if (theme && identity.theme !== theme) return false
        return true
      })
    },
    identityThemeOptions() {
      return Array.from(new Set(this.identityRows.map(item => item.theme).filter(Boolean)))
    },
    filteredLogs() {
      const keyword = this.keyword.trim().toLowerCase()
      const filters = this.logFilters
      return ensureArray(this.management.logs).filter(log => {
        const text = [
          log.id,
          log.time,
          log.operator,
          log.module,
          log.action,
          log.ip,
          log.result
        ].join(' ').toLowerCase()
        const date = String(log.time || '').slice(0, 10)
        if (keyword && !text.includes(keyword)) return false
        if (filters.operator && !String(log.operator || '').includes(filters.operator)) return false
        if (filters.module && !String(log.module || '').includes(filters.module)) return false
        if (filters.result && log.result !== filters.result) return false
        if (filters.dateFrom && date && date < filters.dateFrom) return false
        if (filters.dateTo && date && date > filters.dateTo) return false
        return true
      })
    },
    totalLogPages() {
      return Math.max(1, Math.ceil(this.filteredLogs.length / this.logPageSize))
    },
    pagedLogs() {
      const start = (this.logPage - 1) * this.logPageSize
      return this.filteredLogs.slice(start, start + this.logPageSize)
    },
    visibleLogPages() {
      const total = this.totalLogPages
      const start = Math.max(1, Math.min(this.logPage - 2, Math.max(1, total - 4)))
      return Array.from({ length: Math.min(5, total) }, (_, index) => start + index)
    },
    statCards() {
      const analytics = this.liveAnalytics.summary
      return [
        { label: '今日活跃用户', value: analytics.todayActiveUsers, icon: '人', tone: 'blue' },
        { label: '区间活跃用户', value: analytics.periodActiveUsers, icon: '活', tone: 'cyan' },
        { label: '完成测试', value: analytics.quizCompletions, icon: '测', tone: 'green' },
        { label: '新增收藏', value: analytics.favoriteAdds, icon: '藏', tone: 'purple' },
        { label: '保存海报', value: analytics.posterSaves, icon: '报', tone: 'orange' },
        { label: '分享次数', value: analytics.shareClicks, icon: '享', tone: 'violet' }
      ]
    },
    analyticsTrendMax() {
      return Math.max(1, ...this.liveAnalytics.trend.flatMap(item => [
        Number(item.activeUsers || 0),
        Number(item.quizStarts || 0),
        Number(item.quizCompletions || 0)
      ]))
    }
  },

  async mounted() {
    await this.restoreSession()
    this.analyticsTimer = window.setInterval(() => {
      if (this.currentAdmin && this.canReadAnalytics()) {
        this.refreshAnalytics({ silent: true })
      }
    }, 30000)
  },

  beforeUnmount() {
    window.clearInterval(this.analyticsTimer)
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

    clearAuth() {
      this.authToken = ''
      this.currentAdmin = null
      this.loginError = ''
      window.localStorage.removeItem('daming-admin-token')
      this.config = emptyConfig()
      this.management = emptyManagement()
      this.liveAnalytics = emptyAnalyticsReport()
    },

    canAccessPermission(permission) {
      if (!this.currentAdmin) return false
      if (this.currentAdmin.isSuperAdmin) return true
      return ensureArray(this.currentAdmin.permissions).includes(permission)
    },

    canReadAnalytics() {
      return this.canAccessPermission('首页') || this.canAccessPermission('统计分析')
    },

    async restoreSession() {
      try {
        if (!this.authToken) return
        this.currentAdmin = await this.request('/api/admin/auth/me', { skipAuthRedirect: true })
        const firstMenu = this.visibleMenuItems[0]
        if (firstMenu && !this.visibleMenuItems.some(item => item.key === this.activeMenu)) {
          this.activeMenu = firstMenu.key
        }
        await this.loadAll({ silent: true })
      } catch (error) {
        this.clearAuth()
      } finally {
        this.authReady = true
      }
    },

    async login() {
      this.loginError = ''
      if (!this.loginForm.username.trim() || !this.loginForm.password) {
        this.loginError = '请输入账号和密码'
        return
      }
      this.loginLoading = true
      try {
        const data = await this.request('/api/admin/auth/login', {
          method: 'POST',
          body: JSON.stringify(this.loginForm),
          skipAuthRedirect: true
        })
        this.authToken = data.token
        this.currentAdmin = {
          account: data.account,
          role: data.role,
          permissions: data.permissions,
          isSuperAdmin: data.isSuperAdmin
        }
        window.localStorage.setItem('daming-admin-token', data.token)
        this.loginForm.password = ''
        this.activeMenu = (this.visibleMenuItems[0] || {}).key || 'dashboard'
        await this.loadAll({ silent: true })
      } catch (error) {
        this.loginError = error.message
      } finally {
        this.loginLoading = false
      }
    },

    async logout() {
      try {
        if (this.authToken) {
          await this.request('/api/admin/auth/logout', { method: 'POST', skipAuthRedirect: true })
        }
      } catch (error) {
        // The local session must still be cleared when the server session has expired.
      }
      this.clearAuth()
    },

    async request(url, options = {}) {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...(options.body && !(options.body instanceof File) ? { 'Content-Type': 'application/json' } : {}),
          ...(this.authToken ? { Authorization: `Bearer ${this.authToken}` } : {}),
          ...(options.headers || {})
        }
      })
      const payload = await response.json().catch(() => ({ code: response.status, message: '服务器响应异常' }))
      if (response.status === 401 && !options.skipAuthRedirect) {
        this.clearAuth()
        throw new Error(payload.message || '登录已失效，请重新登录')
      }
      if (!response.ok || payload.code !== 0) {
        throw new Error(payload.message || '请求失败')
      }
      return payload.data
    },

    async loadAll(options = {}) {
      try {
        const canReadConfig = ['系统配置', '图鉴管理', '题目管理', '答题身份']
          .some(permission => this.canAccessPermission(permission))
        const [management, config, analytics] = await Promise.all([
          this.request('/api/admin/management'),
          canReadConfig ? this.request('/api/admin/config') : Promise.resolve(null),
          this.canReadAnalytics()
            ? this.request(`/api/admin/analytics?days=${this.analyticsDays}`)
            : Promise.resolve(null)
        ])
        this.management = this.normalizeManagement(management)
        if (config) {
          this.config = this.normalizeConfig(config)
          this.syncDetailDraft()
          this.syncResultDraft()
        }
        if (analytics) this.liveAnalytics = analytics
        if (!options.silent) this.notify('后台数据已刷新')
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

      next.legal = {
        ...base.legal,
        ...(next.legal || {}),
        agreement: {
          ...base.legal.agreement,
          ...(((next.legal || {}).agreement) || {})
        },
        privacy: {
          ...base.legal.privacy,
          ...(((next.legal || {}).privacy) || {})
        },
        about: {
          ...base.legal.about,
          ...(((next.legal || {}).about) || {})
        }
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
      next.feedbacks = ensureArray(next.feedbacks).map((feedback, index) => ({
        id: feedback.id || `feedback-${index + 1}`,
        userId: feedback.userId || '',
        openid: feedback.openid || '',
        nickname: feedback.nickname || '',
        phone: feedback.phone || '',
        type: feedback.type || '其他',
        content: feedback.content || '',
        images: ensureArray(feedback.images),
        contact: feedback.contact || '',
        status: feedback.status || '待处理',
        reply: feedback.reply || '',
        handler: feedback.handler || '',
        createdAt: feedback.createdAt || '',
        updatedAt: feedback.updatedAt || '',
        processedAt: feedback.processedAt || '',
        source: feedback.source || 'miniapp'
      }))
      next.roles = ensureArray(next.roles).map(role => ({
        ...role,
        permissions: ensureArray(role.permissions),
        permissionText: ensureArray(role.permissions).join('，')
      }))
      next.accounts = ensureArray(next.accounts).map(account => {
        const role = next.roles.find(item => item.id === account.roleId || item.name === account.role)
        return {
          ...account,
          roleId: (role && role.id) || account.roleId || '',
          role: (role && role.name) || account.role || '',
          newPassword: ''
        }
      })
      next.logs = ensureArray(next.logs)
      return next
    },

    managementPayload() {
      const payload = clone(this.management)
      payload.roles = ensureArray(payload.roles).map(role => ({
        ...role,
        permissions: ensureArray(role.permissions).length
          ? ensureArray(role.permissions)
          : String(role.permissionText || '')
            .split(/[，,]/)
            .map(item => item.trim())
            .filter(Boolean)
      }))
      payload.accounts = ensureArray(payload.accounts).map(account => ({
        ...account,
        newPassword: account.newPassword || ''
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
        return true
      } catch (error) {
        this.notify(error.message, 'error')
        return false
      }
    },

    async saveManagementWithLog(module, action, message) {
      this.recordLog(module, action)
      const saved = await this.saveManagement({ silent: true })
      if (saved) this.notify(message || '管理数据已保存')
      return saved
    },

    currentOperator() {
      const account = (this.currentAdmin || {}).account || {}
      return account.displayName || account.username || 'admin'
    },

    recordLog(module, action) {
      this.management.logs.unshift({
        id: `log-${Date.now()}`,
        time: nowText(),
        operator: this.currentOperator(),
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
        legal: this.saveLegal,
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

    async persistQuizConfiguration(module, action, message) {
      try {
        this.config.quiz.answerPage = this.config.quiz.answerPage || {}
        this.config.quiz.answerPage.totalCount = ensureArray(this.config.quiz.questions).length
        this.config.quiz = await this.request('/api/admin/quiz', {
          method: 'PUT',
          body: JSON.stringify(this.config.quiz)
        })
        this.recordLog(module, action)
        await this.saveManagement({ silent: true })
        this.notify(message)
        return true
      } catch (error) {
        this.notify(error.message, 'error')
        return false
      }
    },

    resetQuestionFilters() {
      this.keyword = ''
      this.questionFilters = { keyword: '', identityType: '' }
    },

    addQuestion() {
      this.activeQuestionIndex = -1
      this.activeQuestionDraft = {
        id: `question-${Date.now()}`,
        title: '',
        titleLinesText: '',
        prologue: '',
        tipTitle: '小贴士',
        tipText: '',
        options: ['A', 'B', 'C', 'D'].map(label => ({ label, text: '', image: '', type: '' }))
      }
    },

    editQuestion(question) {
      this.activeQuestionIndex = Number(question.sourceIndex)
      this.activeQuestionDraft = {
        ...clone(question),
        titleLinesText: ensureArray(question.titleLines).join('\n'),
        options: ensureArray(question.options).map((option, index) => ({
          label: option.label || String.fromCharCode(65 + index),
          text: option.text || '',
          image: option.image || '',
          type: option.type || '',
          ...clone(option)
        }))
      }
    },

    closeQuestionEditor() {
      this.activeQuestionDraft = null
      this.activeQuestionIndex = -1
    },

    addQuestionOption() {
      if (!this.activeQuestionDraft) return
      const index = ensureArray(this.activeQuestionDraft.options).length
      this.activeQuestionDraft.options.push({
        label: String.fromCharCode(65 + index),
        text: '',
        image: '',
        type: ''
      })
    },

    removeQuestionOption(index) {
      if (!this.activeQuestionDraft) return
      if (this.activeQuestionDraft.options.length <= 2) {
        this.notify('每道题至少保留两个选项', 'error')
        return
      }
      this.activeQuestionDraft.options.splice(index, 1)
    },

    async saveQuestionDraft() {
      const draft = clone(this.activeQuestionDraft || {})
      draft.title = String(draft.title || '').trim()
      if (!draft.title) {
        this.notify('请填写题目内容', 'error')
        return
      }
      draft.options = ensureArray(draft.options).map((option, index) => ({
        ...option,
        label: String(option.label || String.fromCharCode(65 + index)).trim(),
        text: String(option.text || '').trim(),
        image: String(option.image || '').trim(),
        type: String(option.type || '').trim()
      }))
      if (draft.options.length < 2 || draft.options.some(option => !option.text || !option.type)) {
        this.notify('每个选项都需要填写文案并选择对应身份', 'error')
        return
      }
      draft.id = String(draft.id || `question-${Date.now()}`).trim()
      draft.titleLines = String(draft.titleLinesText || '')
        .split(/\r?\n/)
        .map(item => item.trim())
        .filter(Boolean)
      if (!draft.titleLines.length) draft.titleLines = [draft.title]
      delete draft.titleLinesText
      delete draft.order
      delete draft.sourceIndex

      const questions = ensureArray(this.config.quiz.questions).slice()
      const isEditing = this.activeQuestionIndex >= 0
      if (isEditing) questions.splice(this.activeQuestionIndex, 1, draft)
      else questions.push(draft)
      this.config.quiz.questions = questions
      const saved = await this.persistQuizConfiguration(
        '题目管理',
        `${isEditing ? '编辑' : '新增'}题目：${draft.title}`,
        '题目已保存并同步到小程序'
      )
      if (saved) this.closeQuestionEditor()
    },

    async deleteQuestion(question) {
      if (!window.confirm(`确定删除第 ${question.order} 题“${question.title}”吗？`)) return
      this.config.quiz.questions.splice(question.sourceIndex, 1)
      await this.persistQuizConfiguration('题目管理', `删除题目：${question.title}`, '题目已删除')
    },

    async moveQuestion(question, offset) {
      const questions = ensureArray(this.config.quiz.questions)
      const from = question.sourceIndex
      const to = from + offset
      if (to < 0 || to >= questions.length) return
      const [item] = questions.splice(from, 1)
      questions.splice(to, 0, item)
      await this.persistQuizConfiguration('题目管理', `调整题目顺序：${question.title}`, '题目顺序已更新')
    },

    resetIdentityFilters() {
      this.keyword = ''
      this.identityFilters = { keyword: '', theme: '' }
    },

    addIdentity() {
      this.activeIdentityOriginalType = ''
      this.activeIdentityDraft = {
        type: '',
        title: '',
        theme: 'ivory',
        image: '',
        subtitle: '',
        keywordsText: '',
        costume: '',
        resultCopy: '',
        heroImage: '',
        characterImage: '',
        sharePortrait: '',
        identityImage: ''
      }
    },

    editIdentity(identity) {
      const profile = clone((((this.config.results || {}).profiles || {})[identity.type]) || {})
      const result = profile.result || {}
      this.activeIdentityOriginalType = identity.type
      this.activeIdentityDraft = {
        type: identity.type,
        title: identity.title || profile.title || '',
        theme: identity.theme || 'ivory',
        image: identity.image || profile.image || '',
        subtitle: result.subtitle || profile.resultCopy || identity.subtitle || '',
        keywordsText: ensureArray(profile.keywords || identity.keywords).join('，'),
        costume: profile.costume || identity.costume || '',
        resultCopy: profile.copy || identity.resultCopy || '',
        heroImage: result.heroImage || '',
        characterImage: result.characterImage || '',
        sharePortrait: result.sharePortrait || '',
        identityImage: ((result.poster || {}).identityImage) || ''
      }
    },

    closeIdentityEditor() {
      this.activeIdentityDraft = null
      this.activeIdentityOriginalType = ''
    },

    async saveIdentityDraft() {
      const draft = clone(this.activeIdentityDraft || {})
      const type = String(draft.type || '').trim()
      const title = String(draft.title || '').trim()
      if (!type || !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(type)) {
        this.notify('身份类型只能使用英文字母、数字、横线或下划线', 'error')
        return
      }
      if (!title) {
        this.notify('请填写身份名称', 'error')
        return
      }
      if (!this.activeIdentityOriginalType && this.identityRows.some(item => item.type === type)) {
        this.notify('该身份类型已存在', 'error')
        return
      }

      const keywords = String(draft.keywordsText || '')
        .split(/[，,]/)
        .map(item => item.trim())
        .filter(Boolean)
      const cards = ensureArray(this.config.quiz.identityCards).slice()
      const cardIndex = cards.findIndex(item => item.type === type)
      const currentCard = cardIndex >= 0 ? cards[cardIndex] : {}
      const card = {
        ...currentCard,
        type,
        title,
        theme: String(draft.theme || 'ivory').trim(),
        image: String(draft.image || '').trim(),
        keywords,
        costume: String(draft.costume || '').trim(),
        copy: String(draft.resultCopy || '').trim()
      }
      if (cardIndex >= 0) cards.splice(cardIndex, 1, card)
      else cards.push(card)
      this.config.quiz.identityCards = cards

      const currentProfile = clone((((this.config.results || {}).profiles || {})[type]) || {})
      const currentResult = currentProfile.result || {}
      const profile = {
        ...currentProfile,
        type,
        title,
        image: card.image,
        resultCopy: String(draft.subtitle || '').trim(),
        keywords,
        costume: card.costume,
        copy: card.copy,
        result: {
          ...currentResult,
          title,
          subtitle: String(draft.subtitle || '').trim(),
          heroImage: String(draft.heroImage || '').trim(),
          characterImage: String(draft.characterImage || '').trim(),
          sharePortrait: String(draft.sharePortrait || '').trim(),
          poster: {
            ...(currentResult.poster || {}),
            identityImage: String(draft.identityImage || '').trim()
          }
        }
      }

      try {
        this.config.quiz.answerPage.totalCount = ensureArray(this.config.quiz.questions).length
        this.config.quiz = await this.request('/api/admin/quiz', {
          method: 'PUT',
          body: JSON.stringify(this.config.quiz)
        })
        const savedProfile = await this.request(`/api/admin/results/${encodeURIComponent(type)}`, {
          method: 'PUT',
          body: JSON.stringify(profile)
        })
        this.config.results.profiles[type] = savedProfile
        this.recordLog('答题身份', `${this.activeIdentityOriginalType ? '编辑' : '新增'}身份：${title}`)
        await this.saveManagement({ silent: true })
        this.closeIdentityEditor()
        this.notify('答题身份已保存并同步到小程序')
      } catch (error) {
        this.notify(error.message, 'error')
      }
    },

    async deleteIdentity(identity) {
      if (identity.referenceCount > 0) {
        this.notify(`仍有 ${identity.referenceCount} 个题目选项使用该身份，请先调整题目`, 'error')
        return
      }
      if (!window.confirm(`确定删除身份“${identity.title}”吗？`)) return
      this.config.quiz.identityCards.splice(identity.sourceIndex, 1)
      await this.persistQuizConfiguration('答题身份', `删除身份：${identity.title}`, '答题身份已删除')
    },

    async moveIdentity(identity, offset) {
      const identities = ensureArray(this.config.quiz.identityCards)
      const from = identity.sourceIndex
      const to = from + offset
      if (to < 0 || to >= identities.length) return
      const [item] = identities.splice(from, 1)
      identities.splice(to, 0, item)
      await this.persistQuizConfiguration('答题身份', `调整身份顺序：${identity.title}`, '身份顺序已更新')
    },

    async uploadAdminFile(file, folder) {
      if (!file.type || !file.type.startsWith('image/')) throw new Error('请选择图片文件')
      if (file.size > 20 * 1024 * 1024) throw new Error('单张图片不能超过 20 MB')
      const response = await fetch(`/api/admin/upload?folder=${encodeURIComponent(folder)}`, {
        method: 'POST',
        headers: {
          'X-File-Name': file.name,
          ...(this.authToken ? { Authorization: `Bearer ${this.authToken}` } : {})
        },
        body: file
      })
      const payload = await response.json()
      if (!response.ok || payload.code !== 0) throw new Error(payload.message || '上传失败')
      return payload.data.url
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

    async saveLegal() {
      try {
        this.config.legal = await this.request('/api/admin/legal', {
          method: 'PUT',
          body: JSON.stringify(this.config.legal)
        })
        this.recordLog('系统配置', '保存协议配置')
        await this.saveManagement({ silent: true })
        this.notify('协议配置已保存')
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

    resetFeedbackFilters() {
      this.keyword = ''
      this.feedbackFilters = {
        user: '',
        type: '',
        status: '',
        dateFrom: '',
        dateTo: ''
      }
      this.feedbackPage = 1
    },

    searchFeedbacks() {
      this.feedbackPage = 1
    },

    changeFeedbackPage(page) {
      this.feedbackPage = Math.min(Math.max(1, page), this.totalFeedbackPages)
    },

    viewFeedback(feedback) {
      this.activeFeedback = clone(feedback)
    },

    closeFeedbackDetail() {
      this.activeFeedback = null
    },

    feedbackStatusClass(status) {
      if (status === '已处理') return 'green'
      if (status === '已关闭') return 'gray'
      if (status === '处理中') return 'blue-dot'
      return 'orange-dot'
    },

    feedbackImageUrl(image) {
      if (/^https?:\/\//i.test(image)) return image
      return image && image.startsWith('/') ? `${this.origin}${image}` : image
    },

    async saveFeedback() {
      if (!this.activeFeedback || !this.activeFeedback.id) return
      try {
        const saved = await this.request(`/api/admin/feedbacks/${encodeURIComponent(this.activeFeedback.id)}`, {
          method: 'PUT',
          body: JSON.stringify({
            status: this.activeFeedback.status,
            reply: this.activeFeedback.reply,
            handler: this.activeFeedback.handler || this.currentOperator()
          })
        })
        const index = this.management.feedbacks.findIndex(item => item.id === saved.id)
        if (index >= 0) this.management.feedbacks.splice(index, 1, saved)
        this.activeFeedback = clone(saved)
        this.recordLog('意见反馈', `处理反馈 ${saved.id}：${saved.status}`)
        await this.saveManagement({ silent: true })
        this.notify('反馈处理结果已保存')
      } catch (error) {
        this.notify(error.message, 'error')
      }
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

    async refreshAnalytics(options = {}) {
      if (!this.canReadAnalytics() || this.analyticsLoading) return
      this.analyticsLoading = true
      try {
        this.liveAnalytics = await this.request(`/api/admin/analytics?days=${this.analyticsDays}`)
        if (!options.silent) this.notify('实时统计已刷新')
      } catch (error) {
        if (!options.silent) this.notify(error.message, 'error')
      } finally {
        this.analyticsLoading = false
      }
    },

    formatMetricValue(metric) {
      if (!metric || !metric.hasSample) return '暂无样本'
      return `${metric.value}${metric.unit || ''}`
    },

    formatAnalyticsTime(value) {
      if (!value) return '-'
      return new Date(value).toLocaleString('zh-CN', { hour12: false })
    },

    analyticsTrendWidth(value) {
      return `${Math.max(2, Math.round(Number(value || 0) / this.analyticsTrendMax * 100))}%`
    },

    resetRoleFilters() {
      this.roleFilters = { keyword: '', permission: '', status: '' }
    },

    resetAccountFilters() {
      this.accountFilters = { keyword: '', roleId: '', status: '' }
    },

    openRoleEditor(role = null) {
      this.roleEditorIndex = role
        ? ensureArray(this.management.roles).findIndex(item => item.id === role.id)
        : -1
      this.roleDraft = role
        ? clone({ ...role, permissions: ensureArray(role.permissions) })
        : {
            id: `role-${Date.now()}`,
            name: '',
            permissions: [],
            accountCount: 0,
            status: '启用'
          }
      this.roleEditorOpen = true
    },

    closeRoleEditor() {
      this.roleEditorOpen = false
      this.roleEditorIndex = -1
      this.roleDraft = null
    },

    toggleAllRolePermissions() {
      if (!this.roleDraft) return
      this.roleDraft.permissions = this.roleDraft.permissions.length === this.permissionOptions.length
        ? []
        : [...this.permissionOptions]
    },

    async saveRoleDraft() {
      const draft = this.roleDraft
      if (!draft || !String(draft.name || '').trim()) {
        this.notify('请填写角色名称', 'error')
        return
      }
      if (!ensureArray(draft.permissions).length) {
        this.notify('请至少勾选一个功能板块', 'error')
        return
      }
      const duplicate = ensureArray(this.management.roles).find((role, index) => (
        index !== this.roleEditorIndex
        && String(role.name || '').trim().toLowerCase() === String(draft.name).trim().toLowerCase()
      ))
      if (duplicate) {
        this.notify('角色名称已存在', 'error')
        return
      }

      const nextRole = {
        ...draft,
        name: String(draft.name).trim(),
        permissions: Array.from(new Set(ensureArray(draft.permissions))),
        permissionText: Array.from(new Set(ensureArray(draft.permissions))).join('，')
      }
      if (this.roleEditorIndex >= 0) {
        this.management.roles.splice(this.roleEditorIndex, 1, nextRole)
        this.management.accounts.forEach(account => {
          if (account.roleId === nextRole.id) account.role = nextRole.name
        })
      } else {
        this.management.roles.push(nextRole)
      }
      const saved = await this.saveManagementWithLog(
        '权限和账号分配',
        this.roleEditorIndex >= 0 ? `编辑角色：${nextRole.name}` : `新增角色：${nextRole.name}`,
        '角色已保存'
      )
      if (saved !== false) this.closeRoleEditor()
    },

    async deleteRole(role) {
      if (role.id === 'super-admin') {
        this.notify('超级管理员角色不能删除', 'error')
        return
      }
      const inUse = ensureArray(this.management.accounts).some(account => account.roleId === role.id)
      if (inUse) {
        this.notify('该角色已有账号使用，请先调整账号角色', 'error')
        return
      }
      if (!window.confirm(`确定删除角色“${role.name}”吗？`)) return
      this.management.roles = this.management.roles.filter(item => item.id !== role.id)
      await this.saveManagementWithLog('权限和账号分配', `删除角色：${role.name}`, '角色已删除')
    },

    openAccountEditor(account = null) {
      if (!account && !this.enabledRoles.length) {
        this.notify('请先创建并启用角色，再创建账号', 'error')
        return
      }
      this.accountEditorIndex = account
        ? ensureArray(this.management.accounts).findIndex(item => item.id === account.id)
        : -1
      const defaultRole = this.enabledRoles[0]
      this.accountDraft = account
        ? clone({ ...account, newPassword: '' })
        : {
            id: `account-${Date.now()}`,
            username: '',
            displayName: '',
            role: (defaultRole && defaultRole.name) || '',
            roleId: (defaultRole && defaultRole.id) || '',
            status: '启用',
            lastLogin: '-',
            hasPassword: false,
            newPassword: ''
          }
      this.accountEditorOpen = true
    },

    closeAccountEditor() {
      this.accountEditorOpen = false
      this.accountEditorIndex = -1
      this.accountDraft = null
    },

    accountRoleOptions() {
      if (!this.accountDraft) return this.enabledRoles
      const current = ensureArray(this.management.roles).find(role => role.id === this.accountDraft.roleId)
      return current && current.status !== '启用'
        ? [current, ...this.enabledRoles.filter(role => role.id !== current.id)]
        : this.enabledRoles
    },

    syncAccountDraftRole() {
      if (!this.accountDraft) return
      const role = ensureArray(this.management.roles).find(item => item.id === this.accountDraft.roleId)
      this.accountDraft.role = (role && role.name) || ''
    },

    async saveAccountDraft() {
      const draft = this.accountDraft
      if (!draft || !String(draft.username || '').trim()) {
        this.notify('请填写登录账号', 'error')
        return
      }
      const role = ensureArray(this.management.roles).find(item => item.id === draft.roleId)
      if (!role || (this.accountEditorIndex < 0 && role.status !== '启用')) {
        this.notify('请选择已创建且启用的角色', 'error')
        return
      }
      const password = String(draft.newPassword || '')
      if ((!draft.hasPassword && !password) || (password && password.length < 8)) {
        this.notify('新账号密码不能少于 8 位', 'error')
        return
      }
      const duplicate = ensureArray(this.management.accounts).find((account, index) => (
        index !== this.accountEditorIndex
        && String(account.username || '').trim().toLowerCase() === String(draft.username).trim().toLowerCase()
      ))
      if (duplicate) {
        this.notify('登录账号已存在', 'error')
        return
      }
      const nextAccount = {
        ...draft,
        username: String(draft.username).trim(),
        displayName: String(draft.displayName || draft.username).trim(),
        roleId: role.id,
        role: role.name
      }
      if (this.accountEditorIndex >= 0) {
        this.management.accounts.splice(this.accountEditorIndex, 1, nextAccount)
      } else {
        this.management.accounts.push(nextAccount)
      }
      const saved = await this.saveManagementWithLog(
        '权限和账号分配',
        this.accountEditorIndex >= 0 ? `编辑后台账号：${nextAccount.username}` : `新增后台账号：${nextAccount.username}`,
        '后台账号已保存'
      )
      if (saved !== false) this.closeAccountEditor()
    },

    async deleteAccount(account) {
      const currentId = (((this.currentAdmin || {}).account || {}).id)
      if (account.id === currentId) {
        this.notify('不能删除当前正在登录的账号', 'error')
        return
      }
      if (!window.confirm(`确定删除后台账号“${account.username}”吗？`)) return
      this.management.accounts = this.management.accounts.filter(item => item.id !== account.id)
      await this.saveManagementWithLog('权限和账号分配', `删除后台账号：${account.username}`, '后台账号已删除')
    },

    resetLogFilters() {
      this.keyword = ''
      this.logFilters = {
        operator: '',
        module: '',
        result: '',
        dateFrom: '',
        dateTo: ''
      }
      this.logPage = 1
    },

    searchLogs() {
      this.logPage = 1
    },

    changeLogPage(page) {
      this.logPage = Math.min(Math.max(1, page), this.totalLogPages)
    },

    viewLog(log) {
      this.activeLog = clone(log)
    },

    closeLogDetail() {
      this.activeLog = null
    },

    logResultClass(result) {
      return result === '失败' ? 'red' : 'green'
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
      this.openRoleEditor()
    },

    addAccount() {
      this.openAccountEditor()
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
          headers: {
            'X-File-Name': file.name,
            ...(this.authToken ? { Authorization: `Bearer ${this.authToken}` } : {})
          },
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
