const {
  getStoredProfile,
  hasWechatPhoneLogin,
  normalizeProfile
} = require('./auth')
const { syncTestRecord } = require('./test-record-sync')

const PENDING_QUIZ_RESULT_KEY = 'ming_pending_quiz_result'

const readStorage = key => {
  try {
    return wx.getStorageSync(key)
  } catch (error) {
    return null
  }
}

const writeStorage = (key, value) => {
  try {
    wx.setStorageSync(key, value)
  } catch (error) {
    console.warn('保存待揭晓身份失败', error)
  }
}

const removeStorage = key => {
  try {
    wx.removeStorageSync(key)
  } catch (error) {
    console.warn('清除待揭晓身份失败', error)
  }
}

const getRecordType = record => String(
  (record && (record.identityType || record.type || record.resultType))
  || ((record && record.result) || {}).type
  || ''
).trim()

const savePendingQuizResult = record => {
  if (!record || typeof record !== 'object') return null
  const pending = {
    ...record,
    identityType: getRecordType(record),
    pendingAt: Date.now()
  }
  writeStorage(PENDING_QUIZ_RESULT_KEY, pending)
  return pending
}

const getPendingQuizResult = () => {
  const pending = readStorage(PENDING_QUIZ_RESULT_KEY)
  return pending && typeof pending === 'object' ? pending : null
}

const clearPendingQuizResult = () => removeStorage(PENDING_QUIZ_RESULT_KEY)

const buildAuthorizedRecord = (record, profile) => {
  const user = normalizeProfile(profile || getStoredProfile())
  return {
    ...(record || {}),
    userId: user.id || '',
    openid: user.openid || '',
    unionid: user.unionid || '',
    clientId: user.clientId || (record || {}).clientId || '',
    nickname: user.name || user.nickname || (record || {}).nickname || '微信用户',
    name: user.name || user.nickname || (record || {}).name || '微信用户',
    phone: user.boundPhone || user.phone || '',
    boundPhone: user.boundPhone || user.phone || '',
    avatar: user.avatar || user.avatarUrl || (record || {}).avatar || '',
    avatarUrl: user.avatar || user.avatarUrl || (record || {}).avatarUrl || '',
    source: 'quiz-reveal-auth'
  }
}

const commitPendingQuizResult = async (profile, options = {}) => {
  const user = normalizeProfile(profile || getStoredProfile())
  if (!hasWechatPhoneLogin(user)) {
    throw new Error('请先授权手机号后再揭晓身份')
  }

  const pending = getPendingQuizResult()
  if (!pending) return null

  const expectedType = String(options.type || '').trim()
  const pendingType = getRecordType(pending)
  if (expectedType && pendingType && expectedType !== pendingType) return null

  const record = buildAuthorizedRecord(pending, user)
  const synced = await syncTestRecord(record)
  clearPendingQuizResult()
  return synced || record
}

module.exports = {
  PENDING_QUIZ_RESULT_KEY,
  buildAuthorizedRecord,
  clearPendingQuizResult,
  commitPendingQuizResult,
  getPendingQuizResult,
  savePendingQuizResult
}
