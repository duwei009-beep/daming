const assert = require('node:assert/strict')
const fs = require('node:fs')
const Module = require('node:module')
const path = require('node:path')
const test = require('node:test')

const projectRoot = path.resolve(__dirname, '..', '..')
const storage = new Map()
const navigations = []
const toasts = []
let pageDefinition = null
let componentDefinition = null
let appDefinition = null

const defaultGlobalData = {
  apiBase: 'http://127.0.0.1:3000/api/miniapp',
  staticAssetBase: 'http://127.0.0.1:3000/uploads/static',
  quizConfigApi: '',
  loginConfigApi: 'http://127.0.0.1:3000/api/miniapp/login-config',
  atlasConfigApi: '',
  mineConfigApi: ''
}

global.getApp = () => ({ globalData: defaultGlobalData })
global.getCurrentPages = () => [{}]
global.Page = definition => { pageDefinition = definition }
global.Component = definition => { componentDefinition = definition }
global.App = definition => { appDefinition = definition }
global.wx = {
  getAccountInfoSync: () => ({ miniProgram: { envVersion: 'develop' } }),
  getDeviceInfo: () => ({ platform: 'devtools' }),
  getStorageSync: key => storage.get(key),
  setStorageSync: (key, value) => storage.set(key, value),
  removeStorageSync: key => storage.delete(key),
  getWindowInfo: () => ({
    windowWidth: 375,
    windowHeight: 812,
    screenHeight: 812,
    statusBarHeight: 44,
    safeArea: { bottom: 778 }
  }),
  getMenuButtonBoundingClientRect: () => ({ top: 50, height: 32 }),
  request: options => options.success && options.success({
    statusCode: 200,
    data: { code: 0, data: {} }
  }),
  navigateTo: options => navigations.push({ type: 'navigateTo', ...options }),
  redirectTo: options => navigations.push({ type: 'redirectTo', ...options }),
  switchTab: options => navigations.push({ type: 'switchTab', ...options }),
  navigateBack: options => {
    navigations.push({ type: 'navigateBack', ...options })
    if (options && options.success) options.success()
  },
  showToast: options => toasts.push(options),
  showLoading: options => toasts.push({ type: 'loading', ...options }),
  hideLoading: () => {},
  showModal: options => options.success && options.success({ confirm: false }),
  login: options => options.success && options.success({ code: 'mock-login-code' }),
  setClipboardData: options => options.success && options.success(),
  getImageInfo: options => options.success && options.success({ path: options.src, width: 100, height: 100 }),
  getSetting: options => options.success && options.success({ authSetting: {} }),
  authorize: options => options.success && options.success(),
  openSetting: options => options.success && options.success({ authSetting: {} })
}

const requireFresh = file => {
  const resolved = require.resolve(file)
  delete require.cache[resolved]
  return require(resolved)
}

const clearMiniappRuntimeCache = () => {
  for (const cachedFile of Object.keys(require.cache)) {
    const rel = path.relative(projectRoot, cachedFile).replaceAll('\\', '/')
    if (!rel.startsWith('..') && !rel.startsWith('admin/test/')) {
      delete require.cache[cachedFile]
    }
  }
}

const withMissingOptionalLocalData = callback => {
  const originalLoad = Module._load
  const originalWarn = console.warn
  Module._load = function (request, parent, isMain) {
    if (/(?:\.\.\/data|\.\.\\data)/.test(String(request || ''))) {
      const error = new Error(`Cannot find module '${request}'`)
      error.code = 'MODULE_NOT_FOUND'
      throw error
    }
    return originalLoad.apply(this, arguments)
  }
  console.warn = () => {}
  try {
    clearMiniappRuntimeCache()
    return callback()
  } finally {
    Module._load = originalLoad
    console.warn = originalWarn
    clearMiniappRuntimeCache()
  }
}

const makePageInstance = (definition) => {
  const instance = {
    ...definition,
    data: JSON.parse(JSON.stringify(definition.data || {})),
    setData(patch, callback) {
      Object.assign(this.data, patch || {})
      if (callback) callback()
    },
    getTabBar() {
      return null
    }
  }
  return instance
}

const seedAuthorizedProfile = () => {
  storage.set('daming_user_profile', {
    id: 'openid-test-user',
    openid: 'openid-test-user',
    unionid: 'unionid-test-user',
    name: '微信测试用户',
    nickname: '微信测试用户',
    avatar: 'http://127.0.0.1:3000/uploads/avatar.png',
    avatarUrl: 'http://127.0.0.1:3000/uploads/avatar.png',
    phone: '13800000000',
    boundPhone: '13800000000',
    wechatAuthorizedAt: '2026-08-31 10:00',
    phoneAuthorizedAt: '2026-08-31 10:00',
    profileCompletedAt: '2026-08-31 10:00',
    authSource: 'wechat'
  })
}

test.beforeEach(() => {
  storage.clear()
  navigations.length = 0
  toasts.length = 0
  pageDefinition = null
  componentDefinition = null
  appDefinition = null
  try {
    require(path.join(projectRoot, 'utils', 'config-cache')).resetConfigCacheForTest()
  } catch (error) {
    // Some tests load individual modules before the cache utility exists in require cache.
  }
})

