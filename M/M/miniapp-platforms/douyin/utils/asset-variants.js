const STATIC_ASSET_PREFIX = '/uploads/static'

const FAST_STATIC_ASSET_VARIANTS = {
  '/assets/images/home/top-bg.png': '/assets/images/home/top-bg.jpg',
  '/assets/images/home/recommend-bg.png': '/assets/images/home/recommend-bg.jpg',
  '/assets/images/home/quiz-card-bg.png': '/assets/images/home/quiz-card-bg.jpg',
  '/assets/images/mine/mine-page-bg.png': '/assets/images/mine/mine-page-bg.jpg',
  '/assets/images/quiz/quiz-landing-bg.png': '/assets/images/quiz/quiz-landing-bg.jpg',
  '/assets/images/quiz/quiz-paper-layer-bg.png': '/assets/images/quiz/quiz-paper-layer-bg.jpg',
  '/assets/images/quiz/quiz-paper-layer-bg-cropped.png': '/assets/images/quiz/quiz-paper-layer-bg-cropped.jpg',
  '/assets/images/quiz/quiz-answer-bg.png': '/assets/images/quiz/quiz-answer-bg.jpg',
  '/assets/images/quiz/quiz-v2-hero-full.png': '/assets/images/quiz/quiz-v2-hero-full.jpg',
  '/assets/images/quiz/quiz-v2-intro-full.png': '/assets/images/quiz/quiz-v2-intro-full.jpg',
  '/assets/images/reveal/reveal-complete-portrait.png': '/assets/images/reveal/reveal-complete-portrait.jpg'
}

const normalizeSlashes = value => String(value || '').replace(/\\/g, '/')

const fastStaticPathVariant = value => {
  const pathname = normalizeSlashes(value)
  if (FAST_STATIC_ASSET_VARIANTS[pathname]) return FAST_STATIC_ASSET_VARIANTS[pathname]

  if (pathname.indexOf(`${STATIC_ASSET_PREFIX}/`) === 0) {
    const localPath = pathname.slice(STATIC_ASSET_PREFIX.length)
    const variant = FAST_STATIC_ASSET_VARIANTS[localPath]
    if (variant) return `${STATIC_ASSET_PREFIX}${variant}`
  }

  return pathname
}

const preferAssetVariant = value => {
  if (typeof value !== 'string' || !value) return value

  const localVariant = fastStaticPathVariant(value)
  if (localVariant !== value) return localVariant

  if (!/^https?:\/\//i.test(value)) return value

  try {
    const parsed = new URL(value)
    const nextPathname = fastStaticPathVariant(parsed.pathname)
    if (nextPathname === parsed.pathname) return value
    parsed.pathname = nextPathname
    return parsed.toString()
  } catch (error) {
    return value
  }
}

const withPreferredAssetVariants = value => {
  if (Array.isArray(value)) {
    return value.map(withPreferredAssetVariants)
  }

  if (value && typeof value === 'object') {
    return Object.keys(value).reduce((result, key) => {
      result[key] = withPreferredAssetVariants(value[key])
      return result
    }, {})
  }

  return preferAssetVariant(value)
}

module.exports = {
  FAST_STATIC_ASSET_VARIANTS,
  preferAssetVariant,
  withPreferredAssetVariants
}
