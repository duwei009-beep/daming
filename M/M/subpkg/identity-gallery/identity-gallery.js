const { assetUrl } = require('../../utils/assets')
const { getDeviceLayout } = require('../../utils/layout')
const { readTestRecords, mergeTestRecords } = require('../../utils/test-records')
const { fetchTestRecords } = require('../../services/test-record-sync')
const { loadQuizConfig } = require('../../services/quiz-config')
const { getLocalQuizData } = require('../../utils/local-data')
const { getStoredProfile } = require('../../services/auth')

const { identityCards: defaultIdentityCards } = getLocalQuizData()
const REWARD_STORAGE_KEY = 'daming_identity_collection_reward_claimed'
const DEFAULT_PORTRAIT = assetUrl('/assets/images/reveal/reveal-complete-portrait.png')
const LEGACY_IDENTITY_TYPE_ALIASES = {
  elegant: 'jiangnan_shizu_xiaojie',
  formal: 'zhonggong_huanghou',
  scholar: 'shuyuan_shizi',
  heroic: 'bianzhen_junshi',
  bright: 'shijing_shanghu',
  artisan: 'jianghu_zidi',
  official: 'difang_zhixian',
  merchant: 'shijing_shanghu'
}
const RARITY_META = {
  legendary: { label: '传奇', rank: 0 },
  rare: { label: '稀有', rank: 1 },
  common: { label: '常规', rank: 2 }
}

const cleanText = value => String(value || '').trim()

const normalizeIdentityType = value => {
  const type = cleanText(value)
  return LEGACY_IDENTITY_TYPE_ALIASES[type] || type
}

const identityTypeFromRecord = record => cleanText(
  record && (record.identityType || record.type || record.resultType || ((record.result || {}).type))
)

const getUserRecordQuery = () => {
  const user = getStoredProfile()
  if (user.id) return { userId: user.id }
  if (user.openid) return { openid: user.openid }
  if (user.phone) return { phone: user.phone }
  return {}
}

const validRecord = record => (
  record
  && !['无效', '已删除', '取消'].includes(cleanText(record.status))
)

const normalizeIdentity = (identity, index, unlockedTypes) => {
  const type = cleanText(identity && identity.type)
  const rarityKey = RARITY_META[identity && identity.collectionRarity]
    ? identity.collectionRarity
    : 'common'
  const rarity = RARITY_META[rarityKey]
  const unlocked = unlockedTypes.has(type)
  return {
    ...(identity || {}),
    type,
    number: index + 1,
    title: cleanText(identity && (identity.title || identity.name)) || `身份 ${index + 1}`,
    collectionGroup: cleanText(identity && identity.collectionGroup) || '其他身份',
    rarityKey,
    rarityLabel: rarity.label,
    rarityRank: rarity.rank,
    image: assetUrl(cleanText(identity && (identity.revealImage || identity.image)) || DEFAULT_PORTRAIT),
    unlocked,
    displayTitle: unlocked
      ? (cleanText(identity && (identity.title || identity.name)) || `身份 ${index + 1}`)
      : '???'
  }
}

