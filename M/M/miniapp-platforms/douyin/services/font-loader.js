const APP_FONT_FAMILY = 'MingWenKai'
const FONT_FILE_NAME = 'ming-wenkai-subset.woff'

let loadingPromise = null

const fontSourceUrl = staticAssetBase => {
  const base = String(staticAssetBase || '').replace(/\/+$/, '')
  return `${base}/fonts/${FONT_FILE_NAME}`
}

const loadAppFont = (staticAssetBase, options = {}) => {
  if (loadingPromise) return loadingPromise

  if (!staticAssetBase || typeof tt === 'undefined' || typeof tt.loadFontFace !== 'function') {
    return Promise.resolve(false)
  }

  const sourceUrl = fontSourceUrl(staticAssetBase)
  loadingPromise = new Promise(resolve => {
    const startLoading = () => {
      tt.loadFontFace({
        global: true,
        family: APP_FONT_FAMILY,
        source: `url("${sourceUrl}")`,
        desc: {
          style: 'normal',
          weight: 'normal'
        },
        success() {
          resolve(true)
        },
        fail(error) {
          loadingPromise = null
          console.warn('统一字体加载失败，将使用系统备用字体', error)
          resolve(false)
        }
      })
    }

    const startWhenAllowed = () => {
      if (!options.wifiOnly || typeof tt.getNetworkType !== 'function') {
        startLoading()
        return
      }

      tt.getNetworkType({
        success(result = {}) {
          if (String(result.networkType || '').toLowerCase() === 'wifi') {
            startLoading()
            return
          }
          resolve(false)
        },
        fail() {
          resolve(false)
        }
      })
    }

    const delayMs = Math.max(0, Number((options || {}).delayMs) || 0)
    if (delayMs > 0 && typeof setTimeout === 'function') {
      setTimeout(startWhenAllowed, delayMs)
      return
    }

    startWhenAllowed()
  })

  return loadingPromise
}

const resetFontLoaderForTest = () => {
  loadingPromise = null
}

module.exports = {
  APP_FONT_FAMILY,
  FONT_FILE_NAME,
  fontSourceUrl,
  loadAppFont,
  resetFontLoaderForTest
}
