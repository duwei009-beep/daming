const LOCAL_SERVER_BASE = 'http://127.0.0.1:3000'
const ONLINE_SERVER_BASE = 'https://dm.hanguanrj.cn'

const getServerBase = () => {
  try {
    const accountInfo = wx.getAccountInfoSync()
    const envVersion = (((accountInfo || {}).miniProgram || {}).envVersion) || 'develop'
    return envVersion === 'develop' ? LOCAL_SERVER_BASE : ONLINE_SERVER_BASE
  } catch (error) {
    return LOCAL_SERVER_BASE
  }
}

const SERVER_BASE = getServerBase()
const API_BASE = `${SERVER_BASE}/api/miniapp`
const STATIC_ASSET_BASE = `${SERVER_BASE}/uploads/static`
const { beginSession, flushEvents } = require('./services/analytics')

App({
  onLaunch(options) {
    this.analyticsLaunchOptions = options || {}
  },

  onShow(options) {
    const launchOptions = options || this.analyticsLaunchOptions || {}
    const query = launchOptions.query || {}
    const referrerInfo = launchOptions.referrerInfo || {}
    beginSession({
      scene: launchOptions.scene,
      path: launchOptions.path,
      referrerAppId: referrerInfo.appId,
      inviteId: query.inviteId,
      inviterId: query.inviter
    })
    this.analyticsLaunchOptions = null
  },

  onHide() {
    flushEvents()
  },

  globalData: {
    appName: '大明衣冠局',
    apiBase: API_BASE,
    analyticsApi: `${API_BASE}/analytics/events`,
    staticAssetBase: STATIC_ASSET_BASE,
    quizConfigApi: `${API_BASE}/quiz-config`,
    quizConfig: null,
    atlasConfigApi: `${API_BASE}/atlas-config`,
    atlasConfig: null,
    mineConfigApi: `${API_BASE}/mine-config`,
    mineConfig: null,
    detailConfigApi: `${API_BASE}/detail-config?id={id}`,
    detailConfig: null,
    resultConfigApi: `${API_BASE}/result-config?type={type}`,
    resultConfig: null
  }
})