test('app and every registered page/component module initialize without runtime errors', () => {
  requireFresh(path.join(projectRoot, 'app.js'))
  assert.ok(appDefinition)
  assert.equal(appDefinition.globalData.apiBase, 'http://127.0.0.1:3000/api/miniapp')
  assert.equal(global.Page.__globalShareReady, true)
  assert.doesNotMatch(
    fs.readFileSync(path.join(projectRoot, 'app.js'), 'utf8'),
    /(^|\n)\s*Page\s*=\s*sharedPage\b/
  )

  const appConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'app.json'), 'utf8'))
  const pages = [
    ...(appConfig.pages || []),
    ...(appConfig.subPackages || []).flatMap(pkg => (
      (pkg.pages || []).map(page => `${pkg.root}/${page}`)
    ))
  ]
  for (const pagePath of pages) {
    pageDefinition = null
    requireFresh(path.join(projectRoot, `${pagePath}.js`))
    assert.ok(pageDefinition, `${pagePath}.js did not call Page()`)
    assert.ok(pageDefinition.data && typeof pageDefinition.data === 'object', pagePath)
  }

  const componentFiles = [
    path.join(projectRoot, 'custom-tab-bar', 'index.js'),
    path.join(projectRoot, 'subpkg', 'components', 'identity-poster-popup', 'identity-poster-popup.js'),
    path.join(projectRoot, 'subpkg', 'beta-benefit', 'components', 'card-frame', 'card-frame.js')
  ]
  for (const componentFile of componentFiles) {
    componentDefinition = null
    requireFresh(componentFile)
    assert.ok(componentDefinition, `${componentFile} did not call Component()`)
  }
})

test('registered page modules initialize when optional local data is excluded from upload package', () => {
  const appConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'app.json'), 'utf8'))
  const pages = [
    ...(appConfig.pages || []),
    ...(appConfig.subPackages || []).flatMap(pkg => (
      (pkg.pages || []).map(page => `${pkg.root}/${page}`)
    ))
  ]

  withMissingOptionalLocalData(() => {
    for (const pagePath of pages) {
      pageDefinition = null
      requireFresh(path.join(projectRoot, `${pagePath}.js`))
      assert.ok(pageDefinition, `${pagePath}.js did not call Page() without bundled data`)
    }
  })
})

test('quiz flow starts without login, stores pending result and opens the reveal page', async () => {
  seedAuthorizedProfile()
  requireFresh(path.join(projectRoot, 'pages', 'quiz', 'quiz.js'))
  const page = makePageInstance(pageDefinition)
  page.onShow()
  await page.startQuiz()
  assert.equal(page.data.started, true)
  assert.equal(page.data.current, 0)
  assert.ok(page.quizRunId)

  const questionCount = page.data.questions.length
  for (let index = 0; index < questionCount; index += 1) {
    page.data.selectedOptionIndex = 0
    page.data.currentQuestion = page.getQuestionView(page.data.current, 0)
    page.advanceQuestion()
  }
  await new Promise(resolve => setImmediate(resolve))

  const revealNavigation = navigations.find(item => (
    item.type === 'navigateTo'
    && item.url.startsWith('/subpkg/reveal/reveal?type=')
  ))
  assert.ok(revealNavigation)
  assert.ok(storage.get('ming_profile_type'))
  assert.equal(storage.get('dm_test_records'), undefined)
  const pending = storage.get('ming_pending_quiz_result')
  assert.ok(pending)
  assert.equal(pending.answerCount, questionCount)
})

test('quiz does not require WeChat phone login before starting', async () => {
  requireFresh(path.join(projectRoot, 'pages', 'quiz', 'quiz.js'))
  const page = makePageInstance(pageDefinition)
  page.onShow()
  await page.startQuiz()

  assert.equal(page.data.started, true)
  const loginNavigation = navigations.find(item => (
    item.type === 'navigateTo'
    && item.url.startsWith('/subpkg/login/login?')
  ))
  assert.equal(loginNavigation, undefined)
})

test('login page signs in with WeChat phone authorization', async () => {
  const originalRequest = wx.request
  const originalSetTimeout = global.setTimeout
  wx.request = options => {
    if (String(options.url || '').includes('/users/login')) {
      options.success && options.success({
        statusCode: 200,
        data: {
          code: 0,
          data: {
            id: 'openid-phone-user',
            openid: 'openid-phone-user',
            phone: '13900001111',
            boundPhone: '13900001111',
            wechatAuthorizedAt: '2026-09-01 10:30',
            phoneAuthorizedAt: '2026-09-01 10:30',
            authSource: 'wechat'
          }
        }
      })
      return
    }
    originalRequest(options)
  }
  global.setTimeout = (callback) => {
    callback()
    return 0
  }

  try {
    requireFresh(path.join(projectRoot, 'subpkg', 'login', 'login.js'))
    const page = makePageInstance(pageDefinition)
    page.onLoad({ redirect: encodeURIComponent('/pages/quiz/quiz'), autostart: '1' })
    await page.handlePhoneLogin({
      detail: {
        errMsg: 'getPhoneNumber:ok',
        code: 'mock-phone-code'
      }
    })

    const profile = storage.get('daming_user_profile')
    assert.equal(profile.openid, 'openid-phone-user')
    assert.equal(profile.phone, '13900001111')
    assert.equal(storage.get('ming_quiz_autostart'), true)
    assert.deepEqual(navigations.pop(), {
      type: 'switchTab',
      url: '/pages/quiz/quiz'
    })
  } finally {
    wx.request = originalRequest
    global.setTimeout = originalSetTimeout
  }
})

