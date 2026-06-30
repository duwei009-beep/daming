const landing = {
  backgroundImage: '/assets/images/quiz/quiz-landing-bg.png',
  paperBackgroundImage: '/assets/images/quiz/quiz-paper-layer-bg.png',
  buttonImage: '/assets/images/quiz/quiz-cta-button.png',
  hotBadgeImage: '/assets/images/quiz/quiz-hot-badge.png',
  audienceIconImage: '/assets/images/quiz/quiz-audience-icon.png',
  dividerImage: '/assets/images/quiz/quiz-title-divider.png',
  ctaDividerImage: '/assets/images/quiz/quiz-cta-divider.png',
  portraitImage: '/assets/images/quiz/quiz-v2-identity-card.png',
  titleLines: ['测一测，', '你在大明会活成谁？'],
  hotLabel: '最受欢迎',
  audienceText: '12.3w人已参与',
  descLines: ['从气质、喜好到生活场景，', '8道趣味题带你穿越大明，', '解锁专属身份与穿搭灵感。'],
  buttonText: '立即测身份',
  buttonSubText: '1分钟快速解锁你的大明人生',
  stats: [
    { icon: '题', iconImage: '/assets/images/quiz/quiz-stat-question-icon.png', title: '共 8 题', desc: '轻松有趣' },
    { icon: '时', iconImage: '/assets/images/quiz/quiz-stat-time-icon.png', title: '预计1分钟完成', desc: '快速了解自己' },
    { icon: '享', iconImage: '/assets/images/quiz/quiz-stat-share-icon.png', title: '生成身份海报分享', desc: '一键保存分享好友' }
  ]
}

const answerPage = {
  backgroundImage: '/assets/images/quiz/quiz-answer-bg.png',
  backgroundSize: { width: 883, height: 1782 },
  introFrameImage: '/assets/images/quiz/quiz-answer-intro-frame.png',
  introFrameSize: { width: 2124, height: 590 },
  introFrameStyle: {
    top: 285,
    left: 86,
    width: 578,
    height: 161
  },
  tipImage: '/assets/images/quiz/quiz-tip-frame-reference.png',
  tipTitle: '小贴士',
  tipText: '第一眼心动的地方，往往最接近你在大明的真实身份哦～',
  tipStyle: {
    top: 1206,
    left: 100,
    width: 560,
    height: 138
  },
  progressStyle: {
    top: 204,
    left: 145,
    width: 460,
    height: 44,
    nodeTrackLeft: 54,
    inactiveLineColor: '#C99B57',
    activeLineColor: '#8F2B1D',
    completedColor: '#8F2B1D',
    currentColor: '#B23A22',
    upcomingColor: '#F2D7A4',
    borderColor: '#C28A3D'
  },
  prologueText: '你的大明人生，将从这一刻缓缓展开……',
  prologueStyle: {
    top: 251,
    left: 40,
    width: 670,
    height: 40,
    fontSize: 26,
    lineHeight: 40,
    letterSpacing: 2,
    color: '#6E4B31',
    ornamentColor: '#C69A59'
  },
  questionTitleStyle: {
    top: 472,
    left: 44,
    width: 662,
    fontSize: 38,
    lineHeight: 62,
    letterSpacing: 1,
    color: '#28170F'
  },
  optionGridStyle: {
    top: 610,
    left: 24,
    width: 702,
    columnGap: 14,
    rowGap: 14,
    cardHeight: 282,
    imageHeight: 191,
    textHeight: 46,
    fontSize: 20,
    lineHeight: 30,
    textColor: '#342014',
    frameImage: '/assets/images/quiz/quiz-option-frame-extracted.png',
    selectedFrameImage: '/assets/images/quiz/quiz-option-frame-selected-extracted.png',
    checkImage: '/assets/images/quiz/quiz-selected-icon.png'
  },
  actionStyle: {
    top: 1366,
    left: 92,
    middleLeft: 121,
    finalLeft: 90,
    gap: 24,
    height: 70,
    homeWidth: 248,
    nextWidth: 294,
    previousWidth: 220,
    middleNextWidth: 263,
    revealWidth: 326,
    homeImage: '/assets/images/quiz/quiz-home-button.png',
    nextImage: '/assets/images/quiz/quiz-next-button.png',
    previousImage: '/assets/images/quiz/quiz-previous-button.png',
    middleNextImage: '/assets/images/quiz/quiz-middle-next-button.png',
    revealImage: '/assets/images/quiz/quiz-reveal-button.png'
  },
  totalCount: 8
}

