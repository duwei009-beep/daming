const { assetUrl } = require('../utils/assets')
const { getClientId } = require('./analytics')

const DISMISS_KEY_PREFIX = 'daming_reward_popup_dismiss_until_'
const CLAIMED_KEY_PREFIX = 'daming_reward_popup_claimed_'
const DISMISS_DURATION_MS = 24 * 60 * 60 * 1000
const REWARD_CLAIM_PAGE = '/subpkg/reward-claim/reward-claim'

const request = options => new Promise((resolve, reject) => {
  tt.request({
    ...options,
    success(response) {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        resolve(response)
        return
      }
      reject(new Error(`周边弹窗请求失败: HTTP ${response.statusCode}`))
    },
    fail: reject
  })
})

const getPayload = response => {
  const body = response && response.data
  if (!body || typeof body !== 'object') return {}
  return body.data && typeof body.data === 'object' ? body.data : body
}

const getApiBase = () => {
  const app = getApp()
  const globalData = app && app.globalData ? app.globalData : {}
  return globalData.apiBase || ''
}

const normalizeClaim = claim => ({
  ...(claim || {}),
  friendAvatar: assetUrl((claim || {}).friendAvatar || ''),
  rewardImage: assetUrl((claim || {}).rewardImage || '')
})

const isLocallyHidden = claimId => {
  if (!claimId) return false
  if (tt.getStorageSync(`${CLAIMED_KEY_PREFIX}${claimId}`)) return true
  const dismissUntil = Number(tt.getStorageSync(`${DISMISS_KEY_PREFIX}${claimId}`) || 0)
  return dismissUntil > Date.now()
}

const checkRewardPopup = async () => {
  const apiBase = getApiBase()
  const clientId = getClientId()
  if (!apiBase || !clientId) return { visible: false }

  const response = await request({
    url: `${apiBase}/reward-popup?clientId=${encodeURIComponent(clientId)}`,
    method: 'GET'
  })
  const payload = getPayload(response)
  const claim = payload.claim || {}
  if (!payload.visible || !claim.id || isLocallyHidden(claim.id)) {
    return { visible: false }
  }

  return {
    visible: true,
    claim: normalizeClaim(claim)
  }
}

const dismissRewardPopup = claimId => {
  if (!claimId) return
  tt.setStorageSync(`${DISMISS_KEY_PREFIX}${claimId}`, Date.now() + DISMISS_DURATION_MS)
}

const getRewardClaimPageUrl = claimId => (
  `${REWARD_CLAIM_PAGE}?claimId=${encodeURIComponent(claimId || '')}`
)

const submitRewardClaimInfo = async (claimId, form = {}) => {
  const apiBase = getApiBase()
  const clientId = getClientId()
  if (!apiBase || !claimId) return {}

  const response = await request({
    url: `${apiBase}/reward-popup/${encodeURIComponent(claimId)}/claim`,
    method: 'POST',
    data: {
      clientId,
      ...form
    }
  })
  tt.setStorageSync(`${CLAIMED_KEY_PREFIX}${claimId}`, true)
  return getPayload(response)
}

const claimRewardPopup = claimId => submitRewardClaimInfo(claimId)

module.exports = {
  checkRewardPopup,
  claimRewardPopup,
  dismissRewardPopup,
  getRewardClaimPageUrl,
  submitRewardClaimInfo
}
