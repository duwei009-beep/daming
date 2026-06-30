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
      const path = event.currentTarget.dataset.path
      const selected = Number(event.currentTarget.dataset.index)
      if (Number.isInteger(selected)) {
        this.setData({ selected })
      }
      wx.switchTab({ url: path })
    }
  }
})
