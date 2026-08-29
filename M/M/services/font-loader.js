const APP_FONT_FAMILY = 'MingWenKai'
const FONT_FILE_NAME = 'ming-wenkai-subset.woff'

let loadingPromise = null

const fontSourceUrl = staticAssetBase => {
  const base = String(staticAssetBase || '').replace(/\/+$/, '')
  return `${base}/fonts/${FONT_FILE_NAME}`
}

const loadAppFont = staticAssetBase => {
  if (loadingPromise) return loadingPromise

  if (!staticAssetBase || typeof wx === 'undefined' || typeof wx.loadFontFace !== 'function') {
    return Promise.resolve(false)
  }

  const sourceUrl = fontSourceUrl(staticAssetBase)
  loadingPromise = new Promise(resolve => {
    wx.loadFontFace({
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
