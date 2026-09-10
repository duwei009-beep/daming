const buildTabs = () => [
  {
    pagePath: '/pages/quiz/quiz',
    text: '测试',
    iconPath: '/custom-tab-bar/assets/tab-quiz.png',
    selectedIconPath: '/custom-tab-bar/assets/tab-quiz-selected.png'
  },
  {
    pagePath: '/pages/atlas/atlas',
    text: '图鉴',
    iconPath: '/custom-tab-bar/assets/tab-atlas.png',
    selectedIconPath: '/custom-tab-bar/assets/tab-atlas-selected.png'
  },
  {
    pagePath: '/pages/mine/mine',
    text: '我的',
    iconPath: '/custom-tab-bar/assets/tab-mine.png',
    selectedIconPath: '/custom-tab-bar/assets/tab-mine-selected.png'
  }
]

const tabs = buildTabs()

Component({
  data: {
    selected: 0,
    list: tabs,
    switching: false
  },

  lifetimes: {
    attached() {
      this.syncSelectedWithRoute()
    },

    ready() {
      this.syncSelectedWithRoute()
    }
  },

  pageLifetimes: {
    show() {
      this.syncSelectedWithRoute()
    }
  },

  methods: {
    getSelectedByCurrentRoute() {
      const pages = getCurrentPages()
      const current = pages[pages.length - 1]
      const route = current && current.route ? `/${current.route}` : ''
      return tabs.findIndex((item) => item.pagePath === route)
    },

    syncSelectedWithRoute() {
      const selected = this.getSelectedByCurrentRoute()
      if (selected < 0 || selected === this.data.selected) return
      this.setData({ selected })
    },

    switchTab(event) {
      const path = String(event.currentTarget.dataset.path || '').trim()
      const selected = Number(event.currentTarget.dataset.index)
      if (!path) return
      if (this.data.switching) return

      const pages = getCurrentPages()
      const current = pages[pages.length - 1]
      const currentPath = current && current.route ? `/${current.route}` : ''
      if (currentPath === path) {
        if (Number.isInteger(selected)) this.setData({ selected })
        return
      }

      if (Number.isInteger(selected)) {
        this.setData({ selected, switching: true })
      } else {
        this.setData({ switching: true })
      }

      tt.switchTab({
        url: path,
        complete: () => {
          this.setData({ switching: false })
        },
        fail: (error) => {
          this.syncSelectedWithRoute()
          console.error('切换底部导航失败', { path, error })
          tt.showModal({
            title: '页面切换失败',
            content: `暂时无法打开该页面，请重新编译小程序后再试。\n${error && error.errMsg ? error.errMsg : '未知错误'}`,
            showCancel: false
          })
        }
      })
    }
  }
})
