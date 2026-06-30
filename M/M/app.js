const API_BASE = 'http://127.0.0.1:3000/api/miniapp'
const STATIC_ASSET_BASE = 'http://127.0.0.1:3000/uploads/static'

App({
  globalData: {
    appName: '大明衣冠局',
    apiBase: API_BASE,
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
