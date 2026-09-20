const assert = require('node:assert/strict')
const path = require('node:path')
const test = require('node:test')

const projectRoot = path.resolve(__dirname, '..', '..')
const storage = new Map()
let appGlobalData = {}
let requestHandler = null

global.getApp = () => ({ globalData: appGlobalData })
global.wx = {
  getStorageSync(key) {
    return storage.get(key)
  },
  setStorageSync(key, value) {
    storage.set(key, value)
  },
  getWindowInfo() {
    return {
      windowWidth: 390,
      windowHeight: 800,
      screenHeight: 844,
      statusBarHeight: 47,
      safeArea: { bottom: 820 }
    }
  },
  getMenuButtonBoundingClientRect() {
    return { top: 54, height: 32 }
  },
  request(options) {
    if (!requestHandler) throw new Error(`Unexpected wx.request: ${options.url}`)
    requestHandler(options)
  }
}

test.beforeEach(() => {
  storage.clear()
  appGlobalData = {}
  requestHandler = null
  try {
    require(path.join(projectRoot, 'utils', 'config-cache')).resetConfigCacheForTest()
  } catch (error) {
    // Cache utility may not have been loaded yet.
  }
  delete wx.getAccountInfoSync
  delete wx.getDeviceInfo
  delete wx.getSystemInfoSync
  delete wx.getNetworkType
  delete wx.getImageInfo
  delete wx.loadFontFace
})

test('runtime environment keeps localhost in DevTools but uses HTTPS on real devices', () => {
  const runtimeEnv = require(path.join(projectRoot, 'utils', 'runtime-env'))

  wx.getAccountInfoSync = () => ({ miniProgram: { envVersion: 'develop' } })
  wx.getDeviceInfo = () => ({ platform: 'devtools' })
  assert.equal(runtimeEnv.getServerBase(), 'http://127.0.0.1:3000')

  wx.getDeviceInfo = () => ({ platform: 'ios' })
  assert.equal(runtimeEnv.getServerBase(), 'https://dm.hanguanrj.cn')
  assert.equal(runtimeEnv.getStaticAssetBase(), 'https://cdn.hanguanrj.cn/uploads/static')

  wx.getAccountInfoSync = () => ({ miniProgram: { envVersion: 'release' } })
  wx.getDeviceInfo = () => ({ platform: 'devtools' })
  assert.equal(runtimeEnv.getServerBase(), 'https://dm.hanguanrj.cn')
  assert.equal(runtimeEnv.getStaticAssetBase(), 'https://cdn.hanguanrj.cn/uploads/static')
})

test('app font loader uses the hosted WOFF font globally and retries after failure', async () => {
  const fontLoader = require(path.join(projectRoot, 'services', 'font-loader'))
  fontLoader.resetFontLoaderForTest()

  let requestedOptions = null
  wx.loadFontFace = options => {
    requestedOptions = options
    options.success()
  }

  assert.equal(
    await fontLoader.loadAppFont('https://example.test/uploads/static/'),
    true
  )
  assert.equal(requestedOptions.family, 'MingWenKai')
  assert.equal(requestedOptions.global, true)
  assert.equal(
    requestedOptions.source,
    'url("https://example.test/uploads/static/fonts/ming-wenkai-subset.woff")'
  )
})

test('app font loader skips the large remote font on mobile data', async () => {
  const fontLoader = require(path.join(projectRoot, 'services', 'font-loader'))
  fontLoader.resetFontLoaderForTest()

  let fontRequests = 0
  wx.getNetworkType = options => options.success({ networkType: '4g' })
  wx.loadFontFace = () => { fontRequests += 1 }

  assert.equal(
    await fontLoader.loadAppFont('https://example.test/uploads/static/', { wifiOnly: true }),
    false
  )
  assert.equal(fontRequests, 0)
})

