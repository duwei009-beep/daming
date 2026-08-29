const {
  landing: defaultQuizLanding,
  answerPage: defaultQuizAnswerPage,
  questions: defaultQuizQuestions,
  identityCards: defaultQuizIdentityCards
} = require('../../data/quiz')
const { atlasConfig: defaultAtlasConfig } = require('../../data/atlas-config')

const defaultAgreementContentHtml = `
<p>欢迎您使用本小程序服务！</p>
<p>为保障您的合法权益，请您在使用我们的服务前，仔细阅读并充分理解本《用户协议》。您开始使用本小程序，即表示您已阅读、理解并同意接受本协议的全部条款。</p>
<h3>1. 协议的确认与接受</h3>
<p>1.1 本协议是您与本小程序运营者之间关于您使用本小程序及相关服务所订立的协议。您使用本小程序的行为，即表示您同意并接受本协议的全部条款。</p>
<p>1.2 若您不同意本协议的任何内容，您应立即停止使用本小程序。</p>
<hr>
<h3>2. 服务内容</h3>
<p>2.1 我们为您提供身份测试、结果记录、历史查看、个人信息管理等功能服务。具体功能以小程序实际提供为准。</p>
<p>2.2 我们有权根据业务需要对本服务内容进行变更、升级或终止，相关变更将以公告或通知方式在小程序内公布。</p>
<hr>
<h3>3. 用户账号</h3>
<p>3.1 您在使用本服务时，无需注册账号，仅需授权使用微信账号登录。</p>
<p>3.2 您应对使用微信账号下的行为负责，并妥善保管您的授权信息。</p>
<hr>
<h3>4. 用户信息与隐私保护</h3>
<p>4.1 我们将严格遵守相关法律法规，保护您的个人信息安全。</p>
<p>4.2 我们仅在实现本服务功能所必需的范围内收集、使用您的信息，未经您同意，不会向第三方披露或提供。</p>
<p>4.3 请您查看《隐私政策》了解我们如何收集、使用、存储和保护您的个人信息。</p>
<hr>
<h3>5. 用户行为规范</h3>
<p>5.1 您在使用本服务过程中，不得从事违反法律法规、上传虚假信息、干扰本服务正常运行或其他可能损害我们及他人利益的行为。</p>
`.trim()

const defaultPrivacyContentHtml = `
<p>欢迎您使用本小程序服务！</p>
<p>我们非常重视您的个人信息与隐私保护。为了帮助您了解我们如何收集、使用、存储、共享和保护您的个人信息，请您在使用本小程序前仔细阅读本《隐私协议》。</p>
<h3>1. 信息收集范围</h3>
<p>1.1 为实现身份测试、结果记录、收藏、浏览历史和个人中心等功能，我们可能会收集您的微信授权信息、使用记录、测试结果、收藏记录及必要的设备和日志信息。</p>
<p>1.2 如涉及手机号绑定、客服沟通等功能，我们仅会在您主动授权或填写后收集相关信息。</p>
<hr>
<h3>2. 信息使用目的</h3>
<p>2.1 我们会将收集的信息用于提供、维护和优化小程序服务，包括生成身份测试结果、保存历史记录、同步收藏内容和改善用户体验。</p>
<p>2.2 未经您的同意，我们不会将您的个人信息用于本协议未载明的其他用途。</p>
<hr>
<h3>3. 信息存储与保护</h3>
<p>3.1 我们会在实现服务目的所必需的期限内保存您的信息，并采取合理的安全措施保护数据安全。</p>
<p>3.2 如您清除记录、取消授权或依法要求删除相关信息，我们将根据法律法规和产品能力进行处理。</p>
<hr>
<h3>4. 信息共享</h3>
<p>4.1 除法律法规要求、获得您的明确同意或为实现必要服务功能外，我们不会向第三方共享、转让或公开披露您的个人信息。</p>
<p>4.2 如使用云存储、统计分析等基础服务，我们会要求相关服务提供方遵守数据安全与隐私保护要求。</p>
<hr>
<h3>5. 您的权利</h3>
<p>5.1 您可以在小程序内查看、管理、清除部分使用记录，也可以通过客服渠道联系我们处理个人信息相关请求。</p>
`.trim()

