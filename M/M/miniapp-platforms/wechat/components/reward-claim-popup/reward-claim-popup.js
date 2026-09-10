const {
  checkRewardPopup,
  dismissRewardPopup,
  getRewardClaimPageUrl
} = require('../../services/reward-popup')
const { assetUrl } = require('../../utils/assets')

Component({
  data: {
    visible: false,
    loading: false,
    assets: {
      popupBg: assetUrl('/assets/images/reward/reward-popup-bg.png'),
      closeButton: assetUrl('/assets/images/reward/reward-popup-close.png')
    },
    claim: {}
  },

  lifetimes: {
    attached() {
      this.checkPopup()
    }
  },

  pageLifetimes: {
    show() {
      this.checkPopup()
    }
  },

  methods: {
    async checkPopup() {
      if (this.checking || this.data.visible) return
      this.checking = true
      try {
        const result = await checkRewardPopup()
        if (result.visible) {
          this.setData({
            visible: true,
            claim: this.normalizeClaim(result.claim || {})
          })
        }
      } catch (error) {
        console.warn('领取周边弹窗检查失败', error)
      } finally {
        this.checking = false
      }
    },

    normalizeClaim(claim = {}) {
      const title = String(claim.title || '恭喜你！')
      const titleMatch = title.match(/^(.*?)([!！])$/)
      return {
        ...claim,
        title,
        titleText: titleMatch ? titleMatch[1] : title,
        titlePunctuation: titleMatch ? titleMatch[2] : ''
      }
    },

    closePopup() {
      const claimId = this.data.claim && this.data.claim.id
      dismissRewardPopup(claimId)
      this.setData({ visible: false })
    },

    claimReward() {
      const claimId = this.data.claim && this.data.claim.id
      if (!claimId || this.data.loading) return

      this.setData({ loading: true })
      const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
      const currentPage = pages[pages.length - 1] || {}
      if (currentPage.route === 'subpkg/reward-claim/reward-claim') {
        this.setData({ visible: false, loading: false })
        return
      }

      wx.navigateTo({
        url: getRewardClaimPageUrl(claimId),
        success: () => {
          this.setData({
            visible: false,
            loading: false
          })
        },
        fail: (error) => {
          console.warn('打开周边领取信息页失败', error)
          this.setData({ loading: false })
          wx.showToast({ title: '暂时无法打开领取页，请稍后再试', icon: 'none' })
        }
      })
    },

    noop() {}
  }
})