test('asset URLs resolve packaged static assets and uploaded assets', () => {
  appGlobalData = {
    apiBase: 'https://example.test/api/miniapp',
    staticAssetBase: 'https://example.test/uploads/static'
  }
  const { assetUrl, withAssetUrls } = require(path.join(projectRoot, 'utils', 'assets'))

  assert.equal(
    assetUrl('/assets/images/home/top-bg.png'),
    'https://example.test/uploads/static/assets/images/home/top-bg.jpg'
  )
  assert.equal(
    assetUrl('https://cdn.example/uploads/static/assets/images/quiz/quiz-answer-bg.png'),
    'https://cdn.example/uploads/static/assets/images/quiz/quiz-answer-bg.jpg'
  )
  assert.equal(
    assetUrl('/subpkg/assets/images/quiz/result.png'),
    'https://example.test/uploads/static/subpkg/assets/images/quiz/result.png'
  )
  assert.equal(
    assetUrl('/uploads/static/quiz/reward.png'),
    'https://example.test/uploads/static/quiz/reward.png'
  )
  assert.equal(
    assetUrl('/uploads/feedback/screenshot.png'),
    'https://example.test/uploads/feedback/screenshot.png'
  )
  assert.equal(assetUrl('https://cdn.example/image.png'), 'https://cdn.example/image.png')
  assert.deepEqual(withAssetUrls({
    image: '/assets/image.png',
    nested: ['/uploads/static/image.png', 'plain']
  }), {
    image: 'https://example.test/uploads/static/assets/image.png',
    nested: ['https://example.test/uploads/static/image.png', 'plain']
  })
})

test('COS CDN images use a cached WebP response with processing fallback', () => {
  appGlobalData = {
    apiBase: 'https://dm.hanguanrj.cn/api/miniapp',
    staticAssetBase: 'https://cdn.hanguanrj.cn/uploads/static'
  }
  const { assetUrl } = require(path.join(projectRoot, 'utils', 'assets'))

  assert.equal(
    assetUrl('/assets/images/quiz/quiz-cta-button.png'),
    'https://cdn.hanguanrj.cn/uploads/static/assets/images/quiz/quiz-cta-button.png?imageMogr2/format/webp/quality/78/ignore-error/1'
  )
  assert.equal(
    assetUrl('https://cdn.hanguanrj.cn/uploads/quiz/identities/scenes/daming_tianzi.png'),
    'https://cdn.hanguanrj.cn/uploads/quiz/identities/scenes/daming_tianzi.png?imageMogr2/format/webp/quality/78/ignore-error/1'
  )
  assert.equal(
    assetUrl('https://cdn.hanguanrj.cn/image.png?v=2'),
    'https://cdn.hanguanrj.cn/image.png?v=2'
  )
})

test('current route images are preloaded immediately from the optimized CDN URL', () => {
  appGlobalData = {
    apiBase: 'https://dm.hanguanrj.cn/api/miniapp',
    staticAssetBase: 'https://cdn.hanguanrj.cn/uploads/static'
  }
  const prefetch = require(path.join(projectRoot, 'services', 'config-prefetch'))
  prefetch.resetResourcePrefetchForTest()

  const requested = []
  wx.getImageInfo = options => {
    requested.push(options.src)
    options.complete()
  }

  prefetch.warmRouteResources('pages/quiz/quiz')

  assert.equal(requested.length, prefetch.FIRST_SCREEN_STATIC_IMAGES.length)
  assert.ok(requested.every(url => url.includes('imageMogr2/format/webp/quality/78/ignore-error/1')))
})

test('device layout uses menu geometry and safe-area information', () => {
  const { getDeviceLayout, getHeaderMetrics } = require(path.join(projectRoot, 'utils', 'layout'))
  const layout = getDeviceLayout()
  assert.equal(layout.windowWidth, 390)
  assert.equal(layout.navigationHeight, 46)
  assert.equal(layout.navHeight, 93)
  assert.equal(layout.safeBottom, 24)
  assert.equal(layout.isLandscape, false)
  assert.equal(getHeaderMetrics(172).headerHeight, 47 + 172 * 390 / 750)
})

