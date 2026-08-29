const LOCAL_ASSET_PREFIXES = [
  '/assets/',
  '/subpkg/assets/',
  '/subpkg/beta-benefit/assets/',
  '/subpkg/feedback/assets/',
  '/subpkg/identity-gallery/assets/',
  '/subpkg/invite/assets/'
]
const UPLOAD_ASSET_PREFIX = '/uploads/'

const isAbsoluteUrl = value => /^https?:\/\//i.test(value)

const isLocalAssetPath = value => (
  typeof value === 'string'
  && !isAbsoluteUrl(value)
  && LOCAL_ASSET_PREFIXES.some(prefix => value.indexOf(prefix) === 0)
)

const getGlobalData = () => {
  try {
    const app = typeof getApp === 'function' ? getApp() : null
    return app && app.globalData ? app.globalData : {}
  } catch (error) {
    return {}
  }
}

const trimBase = value => typeof value === 'string' ? value.replace(/\/+$/, '') : ''

const getStaticAssetBase = () => {
  const globalData = getGlobalData()
  return trimBase(globalData.staticAssetBase || globalData.assetBase || '')
}

const getServerBase = () => {
  const globalData = getGlobalData()
  const explicitBase = trimBase(globalData.serverBase || '')
  if (explicitBase) return explicitBase

  const apiBase = trimBase(globalData.apiBase || '')
  if (apiBase) return apiBase.replace(/\/api\/miniapp$/i, '')

  const staticAssetBase = getStaticAssetBase()
  return staticAssetBase.replace(/\/uploads\/static$/i, '')
}

const assetUrl = value => {
  if (isLocalAssetPath(value)) {
    const base = getStaticAssetBase()
    return base ? `${base}${value}` : value
  }

  if (
    typeof value === 'string'
    && !isAbsoluteUrl(value)
    && value.indexOf(UPLOAD_ASSET_PREFIX) === 0
  ) {
    const base = getServerBase()
    return base ? `${base}${value}` : value
  }

  return value
}

const withAssetUrls = value => {
  if (Array.isArray(value)) {
    return value.map(withAssetUrls)
  }

  if (value && typeof value === 'object') {
    return Object.keys(value).reduce((result, key) => {
      result[key] = withAssetUrls(value[key])
      return result
    }, {})
  }

  return assetUrl(value)
}

module.exports = {
  assetUrl,
  withAssetUrls
}
