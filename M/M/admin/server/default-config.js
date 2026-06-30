const {
  landing: defaultQuizLanding,
  answerPage: defaultQuizAnswerPage,
  questions: defaultQuizQuestions,
  identityCards: defaultQuizIdentityCards
} = require('../../data/quiz')

const createDefaultConfig = publicBaseUrl => ({
  quiz: {
    landing: defaultQuizLanding,
    answerPage: defaultQuizAnswerPage,
    questions: defaultQuizQuestions,
    identityCards: defaultQuizIdentityCards
  },
  atlas: {
    modeFilters: [
      {
        key: 'gender',
        label: '按性别',
        range: '可查看女子服饰、男子服饰、通用服饰',
        image: '/assets/images/home/atlas-filters/filter-normal-bg.png',
        activeImage: '/assets/images/home/atlas-filters/filter-active-bg.png'
      },
      {
        key: 'identity',
        label: '按身份',
        range: '可查看日常常服、礼仪服饰、官服外搭',
        image: '/assets/images/home/atlas-filters/filter-normal-bg.png',
        activeImage: '/assets/images/home/atlas-filters/filter-active-bg.png'
      },
      {
        key: 'scene',
        label: '按场景',
        range: '可查看日常、礼仪、婚礼、祈福服饰',
        image: '/assets/images/home/atlas-filters/filter-normal-bg.png',
        activeImage: '/assets/images/home/atlas-filters/filter-active-bg.png'
      },
      {
        key: 'type',
        label: '按类型',
        range: '可查看裙装、袍服、外搭、配饰',
        image: '/assets/images/home/atlas-filters/filter-normal-bg.png',
        activeImage: '/assets/images/home/atlas-filters/filter-active-bg.png'
      },
      {
        key: 'detail',
        label: '按细节',
        range: '可查看裙门、领型、补子、纹样',
        image: '/assets/images/home/atlas-filters/filter-normal-bg.png',
        activeImage: '/assets/images/home/atlas-filters/filter-active-bg.png'
      }
    ],
    categoryFilters: [
      {
        key: 'all',
        label: '全部',
        image: '/assets/images/home/atlas-filters/category-normal-bg.png',
        activeImage: '/assets/images/home/atlas-filters/category-active-bg.png'
      },
      {
        key: 'female',
        label: '女子服饰',
        image: '/assets/images/home/atlas-filters/category-normal-bg.png',
        activeImage: '/assets/images/home/atlas-filters/category-active-bg.png'
      },
      {
        key: 'male',
        label: '男子服饰',
        image: '/assets/images/home/atlas-filters/category-normal-bg.png',
        activeImage: '/assets/images/home/atlas-filters/category-active-bg.png'
      },
      {
        key: 'universal',
        label: '通用服饰',
        image: '/assets/images/home/atlas-filters/category-normal-bg.png',
        activeImage: '/assets/images/home/atlas-filters/category-active-bg.png'
      }
    ],
    pageImages: {
      topBg: '/assets/images/home/top-bg.png',
      title: '/assets/images/home/atlas-title.png',
      searchBox: '/assets/images/home/atlas-search-box.png',
      searchButton: '/assets/images/home/atlas-search-button.png',
      infoBg: '/assets/images/home/atlas-info-bg.png',
      itemFrame: '/assets/images/home/atlas-card-frame.png'
    }
  },
  details: {
    mamian: {
      id: 'mamian',
      name: '马面裙',
      topSection: {
        brandImage: '/subpkg/assets/images/detail/detail-brand-title.png',
        title: '马面裙',
        subtitle: '明代女子常服',
        tags: ['女子裙装', '端庄大方', '前后有裙门'],
        description: '前后开门，步摇生韵，\n裙褶如画，尽显大明风华。',
        imageMode: 'aspectFill',
        images: [
          '/subpkg/assets/images/detail/detail-hero-mamian.png',
          '/assets/images/home/atlas-mamian-card.png',
          '/subpkg/assets/images/detail/detail-structure-mamian.png'
        ]
      },
      pageImages: {
        pageBg: '/subpkg/assets/images/detail/detail-page-bg.png',
        topPanelBg: '/subpkg/assets/images/detail/detail-top-panel-bg.png',
        panelNarrowBg: '/subpkg/assets/images/detail/detail-panel-narrow-bg.png',
        panelWideBg: '/subpkg/assets/images/detail/detail-panel-wide-bg.png',
        sectionIcon: '/subpkg/assets/images/detail/detail-section-icon.png',
        culturePanelBg: '/subpkg/assets/images/detail/detail-culture-panel-bg.png',
        outfitPanelBg: '/subpkg/assets/images/detail/detail-outfit-panel-bg.png',
        relatedPanelBg: '/subpkg/assets/images/detail/detail-related-panel-bg.png',
        actionWardrobe: '/subpkg/assets/images/detail/detail-action-wardrobe.png',
        actionFavorite: '/subpkg/assets/images/detail/detail-action-favorite.png',
        actionShare: '/subpkg/assets/images/detail/detail-action-share.png',
        actionRelated: '/subpkg/assets/images/detail/detail-action-related.png'
      }
    }
  },
  results: {
    resultPage: {
      backgroundImage: '/subpkg/assets/images/quiz/quiz-reveal-bg.jpg',
      identityBadgeImage: '/subpkg/assets/images/quiz/result-identity-badge.png',
      heroFrameImage: '/subpkg/assets/images/quiz/result-hero-frame.png',
      interpretationBackgroundImage: '/subpkg/assets/images/quiz/result-interpretation-bg.png',
      outfitTitleImage: '/subpkg/assets/images/quiz/result-outfit-title.png',
      outfitCardBackgroundImage: '/subpkg/assets/images/quiz/result-outfit-card-bg.png',
      shareHeadingImage: '/subpkg/assets/images/quiz/result-share-heading.png',
      retestButtonImage: '/subpkg/assets/images/quiz/result-retest-button.png',
      shareButtonImage: '/subpkg/assets/images/quiz/result-share-button.png',
      defaultTagImages: [
        '/subpkg/assets/images/quiz/result-tag-elegant.png',
        '/subpkg/assets/images/quiz/result-tag-scholarly.png',
        '/subpkg/assets/images/quiz/result-tag-dignified.png'
      ],
      defaultHeroImage: '/subpkg/assets/images/quiz/result-elegant-scene-clean.jpg',
      defaultCharacterImage: '/subpkg/assets/images/quiz/result-elegant-character.png',
      defaultOutfits: [
        { name: '竖领袄', image: '/assets/images/quiz/result-outfit-aoqun.png' },
        { name: '马面裙', image: '/assets/images/quiz/result-outfit-mamian.png' },
        { name: '比甲', image: '/assets/images/quiz/result-outfit-bijia.png' }
      ],
      poster: {
        identityImage: '/subpkg/assets/images/quiz/poster-identity-elegant.png',
        bottomImage: '/subpkg/assets/images/quiz/poster-qr-footer.png',
        brandImage: '/subpkg/assets/images/quiz/poster-brand-footer.png',
        qrcode: '/subpkg/assets/images/quiz/result-qr-placeholder.png',
        qrcodeApi: `${publicBaseUrl}/api/miniapp/poster-qrcode`,
        qrcodePage: 'pages/quiz/quiz'
      }
    },
    profiles: {
      elegant: {
        type: 'elegant',
        name: '江南士族小姐',
        result: {
          title: '江南士族小姐',
          subtitle: '春水初生，花影入帘。',
          sceneLabel: '江南园林景致',
          tagImages: [
            '/subpkg/assets/images/quiz/result-tag-elegant.png',
            '/subpkg/assets/images/quiz/result-tag-scholarly.png',
            '/subpkg/assets/images/quiz/result-tag-dignified.png'
          ],
          heroImage: '/subpkg/assets/images/quiz/result-elegant-scene-clean.jpg',
          characterImage: '/subpkg/assets/images/quiz/result-elegant-character.png',
          sharePortrait: '/subpkg/assets/images/quiz/result-elegant-share.jpg',
          outfits: [
            { name: '竖领袄', image: '/assets/images/quiz/result-outfit-aoqun.png' },
            { name: '马面裙', image: '/assets/images/quiz/result-outfit-mamian.png' },
            { name: '比甲', image: '/assets/images/quiz/result-outfit-bijia.png' }
          ],
          interpretation: [
            '你气质清雅，举止温婉，偏爱书香与江南意境。',
            '若生在大明，你大概会住在临水园林之中。',
            '晨起读书，午后赏花，衣袖之间自有温柔风华。'
          ],
          poster: {
            identityName: '江南士族小姐',
            identitySubtitle: '春水初生，花影入帘。',
            identityImage: '/subpkg/assets/images/quiz/poster-identity-elegant.png'
          }
        }
      }
    }
  },
  mine: {
    pageImages: {
      pageBg: '/assets/images/mine/mine-page-bg.png',
      avatarEdit: '/assets/images/mine/mine-avatar-edit-icon.png',
      identityPillIcon: '/assets/images/mine/mine-identity-pill-icon.png',
      sectionBg: '/assets/images/mine/mine-section-bg.png',
      sectionIcon: '/assets/images/mine/mine-section-icon.png',
      favoriteSummaryIcon: '/assets/images/mine/mine-favorite-summary-icon.png',
      bottomLotus: '/assets/images/mine/favorites-bottom-lotus.png',
      recordTestIcon: '/assets/images/mine/mine-record-test-icon.png',
      recordHistoryIcon: '/assets/images/mine/mine-record-history-icon.png'
    },
    user: {
      avatar: '/assets/images/mine/mine-avatar.png'
    },
    favorites: [
      { id: 'mamian', image: '/assets/images/quiz/result-outfit-mamian.png' },
      { id: 'bijia', image: '/assets/images/quiz/result-outfit-bijia.png' },
      { id: 'yuanling', image: '/assets/images/mine/mine-favorite-yuanling.png' }
    ],
    records: [
      {
        action: 'history',
        iconImage: '/assets/images/mine/mine-record-history-icon.png',
        background: '/assets/images/mine/mine-record-card-bg.png'
      },
      {
        action: 'quiz',
        iconImage: '/assets/images/mine/mine-record-test-icon.png',
        background: '/assets/images/mine/mine-test-record-card-bg.png'
      }
    ],
    features: [
      { action: 'invite', iconImage: '/assets/images/mine/mine-feature-invite.png' },
      { action: 'feedback', iconImage: '/assets/images/mine/mine-feature-feedback.png' },
      { action: 'settings', iconImage: '/assets/images/mine/mine-feature-settings.png' },
      { action: 'about', iconImage: '/assets/images/mine/mine-feature-about.png' },
      { action: 'service', iconImage: '/assets/images/mine/mine-feature-service.png' },
      { action: 'privacy', iconImage: '/assets/images/mine/mine-feature-privacy.png' },
      { action: 'agreement', iconImage: '/assets/images/mine/mine-feature-agreement.png' }
    ]
  },
  adminManagement: {
    dashboard: {
      title: '大明衣冠局后台',
      subtitle: '小程序内容、用户、配置与运营数据管理',
      notices: [
        { id: 'n001', title: '图鉴图片配置已接入后台', status: '已完成', owner: '内容运营' },
        { id: 'n002', title: '结果页和海报大图建议走 CDN URL', status: '进行中', owner: '技术' },
        { id: 'n003', title: '权限账号分配模块已创建', status: '已完成', owner: '管理员' }
      ]
    },
    analytics: {
      todayUsers: 8,
      quizCompletions: 2,
      favoriteCount: 7,
      posterSaves: 8,
      qrcodeScans: 1,
      shares: 1,
      sevenDayTrend: [12, 18, 16, 25, 22, 31, 28]
    },
    users: [
      {
        id: 'u001',
        nickname: '江南小荷',
        phone: '138****0001',
        boundPhone: '138****0001',
        registeredAt: '2026-06-12',
        identity: '江南士族小姐',
        role: '普通用户',
        favoriteCount: 3,
        quizCount: 6,
        status: '正常',
        lastActive: '2026-06-24 08:03',
        openid: 'demo-openid-001',
        source: 'miniapp'
      },
      {
        id: 'u002',
        nickname: '清风入袖',
        phone: '139****0002',
        boundPhone: '139****0002',
        registeredAt: '2026-06-13',
        identity: '书香世家',
        role: '普通用户',
        favoriteCount: 2,
        quizCount: 4,
        status: '正常',
        lastActive: '2026-06-23 19:20',
        openid: 'demo-openid-002',
        source: 'miniapp'
      }
    ],
    testRecords: [],
    roles: [
      {
        id: 'super-admin',
        name: '超级管理员',
        permissions: ['首页', '用户管理', '图鉴管理', '系统配置', '统计分析', '权限和账号分配', '操作日志'],
        accountCount: 1,
        status: '启用'
      },
      {
        id: 'content-editor',
        name: '内容运营',
        permissions: ['图鉴管理', '系统配置', '统计分析'],
        accountCount: 2,
        status: '启用'
      }
    ],
    accounts: [
      {
        id: 'a001',
        username: 'admin',
        displayName: '系统管理员',
        role: '超级管理员',
        status: '启用',
        lastLogin: '2026-06-24 08:03'
      },
      {
        id: 'a002',
        username: 'content',
        displayName: '内容运营',
        role: '内容运营',
        status: '启用',
        lastLogin: '2026-06-23 19:20'
      }
    ],
    logs: [
      {
        id: 'log001',
        time: '2026-06-24 08:03',
        operator: 'admin',
        module: '系统配置',
        action: '更新后台图片配置',
        ip: '127.0.0.1',
        result: '成功'
      },
      {
        id: 'log002',
        time: '2026-06-23 21:05',
        operator: 'content',
        module: '图鉴管理',
        action: '调整图鉴卡片样式',
        ip: '127.0.0.1',
        result: '成功'
      }
    ]
  },
  qrcode: {
    appId: '',
    appSecret: '',
    fallbackUrl: ''
  }
})

module.exports = {
  createDefaultConfig
}