test('browse history deduplicates, orders, groups and clears records', () => {
  const history = require(path.join(projectRoot, 'utils', 'browse-history'))
  history.saveBrowseHistory({
    id: 'mamian',
    name: '马面裙',
    image: '/assets/mamian.png',
    visitedAt: '2026-07-23T10:00:00+08:00'
  })
  history.saveBrowseHistory({
    id: 'yuanling',
    name: '圆领袍',
    image: '/assets/yuanling.png',
    visitedAt: '2026-07-24T10:00:00+08:00'
  })
  history.saveBrowseHistory({
    id: 'mamian',
    name: '马面裙（再次浏览）',
    image: '/assets/mamian.png',
    visitedAt: '2026-07-24T11:00:00+08:00'
  })

  assert.equal(history.getBrowseHistoryCount(), 2)
  const groups = history.groupBrowseHistory()
  assert.equal(groups.flatMap(group => group.items).length, 2)
  assert.equal(groups[0].items[0].name, '马面裙（再次浏览）')
  history.clearBrowseHistory()
  assert.equal(history.getBrowseHistoryCount(), 0)
})

test('favorites persist, deduplicate and can be removed from user pages', () => {
  appGlobalData = {
    staticAssetBase: 'https://example.test/uploads/static'
  }
  const favorites = require(path.join(projectRoot, 'utils', 'favorites'))

  assert.equal(favorites.getFavoriteCount(), 0)

  favorites.saveFavorite({
    id: 'ming-hou',
    name: '明初皇后翟衣',
    image: '/assets/images/detail/ming-hou.png',
    tags: ['后妃冠服', '重大礼仪'],
    favoritedAt: '2026-07-24 10:00'
  })
  favorites.saveFavorite({
    id: 'ming-hou',
    name: '明初皇后翟衣',
    image: '/assets/images/detail/ming-hou.png',
    tags: '后妃冠服、礼仪',
    favoritedAt: '2026-07-24 10:30'
  })

  assert.equal(favorites.getFavoriteCount(), 1)
  assert.equal(favorites.isFavorite('ming-hou'), true)
  assert.equal(
    favorites.readFavorites()[0].image,
    'https://example.test/uploads/static/assets/images/detail/ming-hou.png'
  )
  assert.deepEqual(favorites.readFavorites()[0].tags, ['后妃冠服', '礼仪'])

  favorites.saveFavorite({
    id: 'mamian',
    name: '马面裙',
    image: '/assets/images/quiz/result-outfit-mamian.png',
    favoritedAt: '2026-07-24 11:00'
  })
  assert.equal(favorites.readFavorites()[0].id, 'mamian')

  favorites.removeFavorite('mamian')
  assert.equal(favorites.isFavorite('mamian'), false)
  assert.equal(favorites.getFavoriteCount(), 1)
  assert.equal(
    favorites.mergeFavoriteLists([{ id: 'mamian', name: '马面裙' }])
      .some(item => item.id === 'mamian'),
    false
  )
})

test('test records normalize, deduplicate and enforce the local limit', () => {
  const records = require(path.join(projectRoot, 'utils', 'test-records'))
  const first = records.saveTestRecord({
    recordId: 'record-1',
    identityType: 'elegant',
    answers: [{ type: 'elegant' }, { type: 'elegant' }, { type: 'formal' }],
    createdAt: '2026-07-24 10:00'
  })
  assert.equal(first.identityName, '江南士族小姐')
  assert.ok(first.matchPercent >= 42 && first.matchPercent <= 92)

  const configuredAvatarRecord = records.normalizeTestRecord({
    recordId: 'configured-avatar-record',
    identityType: 'elegant',
    avatar: '/assets/images/quiz/identity-elegant.png',
    createdAt: '2026-07-24 10:30'
  }, {
    identityCards: [{
      type: 'elegant',
      title: '江南士族小姐',
      image: '/uploads/quiz/identities/avatars/jiangnan_shizu_xiaojie.png'
    }]
  })
  assert.equal(
    configuredAvatarRecord.avatar,
    '/uploads/quiz/identities/avatars/jiangnan_shizu_xiaojie.png'
  )

  records.saveTestRecord({
    recordId: 'record-1',
    identityType: 'formal',
    createdAt: '2026-07-24 11:00'
  })
  assert.equal(records.readTestRecords().length, 1)
  assert.equal(records.readTestRecords()[0].identityType, 'formal')

  for (let index = 0; index < 105; index += 1) {
    records.saveTestRecord({
      recordId: `bulk-${index}`,
      identityType: 'scholar',
      createdAt: `2026-07-24 ${String(index % 24).padStart(2, '0')}:00`
    })
  }
  assert.equal(records.readTestRecords().length, 100)
})