test('douyin phone login does not wait for a pending user profile callback', async () => {
  const originalTt = global.tt
  const originalSetTimeout = global.setTimeout
  const requests = []
  global.setTimeout = callback => {
    callback()
    return 0
  }
  global.tt = {
    ...global.wx,
    getUserProfile() {
      // Simulate a host version that opens the authorization UI but never returns promptly.
    },
    request(options) {
      requests.push(options.url)
      if (String(options.url || '').includes('/users/login')) {
        options.success && options.success({
          statusCode: 200,
          data: {
            code: 0,
            data: {
              id: 'douyin:openid-phone-user',
              openid: 'openid-phone-user',
              phone: '13900001111',
              boundPhone: '13900001111',
              douyinAuthorizedAt: '2026-09-23 10:00',
              phoneAuthorizedAt: '2026-09-23 10:00',
              platform: 'douyin',
              authSource: 'douyin'
            }
          }
        })
        return
      }
      options.success && options.success({ statusCode: 200, data: { code: 0, data: {} } })
    }
  }

  try {
    clearMiniappRuntimeCache()
    requireFresh(path.join(projectRoot, 'miniapp-platforms', 'douyin', 'subpkg', 'login', 'login.js'))
    const page = makePageInstance(pageDefinition)
    await Promise.race([
      page.handlePhoneLogin({
        detail: {
          errMsg: 'getPhoneNumber:ok',
          code: 'mock-douyin-phone-code'
        }
      }),
      new Promise((resolve, reject) => originalSetTimeout(
        () => reject(new Error('Douyin phone login waited for getUserProfile')),
        500
      ))
    ])

    assert.equal(page.data.loading, false)
    assert.equal(page.data.loggedPhone, '139****1111')
    assert.ok(requests.some(url => String(url).includes('/users/login')))
  } finally {
    global.tt = originalTt
    global.setTimeout = originalSetTimeout
    clearMiniappRuntimeCache()
  }
})

test('reveal button requires login and phone auth binds the pending quiz result', async () => {
  storage.set('ming_pending_quiz_result', {
    recordId: 'tr-pending-1',
    identityType: 'heroic',
    identityName: '武职少年',
    answerCount: 8,
    answers: [{ questionId: 'q1', question: '第一题', answer: '甲', type: 'heroic' }],
    result: {
      type: 'heroic',
      title: '武职少年',
      avatar: '/assets/images/quiz/identity-heroic.png',
      matchPercent: 88
    },
    source: 'quiz-page'
  })

  requireFresh(path.join(projectRoot, 'subpkg', 'reveal', 'reveal.js'))
  const revealPage = makePageInstance(pageDefinition)
  revealPage.onLoad({ type: 'heroic', complete: '1' })
  await revealPage.revealNow()

  const loginNavigation = navigations.pop()
  assert.equal(loginNavigation.type, 'navigateTo')
  assert.match(loginNavigation.url, /^\/subpkg\/login\/login\?/)
  assert.match(loginNavigation.url, /bindQuizResult=1/)

  const originalRequest = wx.request
  const originalSetTimeout = global.setTimeout
  const requests = []
  wx.request = options => {
    requests.push(options.url)
    if (String(options.url || '').includes('/users/login')) {
      options.success && options.success({
        statusCode: 200,
        data: {
          code: 0,
          data: {
            id: 'openid-phone-user',
            openid: 'openid-phone-user',
            phone: '13900001111',
            boundPhone: '13900001111',
            name: '微信测试用户',
            nickname: '微信测试用户',
            avatar: 'http://127.0.0.1:3000/uploads/wechat-avatar.png',
            avatarUrl: 'http://127.0.0.1:3000/uploads/wechat-avatar.png',
            wechatAuthorizedAt: '2026-09-01 10:30',
            phoneAuthorizedAt: '2026-09-01 10:30',
            authSource: 'wechat'
          }
        }
      })
      return
    }
    if (String(options.url || '').includes('/test-records')) {
      assert.equal(options.data.identityType, 'heroic')
      assert.equal(options.data.userId, 'openid-phone-user')
      assert.equal(options.data.phone, '13900001111')
      assert.equal(options.data.avatar, 'http://127.0.0.1:3000/uploads/wechat-avatar.png')
      options.success && options.success({
        statusCode: 200,
        data: { code: 0, data: { id: options.data.recordId } }
      })
      return
    }
    originalRequest(options)
  }
  global.setTimeout = (callback) => {
    callback()
    return 0
  }

  try {
    requireFresh(path.join(projectRoot, 'subpkg', 'login', 'login.js'))
    const loginPage = makePageInstance(pageDefinition)
    loginPage.onLoad({
      redirect: encodeURIComponent('/subpkg/reveal/reveal?type=heroic&complete=1&autoReveal=1'),
      bindQuizResult: '1'
    })
    await loginPage.handlePhoneLogin({
      detail: {
        errMsg: 'getPhoneNumber:ok',
        code: 'mock-phone-code'
      }
    })

    assert.equal(storage.get('ming_pending_quiz_result'), undefined)
    assert.ok(requests.some(url => String(url).includes('/users/login')))
    assert.ok(requests.some(url => String(url).includes('/test-records')))
    const records = storage.get('dm_test_records')
    assert.equal(records.length, 1)
    assert.equal(records[0].identityType, 'heroic')
    const returnNavigation = navigations.pop()
    assert.equal(returnNavigation.type, 'redirectTo')
    assert.equal(returnNavigation.url, '/subpkg/reveal/reveal?type=heroic&complete=1&autoReveal=1')
  } finally {
    wx.request = originalRequest
    global.setTimeout = originalSetTimeout
  }
})

test('login agreement toggles and blocks phone login when unchecked', async () => {
  let loginRequestCount = 0
  const originalRequest = wx.request
  wx.request = options => {
    if (String(options.url || '').includes('/users/login')) {
      loginRequestCount += 1
    }
    originalRequest(options)
  }

  try {
    requireFresh(path.join(projectRoot, 'subpkg', 'login', 'login.js'))
    const page = makePageInstance(pageDefinition)

    assert.equal(page.data.agreementChecked, true)
    page.toggleAgreement()
    assert.equal(page.data.agreementChecked, false)

    await page.handlePhoneLogin({
      detail: {
        errMsg: 'getPhoneNumber:ok',
        code: 'mock-phone-code'
      }
    })

    assert.equal(loginRequestCount, 0)
    assert.equal(page.data.error, '请先阅读并同意用户协议与隐私政策')
    assert.equal(toasts.pop().title, '请先勾选协议')

    page.toggleAgreement()
    assert.equal(page.data.agreementChecked, true)
  } finally {
    wx.request = originalRequest
  }
})