const questions = [
  {
    title: '如果一觉醒来身在大明，你最想把人生落在哪一处风景里？',
    tipTitle: '小贴士',
    tipText: '第一眼心动的地方，往往最接近你在大明的真实身份哦～',
    titleLines: [
      '如果一觉醒来身在大明，',
      '你最想把人生落在哪一处风景里？'
    ],
    options: [
      {
        label: 'A',
        text: '江南园林 · 小桥听雨，花影入帘',
        image: '/assets/images/quiz/quiz-option-garden.jpg',
        type: 'elegant'
      },
      {
        label: 'B',
        text: '宫墙深处 · 灯火未散，华宴将启',
        image: '/assets/images/quiz/quiz-option-palace.jpg',
        type: 'formal'
      },
      {
        label: 'C',
        text: '书院竹林 · 书茶相伴，清梦自长',
        image: '/assets/images/quiz/quiz-option-bamboo.jpg',
        type: 'scholar'
      },
      {
        label: 'D',
        text: '边关驿站 · 长风烈马，天地辽阔',
        image: '/assets/images/quiz/quiz-option-frontier.jpg',
        type: 'heroic'
      }
    ]
  },
  {
    title: '你更喜欢哪种穿搭气质？',
    options: [
      { text: '端庄雅正', type: 'official' },
      { text: '清雅含蓄', type: 'scholar' },
      { text: '明艳热烈', type: 'bright' },
      { text: '英气利落', type: 'heroic' }
    ]
  },
  {
    title: '如果选一种颜色做主色，你会选？',
    options: [
      { text: '朱砂红', type: 'bright' },
      { text: '墨绿色', type: 'artisan' },
      { text: '黛蓝色', type: 'heroic' },
      { text: '鎏金色', type: 'formal' }
    ]
  },
  {
    title: '一场宴会前，你最在意哪件事？',
    options: [
      { text: '纹样够不够出彩', type: 'artisan' },
      { text: '举止是否合礼', type: 'official' },
      { text: '衣料是否清雅', type: 'elegant' },
      { text: '行动是否方便', type: 'heroic' }
    ]
  },
  {
    title: '你更想收到哪份大明礼物？',
    options: [
      { text: '一匹织金妆花缎', type: 'formal' },
      { text: '一把手绘花鸟团扇', type: 'elegant' },
      { text: '一盏上元花灯', type: 'merchant' },
      { text: '一枚乌金革带', type: 'heroic' }
    ]
  },
  {
    title: '朋友邀你同行，你更愿意去？',
    options: [
      { text: '秦淮河畔看灯', type: 'bright' },
      { text: '书院听一场讲学', type: 'scholar' },
      { text: '官署旁观礼仪', type: 'official' },
      { text: '城门外看骑射', type: 'heroic' }
    ]
  },
  {
    title: '面对一套明制穿搭，你第一眼会看？',
    options: [
      { text: '颜色是否明艳', type: 'bright' },
      { text: '领口袖形是否雅致', type: 'elegant' },
      { text: '纹样寓意是否庄重', type: 'formal' },
      { text: '腰线和轮廓是否利落', type: 'heroic' }
    ]
  },
  {
    title: '你希望自己的身份卡给人什么感觉？',
    options: [
      { text: '一眼惊艳，很想分享', type: 'bright' },
      { text: '含蓄耐看，有书卷气', type: 'scholar' },
      { text: '端庄郑重，很有仪式感', type: 'official' },
      { text: '英姿飒爽，行动力很强', type: 'heroic' }
    ]
  }
]