test('remote quiz configuration merges defaults and resolves every asset URL', async () => {
  appGlobalData = {
    apiBase: 'https://example.test/api/miniapp',
    staticAssetBase: 'https://example.test/uploads/static',
    quizConfigApi: 'https://example.test/api/miniapp/quiz-config',
    quizConfig: {
      landing: { participantCount: 'inline' }
    }
  }
  requestHandler = (options) => options.success({
    statusCode: 200,
    data: {
      code: 0,
      data: {
        landing: {
          participantCount: 'remote',
          virtualParticipantCount: 123000,
          actualParticipantCount: 456,
          participantTextSuffix: '人已参与',
          backgroundImage: '/assets/images/quiz/landing.png'
        },
        limitedReward: {
          backgroundImage: '/uploads/static/quiz/reward.png'
        }
      }
    }
  })
  const { loadQuizConfig } = require(path.join(projectRoot, 'services', 'quiz-config'))
  const config = await loadQuizConfig()
  assert.equal(config.landing.participantCount, 'remote')
  assert.equal(config.landing.virtualParticipantCount, 123000)
  assert.equal(config.landing.actualParticipantCount, 456)
  assert.equal(config.landing.totalParticipantCount, 123456)
  assert.equal(config.landing.audienceText, '12.3w人已参与')
  assert.equal(
    config.landing.backgroundImage,
    'https://example.test/uploads/static/assets/images/quiz/landing.png'
  )
  assert.equal(
    config.limitedReward.backgroundImage,
    'https://example.test/uploads/static/quiz/reward.png'
  )
  assert.ok(config.questions.length > 0)
  assert.ok(config.identityCards.length > 0)
})

test('config cache deduplicates in-flight requests and serves repeated loads instantly', async () => {
  const { loadCachedConfig, readCachedConfig } = require(path.join(projectRoot, 'utils', 'config-cache'))
  const pending = []
  let requestCount = 0
  requestHandler = options => {
    requestCount += 1
    pending.push(options)
  }

  const first = loadCachedConfig({
    cacheKey: 'test-config',
    url: 'https://example.test/api/config'
  })
  const second = loadCachedConfig({
    cacheKey: 'test-config',
    url: 'https://example.test/api/config'
  })

  assert.equal(requestCount, 1)
  pending[0].success({
    statusCode: 200,
    data: { code: 0, data: { title: '缓存后的配置' } }
  })
  assert.deepEqual(await first, { title: '缓存后的配置' })
  assert.deepEqual(await second, { title: '缓存后的配置' })

  const cached = await loadCachedConfig({
    cacheKey: 'test-config',
    url: 'https://example.test/api/config'
  })
  assert.equal(requestCount, 1)
  assert.deepEqual(cached, { title: '缓存后的配置' })
  assert.deepEqual(readCachedConfig({
    cacheKey: 'test-config',
    url: 'https://example.test/api/config'
  }), { title: '缓存后的配置' })
})

