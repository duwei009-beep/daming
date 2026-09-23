const { assetUrl } = require('../utils/assets')
const { getClientId } = require('./analytics')
const { syncUserLogin } = require('./user-sync')

const PROFILE_STORAGE_KEY = 'daming_user_profile'
const DEFAULT_AVATAR = assetUrl('/assets/images/mine/mine-avatar.png')
const AUTH_SOURCE = 'douyin'
const PLACEHOLDER_NAMES = Array.from(new Set(['未登录', '小程序用户', '抖音用户', '抖音用户']))
let preparedPhoneLoginPromise = null

const trim = value => String(value || '').trim()
const normalizePlatform = value => {
  const source = trim(value).toLowerCase()
  if (/douyin|toutiao|\btt\b/.test(source)) return 'douyin'
  if (/wechat|weixin|\bwx\b/.test(source)) return 'wechat'
  return AUTH_SOURCE
}
const cleanName = value => {
  const name = trim(value)
  return PLACEHOLDER_NAMES.includes(name) ? '' : name
}
const isRemoteUrl = value => {
  const url = trim(value)
  return /^https?:\/\//i.test(url) && !/^https?:\/\/tmp\//i.test(url)
}
const isPlaceholderAvatar = value => {
  const avatar = trim(value)
  return !avatar || avatar === DEFAULT_AVATAR || /\/mine-avatar\.(png|jpg|jpeg|webp)(?:\?|$)/i.test(avatar)
}
const getSafeClientId = () => {
  try {
    return getClientId()
  } catch (error) {
    return ''
  }
}

const platformAuthorizedAt = user => (
  AUTH_SOURCE === 'douyin'
    ? user.douyinAuthorizedAt
    : user.wechatAuthorizedAt
)

const maskPhone = phone => {
  const value = trim(phone)
  if (!value) return ''
  if (/^1\d{10}$/.test(value)) return `${value.slice(0, 3)}****${value.slice(-4)}`
  return value
}

const readStorage = (key, fallback) => {
  try {
    const value = tt.getStorageSync(key)
    return value === undefined || value === null || value === '' ? fallback : value
  } catch (error) {
    return fallback
  }
}

const writeStorage = (key, value) => {
  try {
    tt.setStorageSync(key, value)
  } catch (error) {
    console.warn('保存授权资料失败', error)
  }
}

const removeStorage = key => {
  try {
    tt.removeStorageSync(key)
  } catch (error) {
    console.warn('清除授权资料失败', error)
  }
}

const normalizeProfile = profile => {
  const source = profile && typeof profile === 'object' ? profile : {}
  const name = cleanName(source.name || source.nickname)
  const phone = trim(source.phone || source.boundPhone)
  const avatar = trim(source.avatar || source.avatarUrl)
  const normalized = {
    ...source,
    id: trim(source.id || source.userId),
    openid: trim(source.openid),
    unionid: trim(source.unionid),
    name,
    nickname: name,
    avatar,
    avatarUrl: avatar,
    phone,
    boundPhone: phone,
    displayPhone: maskPhone(phone),
    clientId: trim(source.clientId) || getSafeClientId(),
    platform: normalizePlatform(source.platform || source.authSource || source.source),
    authSource: normalizePlatform(source.authSource || source.platform || source.source),
    wechatAuthorizedAt: trim(source.wechatAuthorizedAt),
    douyinAuthorizedAt: trim(source.douyinAuthorizedAt),
    phoneAuthorizedAt: trim(source.phoneAuthorizedAt),
    profileCompletedAt: trim(source.profileCompletedAt),
    signature: trim(source.signature)
  }
  delete normalized.loginCode
  delete normalized.code
  delete normalized.phoneCode
  delete normalized.getPhoneNumberCode
  delete normalized.encryptedData
  delete normalized.iv
  return normalized
}

const getStoredProfile = () => normalizeProfile(readStorage(PROFILE_STORAGE_KEY, {}))

const saveStoredProfile = profile => {
  const normalized = normalizeProfile(profile)
  writeStorage(PROFILE_STORAGE_KEY, normalized)
  return normalized
}

const clearStoredProfile = () => removeStorage(PROFILE_STORAGE_KEY)

const hasRealWechatProfile = profile => {
  const user = normalizeProfile(profile)
  return Boolean(
    user.id
    && user.id !== 'local-miniapp-user'
    && platformAuthorizedAt(user)
    && user.profileCompletedAt
    && user.name
    && user.avatar
    && !isPlaceholderAvatar(user.avatar)
    && /^1\d{10}$/.test(user.phone || '')
    && user.phoneAuthorizedAt
  )
}

const hasWechatPhoneLogin = profile => {
  const user = normalizeProfile(profile)
  return Boolean(
    user.id
    && user.id !== 'local-miniapp-user'
    && platformAuthorizedAt(user)
    && /^1\d{10}$/.test(user.phone || '')
    && user.phoneAuthorizedAt
  )
}

const wxLogin = ({ force = false } = {}) => new Promise((resolve, reject) => {
  tt.login({
    ...(force ? { force: true } : {}),
    success(result) {
      if (result && result.code) {
        resolve(result.code)
        return
      }
      reject(new Error('抖音登录失败，请稍后重试'))
    },
    fail: reject
  })
})

const getDouyinUserProfile = ({ force = true } = {}) => new Promise((resolve, reject) => {
  if (typeof tt.getUserProfile !== 'function') {
    reject(new Error('当前抖音版本暂不支持用户资料授权'))
    return
  }

  tt.getUserProfile({
    force,
    success(result = {}) {
      const userInfo = result.userInfo || {}
      const nickname = trim(userInfo.nickName || userInfo.nickname)
      const avatar = trim(userInfo.avatarUrl)
      resolve({
        name: nickname,
        nickname,
        avatar,
        avatarUrl: avatar
      })
    },
    fail: reject
  })
})