const resultPage = {
  backgroundImage: '/subpkg/assets/images/quiz/quiz-reveal-bg.jpg',
  poster: {
    identityImage: '',
    bottomImage: '/subpkg/assets/images/quiz/poster-qr-footer.png',
    brandImage: '/subpkg/assets/images/quiz/poster-brand-footer.png',
    qrcode: '/subpkg/assets/images/quiz/result-qr-placeholder.png',
    qrcodeApi: '',
    qrcodePage: 'pages/quiz/quiz',
    mainTitle: '我的大明身份已揭晓',
    questionTitle: '你，又会是谁？',
    identityLabel: '我在大明的身份是',
    scanTitle: '扫码测测',
    scanDesc: '生成你的专属身份帖',
    bottomTip: '3分钟入梦大明，解锁你的身份命格',
    brandName: '大明衣冠局',
    themeColor: '#9A1F1F',
    textColor: '#3B2416',
    borderColor: '#B68A4A',
    buttonColor: '#9A1F1F'
  },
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
  navigationTitle: '身份已揭晓',
  badgeText: '大明身份帖',
  identityPrefix: '我在大明的身份是',
  identitySeal: '荣熙',
  sceneSeal: '明韵',
  interpretationTitle: '身份解读',
  outfitTitle: '最适合你的明制穿搭',
  identityBadgeImage: '/subpkg/assets/images/quiz/result-identity-badge.png',
  heroFrameImage: '/subpkg/assets/images/quiz/result-hero-frame.png',
  interpretationBackgroundImage: '/subpkg/assets/images/quiz/result-interpretation-bg.png',
  outfitTitleImage: '/subpkg/assets/images/quiz/result-outfit-title.png',
  outfitCardBackgroundImage: '/subpkg/assets/images/quiz/result-outfit-card-bg.png',
  shareHeadingImage: '/subpkg/assets/images/quiz/result-share-heading.png',
  shareTitle: '晒出我的大明身份卡',
  shareSubtitle: '把你的大明身份分享给好友吧',
  shareIdentityPrefix: '我在大明的身份是',
  qrImage: '/subpkg/assets/images/quiz/result-qr-placeholder.png',
  qrHintLines: ['长按识别二维码', '测测你的大明身份'],
  retestButtonImage: '/subpkg/assets/images/quiz/result-retest-button.png',
  shareButtonImage: '/subpkg/assets/images/quiz/result-share-button.png',
  retestText: '再测一次',
  shareButtonText: '晒出我的身份卡',
  saveText: '保存到相册'
}