const defaultAboutContentHtml = `
<p>大明衣冠局是一款以明代服饰文化为主题的小程序，致力于用轻松、直观的方式帮助用户认识传统服饰之美。</p>
<h3>我们的内容</h3>
<p>我们提供身份测试、服饰图鉴、服饰详情、收藏与浏览记录等功能，让传统服饰知识更容易被了解和使用。</p>
<hr>
<h3>我们的理念</h3>
<p>尊重历史资料，关注服饰形制与文化语境，在兼顾趣味体验的同时，持续完善内容的准确性与可读性。</p>
<hr>
<h3>联系我们</h3>
<p>如果您对内容有建议、发现资料需要修正，或希望开展合作，欢迎通过小程序中的“意见反馈”或“联系客服”与我们联系。</p>
`.trim()

const createDefaultConfig = publicBaseUrl => ({
  quiz: {
    landing: defaultQuizLanding,
    answerPage: defaultQuizAnswerPage,
    limitedReward: {
      enabled: true,
      totalQuota: 200,
      title: '限量周边 · 前200名专享',
      heading: '邀请好友一起测试大明身份',
      highlight: '前200名即可获得精美周边！',
      footer: '传承明风文化 · 共探大明风华',
      remainingLabel: '剩余数量',
      unit: '份',
      soldOutText: '送完即止',
      sideText: '数量有限 先到先得',
      backgroundImage: '/uploads/static/quiz/limited-reward-background.png',
      rewardImage: ''
    },
    questions: defaultQuizQuestions,
    identityCards: defaultQuizIdentityCards
  },
  atlas: {
    modeFilters: defaultAtlasConfig.modeFilters.map(item => ({ ...item })),
    categoryFilters: defaultAtlasConfig.categoryFilters.map(item => ({ ...item })),
    pageImages: {
      topBg: '/assets/images/home/top-bg.png',
      title: '/assets/images/home/atlas-title.png',
      searchBox: '/assets/images/home/atlas-search-box.png',
      searchButton: '/assets/images/home/atlas-search-button.png',
      infoBg: '/assets/images/home/atlas-info-bg.png',
      itemFrame: '/assets/images/home/atlas-card-frame.png'
    },
    detailPageImages: {
      pageBg: '/subpkg/assets/images/detail/detail-page-bg-v2.jpg',
      topFrameBg: '/subpkg/assets/images/detail/detail-top-frame-bg.jpg',
      periodIcon: '/subpkg/assets/images/detail/icons/detail-icon-period.png',
      identityIcon: '/subpkg/assets/images/detail/icons/detail-icon-identity.png',
      sceneIcon: '/subpkg/assets/images/detail/icons/detail-icon-scene.png',
      wearerIcon: '/subpkg/assets/images/detail/icons/detail-icon-wearer.png',
      whenWearIcon: '/subpkg/assets/images/detail/icons/detail-icon-when-wear.png',
      wearerCardBg: '/subpkg/assets/images/detail/detail-usage-wearer-bg.png',
      whenWearCardBg: '/subpkg/assets/images/detail/detail-usage-when-wear-bg.png'
    }
  },
  details: {
    mamian: {
      id: 'mamian',
      name: '马面裙',
      modeKey: 'volume_10',
      categoryKey: 'noble_female',
      group: 'noble_female',
      heroImage: '/assets/images/home/atlas-mamian-card.png',
      portraitCaption: '服饰复原正面图',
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
        pageBg: '/subpkg/assets/images/detail/detail-page-bg-v2.jpg',
        panelFrameBg: '/subpkg/assets/images/detail/detail-panel-frame.png',
        wearerTitle: '/subpkg/assets/images/detail/detail-title-wearer.png',
        sceneTitle: '/subpkg/assets/images/detail/detail-title-scene.png',
        structureTitle: '/subpkg/assets/images/detail/detail-title-structure.png',
        favoriteButton: '/subpkg/assets/images/detail/detail-action-favorite-red.png',
        shareButton: '/subpkg/assets/images/detail/detail-action-share-v2.png',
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
      retestButtonImage: '/assets/images/quiz/result-retest-button.png',
      shareButtonImage: '/assets/images/quiz/result-share-button.png',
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
      revealComplete: {
        statusImage: '/uploads/static/quiz/reveal-complete-status.png',
        portraitImage: '/assets/images/reveal/reveal-complete-portrait.png',
        tipImage: '/uploads/static/quiz/reveal-complete-tip.png',
        viewButtonImage: '/uploads/static/quiz/reveal-complete-view-button.png',
        portraitMode: 'aspectFill',
        cardVariant: 'is-portrait-card',
        poemText: '八道心迹已入卷\n你的气质与风华\n已在大明簿册中留下印记',
        leftVerseText: '人生如梦\n风华自现',
        rightVerseText: '命由己书\n心向明朝',
        leftSeal: '明',
        rightSeal: '印',
        headingTitle: '你的大明身份已揭晓',
        headingSubtitle: '风的独具 · 气韵天成 · 命格非凡'
      },
      poster: {
        identityImage: '/subpkg/assets/images/quiz/poster-identity-elegant.png',
        rewardImage: '',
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
      recordHistoryIcon: '/assets/images/mine/mine-record-history-icon.png',
      historyPageIcon: '/assets/images/mine/mine-history-page-icon.png',
      historyClearIcon: '/assets/images/mine/mine-history-clear-icon.png',
      testRecordClearIcon: '/assets/images/mine/mine-history-clear-icon.png',
      settingsAvatarIcon: `${publicBaseUrl}/uploads/static/mine/settings/settings-avatar-icon.png`,
      settingsNicknameIcon: `${publicBaseUrl}/uploads/static/mine/settings/settings-nickname-icon.png`,
      settingsSignatureIcon: `${publicBaseUrl}/uploads/static/mine/settings/settings-signature-icon.png`,
      settingsPhoneIcon: `${publicBaseUrl}/uploads/static/mine/settings/settings-phone-icon.png`
    },
    user: {
      avatar: '/assets/images/mine/mine-avatar.png'
    },
    invite: {
      heroPosterImage: `${publicBaseUrl}/uploads/static/mine/invite/invite-hero.png`,
      shareButtonImage: `${publicBaseUrl}/uploads/static/mine/invite/invite-button-share.png`,
      saveButtonImage: `${publicBaseUrl}/uploads/static/mine/invite/invite-button-save.png`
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
  legal: {
    agreement: {
      title: '用户协议',
      updatedAt: '2025年06月28日',
      effectiveAt: '2025年06月28日',
      cardBgImage: '/assets/images/legal/agreement-card-bg.png',
      contentHtml: defaultAgreementContentHtml
    },
    privacy: {
      title: '隐私协议',
      updatedAt: '2025年06月28日',
      effectiveAt: '2025年06月28日',
      cardBgImage: '/assets/images/legal/agreement-card-bg.png',
      contentHtml: defaultPrivacyContentHtml
    },
    about: {
      title: '关于我们',
      updatedAt: '',
      effectiveAt: '',
      cardBgImage: '/assets/images/legal/agreement-card-bg.png',
      contentHtml: defaultAboutContentHtml
    }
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
    feedbacks: [],
    roles: [
      {
        id: 'super-admin',
        name: '超级管理员',
        permissions: ['首页', '用户管理', '意见反馈', '图鉴管理', '系统配置', '统计分析', '权限和账号分配', '操作日志'],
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
