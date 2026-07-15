Component({
  data: {
    selected: 0,
    list: [
      {
        pagePath: '/pages/quiz/quiz',
        text: '测试',
        iconPath: '/assets/images/tab-quiz.png',
        selectedIconPath: '/assets/images/tab-quiz-selected.png'
      },
      {
        pagePath: '/pages/atlas/atlas',
        text: '图鉴',
        iconPath: '/assets/images/tab-atlas.png',
        selectedIconPath: '/assets/images/tab-atlas-selected.png'
      },
      {
        pagePath: '/pages/mine/mine',
        text: '我的',
        iconPath: '/assets/images/tab-mine.png',
        selectedIconPath: '/assets/images/tab-mine-selected.png'
      }
    ]
  },

  pageLifetimes: {
    show() {
      const pages = getCurrentPages()
      const current = pages[pages.length - 1]
      const route = `/${current.route}`
      const selected = this.data.list.findIndex((item) => item.pagePath === route)
      if (selected >= 0) {
        this.setData({ selected })
      }
    }
  },

  methods: {
    switchTab(event) {
      const path = String(event.currentTarget.dataset.path || '').trim()
      const selected = Number(event.currentTarget.dataset.index)
      if (!path) return

      const pages = getCurrentPages()
      const current = pages[pages.length - 1]
      const currentPath = current && current.route ? `/${current.route}` : ''
      if (currentPath === path) {
        if (Number.isInteger(selected)) this.setData({ selected })
        return
      }

      wx.switchTab({
        url: path,
        success: () => {
          if (Number.isInteger(selected)) this.setData({ selected })
        },
        fail: (error) => {
          console.error('切换底部导航失败', { path, error })
          wx.showModal({
            title: '页面切换失败',
            content: `暂时无法打开该页面，请重新编译小程序后再试。\n${error && error.errMsg ? error.errMsg : '未知错误'}`,
            showCancel: false
          })
        }
      })
    }
  }
})