test('login guest entry skips authorization and opens home tab', () => {
  let loginRequestCount = 0
  const originalRequest = wx.request
  wx.request = options => {
    if (String(options.url || '').includes('/users/login')) {
      loginRequestCount += 1
    }
    originalRequest(options)
  }

  try {
    requireFresh(path.join(projectRoot, 'subpkg', 'login', 'login.js'))
    const page = makePageInstance(pageDefinition)
    page.onLoad({ redirect: encodeURIComponent('/subpkg/settings/settings'), autostart: '1' })
    page.handleGuestLogin()

    assert.equal(loginRequestCount, 0)
    assert.equal(storage.get('ming_quiz_autostart'), undefined)
    const navigation = navigations.pop()
    assert.equal(navigation.type, 'switchTab')
    assert.equal(navigation.url, '/pages/quiz/quiz')
  } finally {
    wx.request = originalRequest
  }
})

test('login page applies backend configurable background, logo and button', async () => {
  const originalRequest = wx.request
  wx.request = options => {
    if (String(options.url || '').includes('/login-config')) {
      options.success && options.success({
        statusCode: 200,
        data: {
          code: 0,
          data: {
            pageImages: {
              backgroundImage: '/uploads/static/assets/images/login/custom-login-bg.jpg',
              buttonImage: '/uploads/static/assets/images/login/custom-phone-button.png',
              logoImage: '/uploads/static/assets/images/login/custom-login-logo.png'
            }
          }
        }
      })
      return
    }
    originalRequest(options)
  }

  try {
    requireFresh(path.join(projectRoot, 'subpkg', 'login', 'login.js'))
    const page = makePageInstance(pageDefinition)
    page.onLoad({})
    await new Promise(resolve => setImmediate(resolve))

    assert.equal(
      page.data.assets.backgroundImage,
      'http://127.0.0.1:3000/uploads/static/assets/images/login/custom-login-bg.jpg'
    )
    assert.equal(
      page.data.assets.buttonImage,
      'http://127.0.0.1:3000/uploads/static/assets/images/login/custom-phone-button.png'
    )
    assert.equal(
      page.data.assets.logoImage,
      'http://127.0.0.1:3000/uploads/static/assets/images/login/custom-login-logo.png'
    )
  } finally {
    wx.request = originalRequest
  }
})