Page({
  data: {
    assets: {
      pageBg: assetUrl('/subpkg/identity-gallery/assets/identity-gallery-bg.jpg'),
      progressBg: assetUrl('/subpkg/identity-gallery/assets/collection-progress-bg.png'),
      identityIcon: assetUrl('/assets/images/mine/mine-identity-pill-icon.png')
    },
    statusBarHeight: 44,
    navHeight: 132,
    viewportHeight: 667,
    safeBottom: 0,
    loading: true,
    identities: [],
    visibleIdentities: [],
    filters: [{ key: 'all', label: '全部' }],
    activeFilter: 'all',
    totalCount: 0,
    unlockedCount: 0,
    progressPercent: 0,
    rewardThreshold: 1,
    rewardProgressPercent: 0,
    rewardClaimed: false
  },

  onLoad() {
    this.applyLayout()
    this.loadCollection()
  },

  onShow() {
    if (!this.data.loading) this.loadCollection()
  },

  onResize() {
    this.applyLayout()
  },

  applyLayout() {
    const layout = getDeviceLayout()
    this.setData({
      statusBarHeight: layout.statusBarHeight,
      navHeight: layout.navHeight,
      viewportHeight: layout.viewportHeight,
      safeBottom: layout.safeBottom
    })
  },

  async loadCollection() {
    this.setData({ loading: true })
    const [quizConfig, remoteRecords] = await Promise.all([
      loadQuizConfig().catch((error) => {
        console.warn('读取身份配置失败，使用本地配置', error)
        return {
          identityCards: defaultIdentityCards.map(item => ({
            ...item,
            image: '',
            revealImage: ''
          }))
        }
      }),
      (() => {
        const query = getUserRecordQuery()
        return Object.keys(query).length ? fetchTestRecords(query) : Promise.resolve([])
      })().catch((error) => {
        console.warn('读取后台测试记录失败，使用本地记录', error)
        return []
      })
    ])

    const records = remoteRecords.length
      ? mergeTestRecords(remoteRecords)
      : readTestRecords()
    const unlockedTypes = new Set(
      records.filter(validRecord).map(identityTypeFromRecord).map(normalizeIdentityType).filter(Boolean)
    )
    const currentType = normalizeIdentityType(wx.getStorageSync('ming_profile_type'))
    if (currentType) unlockedTypes.add(currentType)

    const identities = (quizConfig.identityCards || [])
      .map((identity, index) => normalizeIdentity(identity, index, unlockedTypes))
      .sort((a, b) => a.rarityRank - b.rarityRank || a.number - b.number)
    const groups = identities.reduce((result, identity) => {
      if (!result.includes(identity.collectionGroup)) result.push(identity.collectionGroup)
      return result
    }, [])
    const totalCount = identities.length
    const unlockedCount = identities.filter(item => item.unlocked).length
    const rewardThreshold = Math.max(1, Math.min(totalCount || 1, Math.ceil((totalCount || 1) / 2)))

    this.setData({
      identities,
      filters: [
        { key: 'all', label: '全部' },
        ...groups.map(group => ({ key: group, label: group }))
      ],
      totalCount,
      unlockedCount,
      progressPercent: totalCount ? Math.round(unlockedCount / totalCount * 100) : 0,
      rewardThreshold,
      rewardProgressPercent: Math.min(100, Math.round(unlockedCount / rewardThreshold * 100)),
      rewardClaimed: Boolean(wx.getStorageSync(REWARD_STORAGE_KEY)),
      loading: false
    })
    this.applyFilter()
  },

  applyFilter() {
    const activeFilter = this.data.activeFilter
    const visibleIdentities = activeFilter === 'all'
      ? this.data.identities
      : this.data.identities.filter(item => item.collectionGroup === activeFilter)
    this.setData({ visibleIdentities })
  },

  switchFilter(event) {
    const key = cleanText(event.currentTarget.dataset.key) || 'all'
    this.setData({ activeFilter: key })
    this.applyFilter()
  },

  openIdentity(event) {
    const type = cleanText(event.currentTarget.dataset.type)
    const identity = this.data.identities.find(item => item.type === type)
    if (!identity) return
    if (!identity.unlocked) {
      wx.showModal({
        title: '身份尚未解锁',
        content: '完成身份测试并获得该结果后，即可点亮这张身份卡。',
        confirmText: '去测试',
        confirmColor: '#a32b1c',
        success: result => {
          if (result.confirm) wx.switchTab({ url: '/pages/quiz/quiz' })
        }
      })
      return
    }
    wx.navigateTo({ url: `/subpkg/result/result?type=${encodeURIComponent(type)}` })
  },

  claimReward() {
    if (this.data.rewardClaimed) {
      wx.showToast({ title: '收集奖励已领取', icon: 'none' })
      return
    }
    if (this.data.unlockedCount < this.data.rewardThreshold) {
      wx.showModal({
        title: '还差一点',
        content: `再解锁 ${this.data.rewardThreshold - this.data.unlockedCount} 个身份即可领取收集奖励。`,
        showCancel: false,
        confirmColor: '#a32b1c'
      })
      return
    }
    wx.setStorageSync(REWARD_STORAGE_KEY, true)
    this.setData({ rewardClaimed: true })
    wx.showModal({
      title: '收集奖励已领取',
      content: '恭喜获得“大明身份收藏家”纪念勋章！',
      showCancel: false,
      confirmColor: '#a32b1c'
    })
  },

  goBack() {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
    if (pages.length > 1) {
      wx.navigateBack()
      return
    }
    wx.switchTab({ url: '/pages/mine/mine' })
  }
})