test('config cache returns stale data immediately and refreshes in background', async () => {
  const { loadCachedConfig } = require(path.join(projectRoot, 'utils', 'config-cache'))
  const pending = []
  let requestCount = 0
  requestHandler = options => {
    requestCount += 1
    pending.push(options)
  }

  const first = loadCachedConfig({
    cacheKey: 'stale-config',
    url: 'https://example.test/api/stale-config',
    backgroundRefreshMs: 0
  })

  pending[0].success({
    statusCode: 200,
    data: { code: 0, data: { title: '旧配置' } }
  })
  assert.deepEqual(await first, { title: '旧配置' })

  const second = await loadCachedConfig({
    cacheKey: 'stale-config',
    url: 'https://example.test/api/stale-config',
    backgroundRefreshMs: -1
  })

  assert.deepEqual(second, { title: '旧配置' })
  assert.equal(requestCount, 2)

  pending[1].success({
    statusCode: 200,
    data: { code: 0, data: { title: '新配置' } }
  })
})

test('test-record sync posts, fetches and clears with scoped user identifiers', async () => {
  appGlobalData = { apiBase: 'https://example.test/api/miniapp' }
  const requests = []
  requestHandler = (options) => {
    requests.push(options)
    if (options.method === 'POST') {
      options.success({ statusCode: 200, data: { code: 0, data: options.data } })
      return
    }
    if (options.method === 'GET') {
      options.success({
        statusCode: 200,
        data: {
          code: 0,
          data: [{ id: 'remote-record', identityType: 'elegant', createdAt: '2026-07-24 12:00' }]
        }
      })
      return
    }
    options.success({ statusCode: 200, data: { code: 0, data: { records: [] } } })
  }
  const sync = require(path.join(projectRoot, 'services', 'test-record-sync'))
  await sync.syncTestRecord({ recordId: 'local-record', userId: 'user-1' })
  const fetched = await sync.fetchTestRecords({ userId: 'user-1' })
  assert.ok(fetched.some(item => item.id === 'remote-record'))
  await sync.clearRemoteTestRecords({ userId: 'user-1' })
  assert.equal(requests.length, 3)
  assert.equal(requests[0].data.platform, 'wechat')
  assert.match(requests[1].url, /\?platform=wechat&userId=user-1$/)
  assert.match(requests[2].url, /\?platform=wechat&userId=user-1$/)
})

test('analytics queues failed events and flushes them after recovery', async () => {
  appGlobalData = { apiBase: 'https://example.test/api/miniapp' }
  requestHandler = options => options.fail(new Error('offline'))
  const analytics = require(path.join(projectRoot, 'services', 'analytics'))
  analytics.trackEvent('home_view', { sessionId: 'session-test' })
  await new Promise(resolve => setImmediate(resolve))
  const queued = storage.get('daming_analytics_event_queue')
  assert.equal(queued.length, 1)

  requestHandler = options => options.success({
    statusCode: 200,
    data: { code: 0, data: { accepted: options.data.events.length } }
  })
  await analytics.flushEvents()
  assert.deepEqual(storage.get('daming_analytics_event_queue'), [])
})

test('analytics flush does not discard an event queued during an in-flight request', async () => {
  appGlobalData = { apiBase: 'https://example.test/api/miniapp' }
  const analytics = require(path.join(projectRoot, 'services', 'analytics'))
  storage.set('daming_analytics_event_queue', [{
    id: 'queued-before-flush',
    name: 'home_view',
    clientId: 'client-test'
  }])

  let pendingRequest = null
  requestHandler = options => { pendingRequest = options }
  const flushPromise = analytics.flushEvents()
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(pendingRequest)

  requestHandler = options => options.fail(new Error('offline during flush'))
  analytics.trackEvent('home_view', { id: 'queued-during-flush' })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(storage.get('daming_analytics_event_queue').length, 2)

  pendingRequest.success({
    statusCode: 200,
    data: { code: 0, data: { accepted: 1 } }
  })
  await flushPromise
  assert.deepEqual(
    storage.get('daming_analytics_event_queue').map(item => item.id),
    ['queued-during-flush']
  )
  requestHandler = options => options.success({
    statusCode: 200,
    data: { code: 0, data: { accepted: options.data.events.length } }
  })
  await new Promise(resolve => setTimeout(resolve, 80))
  assert.deepEqual(storage.get('daming_analytics_event_queue'), [])
})
