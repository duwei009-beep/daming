const LOCAL_SERVER_BASE = 'https://dm.hanguanrj.cn'
const ONLINE_SERVER_BASE = 'https://dm.hanguanrj.cn'
const ONLINE_STATIC_ASSET_BASE = 'https://cdn.hanguanrj.cn/uploads/static'

const readEnvironmentVersion = () => {
  try {
    const accountInfo = tt.getAccountInfoSync()
    return (((accountInfo || {}).miniProgram || {}).envVersion) || 'develop'
  } catch (error) {
    return 'develop'
  }
}

const readRuntimePlatform = () => {
  try {
    if (typeof tt.getDeviceInfo === 'function') {
      return String((tt.getDeviceInfo() || {}).platform || '').toLowerCase()
    }
    if (typeof tt.getSystemInfoSync === 'function') {
      return String((tt.getSystemInfoSync() || {}).platform || '').toLowerCase()
    }
  } catch (error) {
    return ''
  }
  return ''
}

const getServerBase = () => {
  const envVersion = readEnvironmentVersion()
  if (envVersion !== 'develop') return ONLINE_SERVER_BASE

  // On a phone, 127.0.0.1 points to the phone itself. Only DevTools should
  // use the local backend; preview and real-device debugging must use HTTPS.
  return readRuntimePlatform() === 'devtools'
    ? LOCAL_SERVER_BASE
    : ONLINE_SERVER_BASE
}

const getStaticAssetBase = () => {
  const envVersion = readEnvironmentVersion()
  if (envVersion !== 'develop' && ONLINE_STATIC_ASSET_BASE) return ONLINE_STATIC_ASSET_BASE

  const serverBase = getServerBase()
  if (serverBase === ONLINE_SERVER_BASE && ONLINE_STATIC_ASSET_BASE) {
    return ONLINE_STATIC_ASSET_BASE
  }
  return `${serverBase}/uploads/static`
}

module.exports = {
  LOCAL_SERVER_BASE,
  ONLINE_SERVER_BASE,
  ONLINE_STATIC_ASSET_BASE,
  getServerBase,
  getStaticAssetBase,
  readEnvironmentVersion,
  readRuntimePlatform
}