const profiles = {
  bright: {
    title: '金陵织造少主',
    image: '',
    resultCopy: '锦绣初成，灯火映华。',
    keywords: ['明艳', '会搭', '自带人群焦点'],
    costume: '马面裙 + 比甲',
    copy: '我在大明的身份是金陵织造少主，今日穿搭明艳端方，适合上元灯会。'
  },
  elegant: {
    title: '江南士族小姐',
    image: '/assets/images/quiz/identity-elegant.png',
    resultCopy: '春水初生，花影入帘。',
    result: {
      title: '江南士族小姐',
      subtitle: '春水初生，花影入帘。',
      tagImages: [
        '/subpkg/assets/images/quiz/result-tag-elegant.png',
        '/subpkg/assets/images/quiz/result-tag-scholarly.png',
        '/subpkg/assets/images/quiz/result-tag-dignified.png'
      ],
      heroImage: '/subpkg/assets/images/quiz/result-elegant-scene-clean.jpg',
      characterImage: '/subpkg/assets/images/quiz/result-elegant-character.png',
      sceneLabel: '江南园林景致',
      interpretation: [
        '你气质清雅，举止温婉，偏爱书香与江南意境。',
        '若生在大明，你大概会住在临水园林之中，',
        '晨起读书，午后赏花，衣袂之间自有温柔风华。'
      ],
      outfits: [
        { name: '竖领袄', image: '/assets/images/quiz/result-outfit-aoqun.png' },
        { name: '马面裙', image: '/assets/images/quiz/result-outfit-mamian.png' },
        { name: '比甲', image: '/assets/images/quiz/result-outfit-bijia.png' }
      ],
      sharePortrait: '/subpkg/assets/images/quiz/result-elegant-share.jpg',
      shareSubtitle: '春水初生，花影入帘。',
      poster: {
        identityImage: '/subpkg/assets/images/quiz/poster-identity-elegant.png'
      }
    },
    keywords: ['清雅', '含蓄', '识衣懂礼'],
    costume: '袄裙 + 素纹披风',
    copy: '我在大明的身份是江南士族小姐，今日穿搭清雅含蓄，适合春日游园。'
  },
  formal: {
    title: '宫廷贵女',
    image: '/assets/images/quiz/identity-formal.png',
    resultCopy: '凤仪端凝，华章入宴。',
    keywords: ['端正', '庄重', '礼仪感'],
    costume: '霞帔 + 礼服组合',
    copy: '我在大明的身份是宫廷贵女，今日穿搭庄重华美，适合宫廷宴饮。'
  },
  heroic: {
    title: '武职少年',
    image: '/assets/images/quiz/identity-heroic.png',
    resultCopy: '长风在袖，策马山河。',
    keywords: ['英气', '利落', '行动派'],
    costume: '圆领袍 + 革带',
    copy: '我在大明的身份是武职少年，今日穿搭英气利落，适合策马出行。'
  },
  scholar: {
    title: '文人士子',
    image: '/assets/images/quiz/identity-scholar.png',
    resultCopy: '墨香盈袖，清风入怀。',
    keywords: ['书卷', '清正', '风雅'],
    costume: '道袍 + 方巾',
    copy: '我在大明的身份是文人士子，今日穿搭清正风雅，适合书院雅集。'
  },
  artisan: {
    title: '苏州绣坊掌事',
    image: '',
    resultCopy: '巧思成锦，针线生花。',
    keywords: ['巧思', '细致', '懂纹样'],
    costume: '袄裙 + 比甲',
    copy: '我在大明的身份是苏州绣坊掌事，今日穿搭精巧细致，最懂衣纹之美。'
  },
  official: {
    title: '礼部清贵之后',
    image: '',
    resultCopy: '礼序传家，清贵自成。',
    keywords: ['端仪', '守礼', '贵气'],
    costume: '霞帔 + 礼服组合',
    copy: '我在大明的身份是礼部清贵之后，今日穿搭端庄守礼，自带清贵气度。'
  },
  merchant: {
    title: '秦淮商号少东',
    image: '',
    resultCopy: '秦淮灯暖，四海通达。',
    keywords: ['灵动', '阔朗', '会经营'],
    costume: '圆领袍 + 妆花外搭',
    copy: '我在大明的身份是秦淮商号少东，今日穿搭阔朗灵动，适合灯市会友。'
  }
}

const identityCards = [
  { type: 'elegant', title: profiles.elegant.title, image: profiles.elegant.image, theme: 'ivory' },
  { type: 'formal', title: profiles.formal.title, image: profiles.formal.image, theme: 'gold' },
  { type: 'scholar', title: profiles.scholar.title, image: profiles.scholar.image, theme: 'ink' },
  { type: 'heroic', title: profiles.heroic.title, image: profiles.heroic.image, theme: 'armor' },
  { type: 'bright', title: profiles.bright.title, image: profiles.bright.image, theme: 'red' },
  { type: 'artisan', title: profiles.artisan.title, image: profiles.artisan.image, theme: 'green' },
  { type: 'official', title: profiles.official.title, image: profiles.official.image, theme: 'gold' },
  { type: 'merchant', title: profiles.merchant.title, image: profiles.merchant.image, theme: 'blue' }
]

module.exports = {
  landing,
  answerPage,
  questions,
  profiles,
  identityCards,
  resultPage
}
