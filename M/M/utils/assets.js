const LOCAL_ASSET_PREFIXES = [
  '/assets/',
  '/subpkg/assets/'
]

const isAbsoluteUrl = value => /^https?:\/\//i.test(value)

const isLocalAssetPath = value => (
  typeof value === 'string'
  && !isAbsoluteUrl(value)
  && LOCAL_ASSET_PREFIXES.some(prefix => value.indexOf(prefix) === 0)
)

const getStaticAssetBase = () => {
  try {
    const app = typeof getApp === 'function' ? getApp() : null
    const globalData = app && app.globalData ? app.globalData : {}
    const base = globalData.staticAssetBase || globalData.assetBase || ''
    return typeof base === 'string' ? base.replace(/\/+$/, '') : ''
  } catch (error) {
    return ''
  }
}

const assetUrl = value => {
  if (!isLocalAssetPath(value)) return value

  const base = getStaticAssetBase()
  return base ? `${base}${value}` : value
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