const syncDouyinUserProfile = async (profile = {}) => {
  const nickname = cleanName(profile.name || profile.nickname)
  const avatarSource = trim(profile.avatar || profile.avatarUrl)
  if (!nickname && !avatarSource) return getStoredProfile()

  const stored = getStoredProfile()
  if (!stored.id || stored.id === 'local-miniapp-user') return stored

  const avatar = isPlaceholderAvatar(avatarSource)
    ? ''
    : await uploadProfileAvatar(avatarSource)
  const payload = {
    ...stored,
    ...profile,
    name: nickname,
    nickname,
    avatar,
    avatarUrl: avatar,
    clientId: getSafeClientId(),
    platform: AUTH_SOURCE,
    authSource: AUTH_SOURCE,
    source: 'login-user-profile-auth'
  }
  const synced = await syncUserLogin(payload)
  return saveStoredProfile({
    ...payload,
    ...synced,
    name: synced.name || synced.nickname || nickname,
    nickname: synced.nickname || synced.name || nickname,
    avatar: synced.avatar || synced.avatarUrl || avatar,
    avatarUrl: synced.avatarUrl || synced.avatar || avatar
  })
}

const preparePhoneLogin = ({ force = false } = {}) => {
  if (AUTH_SOURCE !== 'douyin') return Promise.resolve('')
  if (!preparedPhoneLoginPromise || force) {
    const pending = wxLogin({ force: true })
    const prepared = pending.catch(error => {
      if (preparedPhoneLoginPromise === prepared) preparedPhoneLoginPromise = null
      throw error
    })
    preparedPhoneLoginPromise = prepared
  }
  return preparedPhoneLoginPromise
}

const consumePhoneLoginCode = async () => {
  if (AUTH_SOURCE !== 'douyin') return wxLogin()
  const pending = preparedPhoneLoginPromise || preparePhoneLogin()
  try {
    return await pending
  } finally {
    if (preparedPhoneLoginPromise === pending) preparedPhoneLoginPromise = null
  }
}

const readLocalFile = filePath => new Promise((resolve, reject) => {
  if (!filePath || isRemoteUrl(filePath)) {
    resolve(null)
    return
  }
  if (!tt.getFileSystemManager) {
    reject(new Error('当前抖音版本暂不支持头像读取'))
    return
  }
  tt.getFileSystemManager().readFile({
    filePath,
    success: result => resolve(result.data),
    fail: reject
  })
})

const extensionFromPath = filePath => {
  const matched = trim(filePath).match(/\.([a-zA-Z0-9]+)(?:\?|$)/)
  const ext = matched ? matched[1].toLowerCase() : ''
  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) return ext === 'jpeg' ? 'jpg' : ext
  return 'jpg'
}

const uploadProfileAvatar = async avatarPath => {
  if (!avatarPath || isRemoteUrl(avatarPath)) return avatarPath || ''
  const bytes = await readLocalFile(avatarPath)
  if (!bytes) return avatarPath

  const app = getApp()
  const apiBase = app && app.globalData ? app.globalData.apiBase || '' : ''
  if (!apiBase) return avatarPath

  return new Promise((resolve, reject) => {
    tt.request({
      url: `${apiBase}/profile-avatar?filename=avatar.${extensionFromPath(avatarPath)}`,
      method: 'POST',
      data: bytes,
      header: {
        'content-type': 'application/octet-stream'
      },
      success(response) {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(new Error(`头像上传失败: HTTP ${response.statusCode}`))
          return
        }
        const body = response.data || {}
        const payload = body.data || body
        resolve(payload.url || payload.path || avatarPath)
      },
      fail: reject
    })
  })
}

const syncWechatProfile = async (profile = {}) => {
  const stored = getStoredProfile()
  const loginCode = await consumePhoneLoginCode()
  const avatarSource = profile.avatar || profile.avatarUrl || stored.avatar
  const avatar = isPlaceholderAvatar(avatarSource)
    ? ''
    : await uploadProfileAvatar(avatarSource)
  const payload = {
    ...stored,
    ...profile,
    avatar,
    avatarUrl: avatar,
    loginCode,
    requireWechatAuth: true,
    requirePlatformAuth: true,
    clientId: getSafeClientId(),
    platform: AUTH_SOURCE,
    authSource: AUTH_SOURCE,
    source: profile.source || `miniapp-${AUTH_SOURCE}-auth`
  }
  const synced = await syncUserLogin(payload)
  return saveStoredProfile({
    ...payload,
    ...synced,
    name: synced.name || synced.nickname || payload.name || payload.nickname || '',
    nickname: synced.nickname || synced.name || payload.nickname || payload.name || '',
    avatar: synced.avatar || synced.avatarUrl || avatar,
    phone: synced.phone || synced.boundPhone || payload.phone || payload.boundPhone || ''
  })
}

module.exports = {
  PROFILE_STORAGE_KEY,
  DEFAULT_AVATAR,
  clearStoredProfile,
  getDouyinUserProfile,
  getStoredProfile,
  syncDouyinUserProfile,
  hasRealWechatProfile,
  hasWechatPhoneLogin,
  maskPhone,
  normalizeProfile,
  preparePhoneLogin,
  saveStoredProfile,
  syncWechatProfile,
  uploadProfileAvatar,
  wxLogin
}