test('login phone button keeps image centered with full authorization tap layer', () => {
  const markup = fs.readFileSync(path.join(projectRoot, 'subpkg', 'login', 'login.wxml'), 'utf8')
  const styles = fs.readFileSync(path.join(projectRoot, 'subpkg', 'login', 'login.wxss'), 'utf8')

  assert.match(markup, /<image wx:if="\{\{assets\.logoImage\}\}" class="brand-logo-image"/)
  assert.match(markup, /<view wx:else class="brand-seal"/)
  assert.equal((markup.match(/class="phone-login-button-image"/g) || []).length, 1)
  assert.match(markup, /<view class="phone-login-action">\s*<image class="phone-login-button-image"[^>]*mode="aspectFit"/)
  assert.match(markup, /open-type="getPhoneNumber"/)
  assert.doesNotMatch(markup, /phone-login-button-fallback/)
  assert.match(styles, /\.phone-login-action\s*\{[\s\S]*width: 660rpx;[\s\S]*margin-left: auto;[\s\S]*margin-right: auto;/)
  assert.match(styles, /\.brand-logo-image\s*\{[\s\S]*width: 220rpx[\s\S]*height: 220rpx/)
  assert.match(styles, /\.phone-login-button\s*\{[\s\S]*position: absolute;[\s\S]*display: block;[\s\S]*width: 100% !important;[\s\S]*height: 100% !important;[\s\S]*opacity: 0\.01;/)
  assert.match(styles, /\.phone-login-button-image\s*\{[\s\S]*position: absolute[\s\S]*pointer-events: none/)
})

test('home and atlas pages apply backend configurable brand subtitle', async () => {
  const originalRequest = wx.request
  defaultGlobalData.atlasConfigApi = 'http://127.0.0.1:3000/api/miniapp/atlas-config'
  wx.request = options => {
    if (String(options.url || '').includes('/atlas-config')) {
      options.success && options.success({
        statusCode: 200,
        data: {
          code: 0,
          data: {
            brandSubtitle: '后台可改顶部标语',
            modeFilters: [{ key: 'volume_01', label: '皇室服饰', range: '皇室服饰' }],
            categoryFilters: [{ key: 'category_01', label: '皇帝冠服', parentKey: 'volume_01' }]
          }
        }
      })
      return
    }
    originalRequest(options)
  }

  try {
    const homeMarkup = fs.readFileSync(path.join(projectRoot, 'pages', 'index', 'index.wxml'), 'utf8')
    const atlasMarkup = fs.readFileSync(path.join(projectRoot, 'pages', 'atlas', 'atlas.wxml'), 'utf8')
    assert.match(homeMarkup, /\{\{brandSubtitle\}\}/)
    assert.match(atlasMarkup, /\{\{brandSubtitle\}\}/)

    requireFresh(path.join(projectRoot, 'pages', 'index', 'index.js'))
    const homePage = makePageInstance(pageDefinition)
    homePage.onLoad()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(homePage.data.brandSubtitle, '后台可改顶部标语')
    assert.equal(homePage.onShareTimeline().title, '大明衣冠局：后台可改顶部标语')

    requireFresh(path.join(projectRoot, 'pages', 'atlas', 'atlas.js'))
    const atlasPage = makePageInstance(pageDefinition)
    await atlasPage.loadBackendConfig()
    assert.equal(atlasPage.data.brandSubtitle, '后台可改顶部标语')
  } finally {
    wx.request = originalRequest
    defaultGlobalData.atlasConfigApi = ''
  }
})

test('atlas page paints from cached backend config before async refresh', async () => {
  const originalRequest = wx.request
  defaultGlobalData.atlasConfigApi = 'http://127.0.0.1:3000/api/miniapp/atlas-config'
  wx.request = options => {
    if (String(options.url || '').includes('/atlas-config')) {
      options.success && options.success({
        statusCode: 200,
        data: {
          code: 0,
          data: {
            brandSubtitle: '缓存里的图鉴标语',
            pageImages: {
              topBg: '/uploads/static/atlas/page/cached-top-bg.jpg'
            },
            modeFilters: [{ key: 'volume_cached', label: '缓存分卷', range: '缓存分卷' }],
            categoryFilters: [{ key: 'category_cached', label: '缓存分类', parentKey: 'volume_cached' }],
            items: [
              {
                id: 'cached-detail',
                displayName: '缓存图鉴名称',
                modeKey: 'volume_cached',
                categoryKey: 'category_cached',
                group: 'category_cached',
                image: '/uploads/static/atlas/list/cached-cover.png'
              }
            ]
          }
        }
      })
      return
    }
    originalRequest(options)
  }

  try {
    const { loadCachedConfig } = require(path.join(projectRoot, 'utils', 'config-cache'))
    await loadCachedConfig({
      cacheKey: 'atlas-config',
      url: defaultGlobalData.atlasConfigApi
    })

    const styles = fs.readFileSync(path.join(projectRoot, 'pages', 'atlas', 'atlas.wxss'), 'utf8')
    assert.match(styles, /page\s*\{[\s\S]*#7A1E12[\s\S]*#FFFCF4[\s\S]*#F8EEDC/)

    requireFresh(path.join(projectRoot, 'pages', 'atlas', 'atlas.js'))
    const atlasPage = makePageInstance(pageDefinition)

    assert.equal(
      atlasPage.data.assets.topBg,
      'http://127.0.0.1:3000/uploads/static/atlas/page/cached-top-bg.jpg'
    )
    assert.equal(atlasPage.data.brandSubtitle, '缓存里的图鉴标语')
    assert.equal(atlasPage.data.activeMode, 'volume_cached')
    assert.equal(atlasPage.data.visibleCostumes.length, 1)
    assert.equal(atlasPage.data.visibleCostumes[0].displayName, '缓存图鉴名称')
  } finally {
    wx.request = originalRequest
    defaultGlobalData.atlasConfigApi = ''
  }
})

test('atlas list uses only backend configured atlas cover image', async () => {
  const originalRequest = wx.request
  defaultGlobalData.atlasConfigApi = 'http://127.0.0.1:3000/api/miniapp/atlas-config'
  wx.request = options => {
    if (String(options.url || '').includes('/atlas-config')) {
      options.success && options.success({
        statusCode: 200,
        data: {
          code: 0,
          data: {
            items: [
              {
                id: 'mamian',
                displayName: '后台图鉴名称',
                modeKey: 'volume_01',
                categoryKey: 'category_msrl4jhk',
                group: 'category_msrl4jhk',
                image: ''
              }
            ]
          }
        }
      })
      return
    }
    originalRequest(options)
  }

  try {
    requireFresh(path.join(projectRoot, 'pages', 'atlas', 'atlas.js'))
    const page = makePageInstance(pageDefinition)
    page.onLoad()
    await new Promise(resolve => setImmediate(resolve))

    const item = page.data.costumes.find(entry => entry.id === 'mamian')
    assert.ok(item)
    assert.equal(item.displayName, '后台图鉴名称')
    assert.equal(item.image, '')
  } finally {
    wx.request = originalRequest
    defaultGlobalData.atlasConfigApi = ''
  }
})

test('detail page loads backend-created atlas detail by requested id', async () => {
  const originalRequest = wx.request
  const requestedUrls = []
  defaultGlobalData.detailConfigApi = 'http://127.0.0.1:3000/api/miniapp/detail-config'
  wx.request = options => {
    const url = String(options.url || '')
    requestedUrls.push(url)
    if (url.includes('/detail-config')) {
      options.success && options.success({
        statusCode: 200,
        data: {
          code: 0,
          data: {
            id: 'backend-only-detail',
            name: '后台图鉴名称',
            heroImage: 'http://127.0.0.1:3000/uploads/detail/hero.png',
            topSection: {
              title: '后台竖排标题',
              subtitle: '',
              tags: [],
              description: '',
              imageMode: 'aspectFill',
              images: []
            },
            basicInfo: [
              { icon: '历', label: '时期', value: '洪武元年' },
              { icon: '身', label: '身份', value: '皇帝' }
            ],
            wearerText: '',
            sceneText: '',
            structureParts: []
          }
        }
      })
      return
    }
    originalRequest(options)
  }

  try {
    requireFresh(path.join(projectRoot, 'subpkg', 'detail', 'detail.js'))
    const page = makePageInstance(pageDefinition)
    page.onLoad({ id: 'backend-only-detail' })
    await new Promise(resolve => setImmediate(resolve))

    assert.ok(requestedUrls.some(url => url.includes('id=backend-only-detail')))
    assert.equal(page.data.costumeId, 'backend-only-detail')
    assert.equal(page.data.topSection.title, '后台竖排标题')
    assert.equal(page.data.heroImage, 'http://127.0.0.1:3000/uploads/detail/hero.png')
    assert.deepEqual(page.data.detailInfoCards.map(item => item.value), ['洪武元年', '皇帝'])
    assert.equal(page.data.wearerText, '')
    assert.equal(page.data.sceneText, '')
  } finally {
    wx.request = originalRequest
    defaultGlobalData.detailConfigApi = ''
  }
})

test('detail AI try-on requires consent and shows the generated result', async () => {
  const originalRequest = wx.request
  const originalFileSystem = wx.getFileSystemManager
  const submitted = []
  wx.getFileSystemManager = () => ({ readFile: options => options.success({ data: new ArrayBuffer(32) }) })
  wx.request = options => {
    if (!options.url.includes('/tryon/')) return originalRequest(options)
    let data
    if (options.url.includes('/config?')) data = { enabled: true }
    else if (options.method === 'POST') {
      submitted.push(options)
      data = { id: 'test-job', token: 'private-token', status: 'queued' }
    } else data = { status: 'succeeded', resultUrl: 'https://private.example/result.jpg?signature=test' }
    options.success({ statusCode: 200, data: { code: 0, data } })
  }
  try {
    requireFresh(path.join(projectRoot, 'subpkg', 'detail', 'detail.js'))
    const page = makePageInstance(pageDefinition)
    page.setData({ costumeId: 'mamian', tryOnPhoto: '/tmp/portrait.jpg' })
    await page.openTryOn()
    await page.generateTryOn()
    assert.equal(submitted.length, 0)
    assert.match(page.data.tryOnError, /授权/)
    page.toggleTryOnConsent()
    await page.generateTryOn()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(submitted.length, 1)
    assert.equal(submitted[0].header['x-miniapp-platform'], 'wechat')
    assert.equal(submitted[0].header['x-tryon-consent'], 'true')
    assert.equal(page.data.tryOnBusy, false)
    assert.match(page.data.tryOnResult, /private\.example/)
    page.toggleTryOnCompare()
    assert.equal(page.data.tryOnComparing, true)
    await page.deleteTryOnResult()
    assert.equal(page.data.tryOnResult, '')
    assert.equal(page.data.tryOnPhoto, '')
    page.onUnload()
  } finally {
    wx.request = originalRequest
    wx.getFileSystemManager = originalFileSystem
  }
})

test('quiz scoring closes the loop from every answer path to a configured result identity', () => {
  const localQuiz = requireFresh(path.join(projectRoot, 'data', 'quiz.js'))
  const adminConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'admin', 'data', 'config.json'), 'utf8'))

  requireFresh(path.join(projectRoot, 'pages', 'quiz', 'quiz.js'))
  const page = makePageInstance(pageDefinition)

  const assertClosedLoop = (label, quizConfig, profiles) => {
    const questions = quizConfig.questions || []
    const identities = quizConfig.identityCards || []
    const identityMap = new Map(identities.map(identity => [identity.type, identity]))
    const reachedTypes = new Set()

    assert.equal(questions.length, 8, `${label}: question count`)
    assert.equal(identities.length, 28, `${label}: identity count`)

    questions.forEach((question, questionIndex) => {
      assert.equal((question.options || []).length, 4, `${label}: q${questionIndex + 1} option count`)
      ;(question.options || []).forEach((option, optionIndex) => {
        assert.ok(option.type, `${label}: q${questionIndex + 1} option ${optionIndex + 1} type`)
        assert.ok(
          Object.keys(option.identityScores || {}).length > 0,
          `${label}: q${questionIndex + 1} option ${optionIndex + 1} identity scores`
        )
        Object.keys(option.identityScores || {}).forEach(type => {
          assert.ok(identityMap.has(type), `${label}: unknown scored identity ${type}`)
        })
      })
    })

    page.data.questions = questions
    page.data.identityCards = identities

    const optionCounts = questions.map(question => (question.options || []).length)
    const total = optionCounts.reduce((result, count) => result * count, 1)
    assert.equal(total, 65536, `${label}: exhaustive answer paths`)

    for (let cursor = 0; cursor < total; cursor += 1) {
      let rest = cursor
      const answers = questions.map((question, questionIndex) => {
        const optionIndex = rest % optionCounts[questionIndex]
        rest = Math.floor(rest / optionCounts[questionIndex])
        return question.options[optionIndex].type
      })
      const finalType = page.pickType(answers)
      const identity = identityMap.get(finalType)
      assert.ok(identity, `${label}: calculated identity exists: ${finalType}`)

      const profile = profiles[finalType]
      assert.ok(profile, `${label}: result profile exists: ${finalType}`)
      const resultTitle = (profile.result && profile.result.title) || profile.title || profile.name
      assert.equal(resultTitle, identity.title, `${label}: result title matches ${finalType}`)
      reachedTypes.add(finalType)
    }

    assert.equal(reachedTypes.size, identities.length, `${label}: all identities can be reached`)
  }

  assertClosedLoop('local-default', localQuiz, localQuiz.profiles)
  assertClosedLoop('admin-config', adminConfig.quiz || {}, (adminConfig.results || {}).profiles || {})
})

test('reveal-complete page binds the portrait to the calculated identity type', async () => {
  const originalRequest = wx.request
  defaultGlobalData.quizConfigApi = 'http://127.0.0.1:3000/api/miniapp/quiz-config'
  defaultGlobalData.resultConfigApi = 'http://127.0.0.1:3000/api/miniapp/result-config?type={type}'
  wx.request = options => {
    const data = options.url.includes('/quiz-config')
      ? { identityCards: [{ type: 'heroic', revealImage: '/uploads/quiz/identities/reveal/heroic.png' }] }
      : { resultPage: { revealComplete: { portraitImage: '/uploads/default.png' } } }
    options.success && options.success({ statusCode: 200, data: { code: 0, data } })
  }

  try {
    requireFresh(path.join(projectRoot, 'subpkg', 'reveal-complete', 'reveal-complete.js'))
    const page = makePageInstance(pageDefinition)
    await page.loadBackendConfig('heroic')
    assert.equal(
      page.data.revealComplete.portraitImage,
      'http://127.0.0.1:3000/uploads/quiz/identities/reveal/heroic.png'
    )
    await page.loadBackendConfig('elegant')
    assert.equal(
      page.data.revealComplete.portraitImage,
      'http://127.0.0.1:3000/uploads/default.png'
    )
  } finally {
    wx.request = originalRequest
    defaultGlobalData.quizConfigApi = ''
    defaultGlobalData.resultConfigApi = ''
  }
})

test('quiz benefit floating window and benefit CTA navigate to the intended pages', async () => {
  seedAuthorizedProfile()
  requireFresh(path.join(projectRoot, 'pages', 'quiz', 'quiz.js'))
  const quizPage = makePageInstance(pageDefinition)
  quizPage.openLimitedReward()
  assert.deepEqual(navigations.pop(), {
    type: 'navigateTo',
    url: '/subpkg/beta-benefit/beta-benefit'
  })
  quizPage.closeBetaBenefitFloat()
  assert.equal(quizPage.data.showBetaBenefitFloat, false)

  requireFresh(path.join(projectRoot, 'subpkg', 'beta-benefit', 'beta-benefit.js'))
  const benefitPage = makePageInstance(pageDefinition)
  benefitPage.data.isAvailable = true
  benefitPage.goTest()
  const testNavigation = navigations.pop()
  assert.equal(testNavigation.type, 'switchTab')
  assert.equal(testNavigation.url, '/pages/quiz/quiz')
  assert.equal(storage.get('ming_quiz_autostart'), true)

  requireFresh(path.join(projectRoot, 'pages', 'quiz', 'quiz.js'))
  const directQuizPage = makePageInstance(pageDefinition)
  directQuizPage.onShow()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(directQuizPage.data.started, true)
  assert.equal(directQuizPage.data.current, 0)
  assert.equal(directQuizPage.data.currentNumber, 1)
  assert.equal(storage.get('ming_quiz_autostart'), false)

  benefitPage.data.isAvailable = false
  benefitPage.data.benefit.soldOutText = '本期福利已领完'
  benefitPage.goTest()
  assert.equal(toasts.pop().title, '本期福利已领完')
})

test('customer-service feature opens the feedback contact page', () => {
  requireFresh(path.join(projectRoot, 'pages', 'mine', 'mine.js'))
  const minePage = makePageInstance(pageDefinition)
  minePage.handleFeature({ currentTarget: { dataset: { action: 'service' } } })
  assert.equal(navigations.length, 1)
  assert.equal(navigations[0].type, 'navigateTo')
  assert.equal(navigations[0].url, '/subpkg/feedback/feedback')
})

test('mine profile avatar edit requires login before settings', () => {
  const markup = fs.readFileSync(path.join(projectRoot, 'pages', 'mine', 'mine.wxml'), 'utf8')
  assert.match(markup, /class="avatar-wrap"[\s\S]*?bindtap="editProfile"/)
  assert.match(markup, /class="profile-edit-row"[\s\S]*?bindtap="editProfile"/)

  requireFresh(path.join(projectRoot, 'pages', 'mine', 'mine.js'))
  const minePage = makePageInstance(pageDefinition)
  minePage.editProfile()
  assert.equal(navigations.length, 1)
  assert.equal(navigations[0].type, 'navigateTo')
  assert.match(navigations[0].url, /^\/subpkg\/login\/login\?/)
  assert.match(navigations[0].url, /redirect=%2Fsubpkg%2Fsettings%2Fsettings/)

  navigations.length = 0
  seedAuthorizedProfile()
  minePage.editProfile()
  assert.equal(navigations.length, 1)
  assert.equal(navigations[0].type, 'navigateTo')
  assert.equal(navigations[0].url, '/subpkg/settings/settings')
})

test('mine profile stacks favorite pill and shows latest acquired identity', () => {
  seedAuthorizedProfile()
  storage.set('dm_test_records', [
    {
      id: 'record-old',
      identityType: 'jiangnan_shizu_xiaojie',
      identityName: '江南士族小姐',
      status: '已完成',
      createdAt: '2026-08-30 09:00'
    },
    {
      id: 'record-new',
      identityType: 'zhonggong_huanghou',
      status: '已完成',
      createdAt: '2026-09-01 10:00'
    }
  ])
  const markup = fs.readFileSync(path.join(projectRoot, 'pages', 'mine', 'mine.wxml'), 'utf8')
  const styles = fs.readFileSync(path.join(projectRoot, 'pages', 'mine', 'mine.wxss'), 'utf8')

  assert.match(markup, /获得身份：{{user\.identity}}/)
  assert.match(markup, /class="profile-pill favorite-pill"/)
  assert.match(styles, /\.profile-copy\s*\{[\s\S]*?flex-direction: column[\s\S]*?align-items: flex-start/)
  assert.match(styles, /\.profile-pill\s*\{[\s\S]*?display: flex/)

  requireFresh(path.join(projectRoot, 'pages', 'mine', 'mine.js'))
  const minePage = makePageInstance(pageDefinition)
  minePage.onShow()

  assert.equal(minePage.data.user.identity, '中宫皇后')
  assert.equal(minePage.data.records.find(item => item.action === 'identity').desc, '已解锁 2 个身份')
})

test('mine page keeps private data empty before login', () => {
  storage.set('ming_profile_type', 'heroic')
  storage.set('dm_favorites', [
    { id: 'mamian', name: '马面裙', image: '/uploads/quiz/questions/q01-a.jpg' }
  ])
  storage.set('dm_browse_history', [
    { id: 'mamian', name: '马面裙', visitedAt: Date.now() }
  ])
  storage.set('dm_test_records', [
    {
      id: 'record-local',
      identityType: 'zhonggong_huanghou',
      identityName: '中宫皇后',
      status: '已完成',
      createdAt: '2026-09-01 10:00'
    }
  ])

  const markup = fs.readFileSync(path.join(projectRoot, 'pages', 'mine', 'mine.wxml'), 'utf8')
  assert.match(markup, /wx:if="\{\{isLoggedIn\}\}"[\s\S]*?class="profile-pill identity-pill"/)
  assert.match(markup, /wx:if="\{\{isLoggedIn\}\}" class="favorite-summary"/)
  assert.match(markup, /wx:if="\{\{item\.desc\}\}" class="record-desc"/)

  requireFresh(path.join(projectRoot, 'pages', 'mine', 'mine.js'))
  const minePage = makePageInstance(pageDefinition)
  minePage.onShow()

  assert.equal(minePage.data.isLoggedIn, false)
  assert.equal(minePage.data.user.identity, '')
  assert.equal(minePage.data.user.favoriteCount, 0)
  assert.deepEqual(minePage.data.favorites, [])
  assert.deepEqual(minePage.data.records.map(item => item.desc), ['', '', ''])

  minePage.goFavorites()
  assert.equal(navigations[0].type, 'navigateTo')
  assert.match(navigations[0].url, /^\/subpkg\/login\/login\?/)
})

test('settings page uses left labels, right-aligned values and readonly logged-in phone', async () => {
  seedAuthorizedProfile()
  const markup = fs.readFileSync(path.join(projectRoot, 'subpkg', 'settings', 'settings.wxml'), 'utf8')
  const styles = fs.readFileSync(path.join(projectRoot, 'subpkg', 'settings', 'settings.wxss'), 'utf8')

  assert.doesNotMatch(markup, /open-type="getPhoneNumber"/)
  assert.doesNotMatch(markup, /bindgetphonenumber="handlePhoneNumber"/)
  assert.doesNotMatch(markup, /<button class="setting-row/)
  assert.match(markup, /class="setting-row avatar-row"/)
  assert.match(markup, /class="avatar-hit-button"[\s\S]*?open-type="chooseAvatar"/)
  assert.match(markup, /class="setting-row last-row readonly-row"/)
  assert.match(markup, /class="settings-avatar"/)
  assert.match(markup, /wx:if="\{\{isLoggedIn\}\}" class="logout-button"/)
  assert.match(styles, /\.setting-row-main\s*\{[\s\S]*?flex: 0 0 250rpx/)
  assert.match(styles, /\.setting-value\s*\{[\s\S]*?text-align: right/)
  assert.match(styles, /\.avatar-hit-button\s*\{[\s\S]*?position: absolute[\s\S]*?opacity: 0/)
  assert.match(styles, /\.avatar-value\s*\{[\s\S]*?justify-content: flex-end/)
  assert.match(styles, /\.settings-avatar\s*\{[\s\S]*?width: 104rpx[\s\S]*?height: 104rpx/)

  requireFresh(path.join(projectRoot, 'subpkg', 'settings', 'settings.js'))
  const settingsPage = makePageInstance(pageDefinition)
  settingsPage.onLoad()
  await settingsPage.onShow()

  assert.equal(settingsPage.data.user.phone, '13800000000')
  assert.equal(settingsPage.data.displayPhone, '138****0000')
  assert.equal(settingsPage.data.isLoggedIn, true)
})

test('settings logout clears login state and hides logout action', async () => {
  seedAuthorizedProfile()
  const originalShowModal = wx.showModal
  let logoutConfirmCount = 0
  wx.showModal = options => {
    logoutConfirmCount += 1
    options.success && options.success({ confirm: true })
  }

  try {
    requireFresh(path.join(projectRoot, 'subpkg', 'settings', 'settings.js'))
    const settingsPage = makePageInstance(pageDefinition)
    settingsPage.onLoad()
    await settingsPage.onShow()

    assert.equal(settingsPage.data.isLoggedIn, true)
    settingsPage.logout()

    assert.equal(storage.get('daming_user_profile'), undefined)
    assert.equal(settingsPage.data.isLoggedIn, false)
    assert.equal(settingsPage.data.displayPhone, '未绑定')
    assert.equal(settingsPage.data.user.phone, '')
    assert.equal(logoutConfirmCount, 1)
    assert.equal(toasts.pop().title, '已退出登录')

    settingsPage.logout()
    assert.equal(settingsPage.data.isLoggedIn, false)
    assert.equal(logoutConfirmCount, 1)
  } finally {
    wx.showModal = originalShowModal
  }
})

test('mine identity entry opens the identity gallery', () => {
  seedAuthorizedProfile()
  requireFresh(path.join(projectRoot, 'pages', 'mine', 'mine.js'))
  const minePage = makePageInstance(pageDefinition)
  minePage.handleRecord({ currentTarget: { dataset: { action: 'identity' } } })
  assert.equal(navigations.length, 1)
  assert.equal(navigations[0].type, 'navigateTo')
  assert.equal(navigations[0].url, '/subpkg/identity-gallery/identity-gallery')
})

test('identity gallery derives unlocked cards from completed test results', async () => {
  const { identityCards: defaultIdentityCards } = requireFresh(path.join(projectRoot, 'data', 'quiz.js'))
  storage.set('dm_test_records', [
    { id: 'record-heroic', identityType: 'heroic', status: '已完成', createdAt: '2026-08-14 10:00' }
  ])
  storage.set('ming_profile_type', 'elegant')
  requireFresh(path.join(projectRoot, 'subpkg', 'identity-gallery', 'identity-gallery.js'))
  const galleryPage = makePageInstance(pageDefinition)
  await galleryPage.loadCollection()

  assert.equal(galleryPage.data.totalCount, defaultIdentityCards.length)
  assert.equal(galleryPage.data.unlockedCount, 2)
  assert.equal(galleryPage.data.identities.find(item => item.type === 'bianzhen_junshi').unlocked, true)
  assert.equal(galleryPage.data.identities.find(item => item.type === 'zhonggong_huanghou').unlocked, false)

  galleryPage.openIdentity({ currentTarget: { dataset: { type: 'bianzhen_junshi' } } })
  assert.equal(navigations.pop().url, '/subpkg/result/result?type=bianzhen_junshi')
})
