const landing = {
  backgroundImage: '/assets/images/quiz/quiz-landing-bg.jpg',
  paperBackgroundImage: '/assets/images/quiz/quiz-paper-layer-bg.jpg',
  buttonImage: '/assets/images/quiz/quiz-cta-button.png',
  hotBadgeImage: '/assets/images/quiz/quiz-hot-badge.png',
  audienceIconImage: '/assets/images/quiz/quiz-audience-icon.png',
  dividerImage: '/assets/images/quiz/quiz-title-divider.png',
  ctaDividerImage: '/assets/images/quiz/quiz-cta-divider.png',
  portraitImage: '/assets/images/quiz/quiz-v2-identity-card.png',
  titleLines: ['测一测，', '你在大明会活成谁？'],
  hotLabel: '最受欢迎',
  virtualParticipantCount: 123000,
  participantTextSuffix: '人已参与',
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
  backgroundImage: '/assets/images/quiz/quiz-answer-bg.jpg',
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
    "top": 304,
    "left": 112,
    "width": 526,
    "height": 112,
    "fontSize": 24,
    "lineHeight": 38,
    "letterSpacing": 1,
    "color": "#7B5638",
    "ornamentColor": "#C69A59"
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
    "id": "rebirth-place",
    "title": "钟声惊醒，梦入大明，你第一眼身在何处？",
    "tipTitle": "小贴士",
    "tipText": "第一处落脚地，往往藏着你的出身、阶层与命运线索。",
    "titleLines": [
      "钟声惊醒，梦入大明，",
      "你第一眼身在何处？"
    ],
    "options": [
      {
        "label": "A",
        "text": "江南宅院 · 花影落书案",
        "image": "/uploads/quiz/questions/q01-a.jpg",
        "type": "jiangnan_shizu_xiaojie",
        "scoreTags": {},
        "identityScores": {
          "jiangnan_shizu_xiaojie": 8,
          "jiangnan_guixiu": 6,
          "shiren_qishi": 4,
          "jiangnan_shiren": 3,
          "gaoming_furen": 1
        }
      },
      {
        "label": "B",
        "text": "书院县衙 · 纸墨尚未干",
        "image": "/uploads/quiz/questions/q01-b.jpg",
        "type": "fuxue_shengyuan",
        "scoreTags": {},
        "identityScores": {
          "fuxue_shengyuan": 8,
          "shuyuan_shizi": 7,
          "xianya_liyuan": 5,
          "hanlin_wenguan": 2,
          "fuzhong_shutong": 6
        }
      },
      {
        "label": "C",
        "text": "朱墙宫阙 · 宫铃声未歇",
        "image": "/uploads/quiz/questions/q01-c.jpg",
        "type": "gongting_nuguan",
        "scoreTags": {},
        "identityScores": {
          "gongting_nuguan": 8,
          "shangfuju_gongren": 5,
          "donggong_huangtaizi": 3,
          "daming_gongzhu": 3,
          "zhonggong_huanghou": 1
        }
      },
      {
        "label": "D",
        "text": "边镇市井 · 风沙伴灯火",
        "image": "/uploads/quiz/questions/q01-d.jpg",
        "type": "weisuo_junhu",
        "scoreTags": {},
        "identityScores": {
          "weisuo_junhu": 7,
          "bianzhen_junshi": 7,
          "shijing_shanghu": 5,
          "jianghu_zidi": 3,
          "jingying_xiaowei": 4
        }
      }
    ],
    "prologue": "陌生晨钟里醒来，窗外水声与马蹄交错。\n第一眼所见，正在写下你的出身。"
  },
  {
    "id": "first-clothing",
    "title": "侍者捧来四套衣冠，你会先触碰哪一件？",
    "options": [
      {
        "label": "A",
        "text": "浅色襦裙 · 温软似春水",
        "image": "/uploads/quiz/questions/q02-a.jpg",
        "type": "jiangnan_guixiu",
        "scoreTags": {},
        "identityScores": {
          "jiangnan_guixiu": 8,
          "shanghu_niangzi": 7,
          "shiren_qishi": 5,
          "jiangnan_shizu_xiaojie": 4,
          "lisu_jianzhengzhe": 1,
          "neizhai_shibi": 2
        }
      },
      {
        "label": "B",
        "text": "儒巾长衫 · 墨香沾衣袖",
        "image": "/uploads/quiz/questions/q02-b.jpg",
        "type": "jiangnan_shiren",
        "scoreTags": {},
        "identityScores": {
          "jiangnan_shiren": 8,
          "shuyuan_shizi": 8,
          "fuxue_shengyuan": 5,
          "fuzhong_shutong": 6,
          "hanlin_wenguan": 2
        }
      },
      {
        "label": "C",
        "text": "冠带官服 · 举止有章法",
        "image": "/uploads/quiz/questions/q02-c.jpg",
        "type": "difang_zhixian",
        "scoreTags": {},
        "identityScores": {
          "difang_zhixian": 8,
          "hanlin_wenguan": 5,
          "gaoming_furen": 4,
          "guanhuan_furen": 4,
          "wuguan_jiangling": 3
        }
      },
      {
        "label": "D",
        "text": "冕服凤冠 · 金玉压天命",
        "image": "/uploads/quiz/questions/q02-d.jpg",
        "type": "zhonggong_huanghou",
        "scoreTags": {
          "royal": 2,
          "legendary": 2
        },
        "identityScores": {
          "zhonggong_huanghou": 9,
          "daming_tianzi": 8,
          "donggong_huangtaizi": 8,
          "daming_gongzhu": 8,
          "gaoming_furen": 3
        }
      }
    ],
    "titleLines": [
      "侍者捧来四套衣冠，",
      "你会先触碰哪一件？"
    ],
    "tipText": "衣冠不只是装束，它会把你带向不同的身份秩序。",
    "prologue": "漆盘轻放案前，四套衣冠静候你选择。\n伸手触碰的一瞬，门第与命数随之偏转。"
  },
  {
    "id": "life-choice",
    "title": "命簿翻到转折处，你会亲手写下什么？",
    "options": [
      {
        "label": "A",
        "text": "安家守礼 · 照拂一门烟火",
        "image": "/uploads/quiz/questions/q03-a.jpg",
        "type": "shiren_qishi",
        "scoreTags": {},
        "identityScores": {
          "shiren_qishi": 8,
          "lisu_jianzhengzhe": 6,
          "guanhuan_furen": 4,
          "gaoming_furen": 3,
          "neizhai_shibi": 7
        }
      },
      {
        "label": "B",
        "text": "读书求名 · 从寒窗到朝堂",
        "image": "/uploads/quiz/questions/q03-b.jpg",
        "type": "hanlin_wenguan",
        "scoreTags": {},
        "identityScores": {
          "hanlin_wenguan": 8,
          "fuxue_shengyuan": 8,
          "shuyuan_shizi": 7,
          "difang_zhixian": 4,
          "donggong_huangtaizi": 3
        }
      },
      {
        "label": "C",
        "text": "披甲守城 · 在边风中立名",
        "image": "/uploads/quiz/questions/q03-c.jpg",
        "type": "wuguan_jiangling",
        "scoreTags": {},
        "identityScores": {
          "wuguan_jiangling": 8,
          "bianzhen_junshi": 8,
          "weisuo_junhu": 7,
          "jingying_xiaowei": 6,
          "daming_tianzi": 1
        }
      },
      {
        "label": "D",
        "text": "凭艺谋生 · 靠巧思闯出路",
        "image": "/uploads/quiz/questions/q03-d.jpg",
        "type": "jianghu_zidi",
        "scoreTags": {},
        "identityScores": {
          "jianghu_zidi": 8,
          "shijing_shanghu": 7,
          "shanghu_niangzi": 6,
          "shangfuju_gongren": 4,
          "jiaofang_yuegong": 3
        }
      }
    ],
    "titleLines": [
      "命簿翻到转折处，",
      "你会亲手写下什么？"
    ],
    "tipText": "这一笔决定你更偏向家宅、仕途、军旅，还是市井百业。",
    "prologue": "命簿翻到空白处，朱砂笔落在你掌心。\n这一笔，会决定你此生走向何方。"
  },
  {
    "id": "favorite-scene",
    "title": "夜色里一盏灯引路，它照亮了哪里？",
    "options": [
      {
        "label": "A",
        "text": "花厅帘影 · 香炉微暖",
        "image": "/uploads/quiz/questions/q04-a.jpg",
        "type": "jiangnan_guixiu",
        "scoreTags": {},
        "identityScores": {
          "jiangnan_guixiu": 8,
          "jiangnan_shizu_xiaojie": 6,
          "shiren_qishi": 5,
          "neizhai_shibi": 8,
          "guanhuan_furen": 2
        }
      },
      {
        "label": "B",
        "text": "书房案前 · 砚墨新磨",
        "image": "/uploads/quiz/questions/q04-b.jpg",
        "type": "xianya_liyuan",
        "scoreTags": {},
        "identityScores": {
          "xianya_liyuan": 8,
          "fuzhong_shutong": 9,
          "fuxue_shengyuan": 6,
          "shuyuan_shizi": 5,
          "hanlin_wenguan": 2
        }
      },
      {
        "label": "C",
        "text": "边关帐外 · 鼓角忽起",
        "image": "/uploads/quiz/questions/q04-c.jpg",
        "type": "bianzhen_junshi",
        "scoreTags": {},
        "identityScores": {
          "bianzhen_junshi": 8,
          "weisuo_junhu": 7,
          "jingying_xiaowei": 6,
          "wuguan_jiangling": 4,
          "difang_zhixian": 1
        }
      },
      {
        "label": "D",
        "text": "宫宴乐台 · 衣袂生风",
        "image": "/uploads/quiz/questions/q04-d.jpg",
        "type": "jiaofang_yuegong",
        "scoreTags": {},
        "identityScores": {
          "jiaofang_yuegong": 8,
          "gongting_nuguan": 7,
          "shangfuju_gongren": 6,
          "zhonggong_huanghou": 2,
          "daming_gongzhu": 5
        }
      }
    ],
    "titleLines": [
      "夜色里一盏灯引路，",
      "它照亮了哪里？"
    ],
    "tipText": "你愿意停留的场景，会暴露你最熟悉的生活秩序。",
    "prologue": "暮色合拢，一盏灯替你照开前路。\n你走进哪里，命运便在哪里回声。"
  },
  {
    "id": "temperament",
    "title": "初入人群，旁人会怎样记住你？",
    "options": [
      {
        "label": "A",
        "text": "清雅温婉 · 不争也难忘",
        "image": "/uploads/quiz/questions/q05-a.jpg",
        "type": "jiangnan_shizu_xiaojie",
        "scoreTags": {},
        "identityScores": {
          "jiangnan_shizu_xiaojie": 8,
          "jiangnan_guixiu": 7,
          "jiangnan_shiren": 4,
          "daming_gongzhu": 7,
          "shiren_qishi": 2
        }
      },
      {
        "label": "B",
        "text": "端庄持重 · 镇得住场面",
        "image": "/uploads/quiz/questions/q05-b.jpg",
        "type": "gaoming_furen",
        "scoreTags": {},
        "identityScores": {
          "gaoming_furen": 9,
          "guanhuan_furen": 7,
          "lisu_jianzhengzhe": 6,
          "gongting_nuguan": 4,
          "zhonggong_huanghou": 2
        }
      },
      {
        "label": "C",
        "text": "英武果决 · 敢先一步行",
        "image": "/uploads/quiz/questions/q05-c.jpg",
        "type": "jingying_xiaowei",
        "scoreTags": {},
        "identityScores": {
          "jingying_xiaowei": 8,
          "wuguan_jiangling": 7,
          "bianzhen_junshi": 7,
          "weisuo_junhu": 5,
          "donggong_huangtaizi": 2
        }
      },
      {
        "label": "D",
        "text": "机敏灵巧 · 总有新办法",
        "image": "/uploads/quiz/questions/q05-d.jpg",
        "type": "shangfuju_gongren",
        "scoreTags": {},
        "identityScores": {
          "shangfuju_gongren": 8,
          "jiaofang_yuegong": 7,
          "jianghu_zidi": 6,
          "shijing_shanghu": 5,
          "xianya_liyuan": 3,
          "fuzhong_shutong": 3,
          "neizhai_shibi": 6
        }
      }
    ],
    "titleLines": [
      "初入人群，",
      "旁人会怎样记住你？"
    ],
    "tipText": "气质会影响最终身份的人设风格与稀有度倾向。",
    "prologue": "人群中有人抬眼，只一眼便记住了你。\n那份气质，是身份最早露出的线索。"
  },
  {
    "id": "core-value",
    "title": "若这一世只能守住一样，你最想守住什么？",
    "options": [
      {
        "label": "A",
        "text": "一方家宅 · 门第与安稳",
        "image": "/uploads/quiz/questions/q06-a.jpg",
        "type": "guanhuan_furen",
        "scoreTags": {},
        "identityScores": {
          "guanhuan_furen": 8,
          "shiren_qishi": 6,
          "gaoming_furen": 6,
          "jiangnan_shizu_xiaojie": 4,
          "shanghu_niangzi": 4,
          "neizhai_shibi": 2
        }
      },
      {
        "label": "B",
        "text": "一卷功名 · 名字入簿册",
        "image": "/uploads/quiz/questions/q06-b.jpg",
        "type": "difang_zhixian",
        "scoreTags": {},
        "identityScores": {
          "difang_zhixian": 8,
          "hanlin_wenguan": 6,
          "xianya_liyuan": 7,
          "fuxue_shengyuan": 5,
          "donggong_huangtaizi": 2,
          "fuzhong_shutong": 2
        }
      },
      {
        "label": "C",
        "text": "一肩职责 · 担得起目光",
        "image": "/uploads/quiz/questions/q06-c.jpg",
        "type": "daming_tianzi",
        "scoreTags": {
          "royal": 2,
          "legendary": 2
        },
        "identityScores": {
          "daming_tianzi": 10,
          "donggong_huangtaizi": 9,
          "wuguan_jiangling": 5,
          "difang_zhixian": 5,
          "zhonggong_huanghou": 3
        }
      },
      {
        "label": "D",
        "text": "一身本事 · 日子自己照亮",
        "image": "/uploads/quiz/questions/q06-d.jpg",
        "type": "shijing_shanghu",
        "scoreTags": {},
        "identityScores": {
          "shijing_shanghu": 8,
          "jianghu_zidi": 8,
          "shanghu_niangzi": 6,
          "fuzhong_shutong": 5,
          "jiaofang_yuegong": 3
        }
      }
    ],
    "titleLines": [
      "若这一世只能守住一样，",
      "你最想守住什么？"
    ],
    "tipText": "你最看重的东西，会把命格推向家族、仕途、权责或自由。",
    "prologue": "庭风吹过，命运只许你守住一样东西。\n你握紧什么，一生便朝哪里生长。"
  },
  {
    "id": "garment-weight",
    "title": "更衣镜前，衣冠有重量，哪一种最像你？",
    "options": [
      {
        "label": "A",
        "text": "日常雅服 · 轻巧见气质",
        "image": "/uploads/quiz/questions/q07-a.jpg",
        "type": "jiangnan_shiren",
        "scoreTags": {},
        "identityScores": {
          "jiangnan_shiren": 8,
          "jiangnan_guixiu": 5,
          "shanghu_niangzi": 6,
          "jiangnan_shizu_xiaojie": 4,
          "shijing_shanghu": 4
        }
      },
      {
        "label": "B",
        "text": "礼俗冠服 · 大事才郑重",
        "image": "/uploads/quiz/questions/q07-b.jpg",
        "type": "lisu_jianzhengzhe",
        "scoreTags": {},
        "identityScores": {
          "lisu_jianzhengzhe": 9,
          "shiren_qishi": 6,
          "gaoming_furen": 4,
          "guanhuan_furen": 3,
          "zhonggong_huanghou": 1,
          "neizhai_shibi": 3
        }
      },
      {
        "label": "C",
        "text": "官军束带 · 品级也是担当",
        "image": "/uploads/quiz/questions/q07-c.jpg",
        "type": "wuguan_jiangling",
        "scoreTags": {},
        "identityScores": {
          "wuguan_jiangling": 7,
          "weisuo_junhu": 8,
          "difang_zhixian": 6,
          "jingying_xiaowei": 6,
          "hanlin_wenguan": 3
        }
      },
      {
        "label": "D",
        "text": "大典华章 · 万众瞩目时",
        "image": "/uploads/quiz/questions/q07-d.jpg",
        "type": "daming_gongzhu",
        "scoreTags": {
          "royal": 2,
          "legendary": 2
        },
        "identityScores": {
          "daming_gongzhu": 10,
          "zhonggong_huanghou": 8,
          "donggong_huangtaizi": 8,
          "daming_tianzi": 7,
          "gongting_nuguan": 3
        }
      }
    ],
    "titleLines": [
      "更衣镜前，衣冠有重量，",
      "哪一种最像你？"
    ],
    "tipText": "衣冠分量对应日常、礼俗、官军与皇室礼制。",
    "prologue": "铜镜微亮，衣冠一层层映在眼前。\n越郑重的衣裳，越藏着身份分量。"
  },
  {
    "id": "final-destiny",
    "title": "命盘最后一次转动，你看见怎样的归处？",
    "options": [
      {
        "label": "A",
        "text": "江南一梦 · 花影水声起",
        "image": "/uploads/quiz/questions/q08-a.jpg",
        "type": "jiangnan_shizu_xiaojie",
        "scoreTags": {},
        "identityScores": {
          "jiangnan_shizu_xiaojie": 8,
          "jiangnan_guixiu": 7,
          "jiangnan_shiren": 5,
          "shiren_qishi": 3,
          "shanghu_niangzi": 3
        }
      },
      {
        "label": "B",
        "text": "朝堂一笔 · 墨香入青云",
        "image": "/uploads/quiz/questions/q08-b.jpg",
        "type": "hanlin_wenguan",
        "scoreTags": {},
        "identityScores": {
          "hanlin_wenguan": 8,
          "difang_zhixian": 7,
          "fuxue_shengyuan": 6,
          "xianya_liyuan": 5,
          "shuyuan_shizi": 6,
          "fuzhong_shutong": 2
        }
      },
      {
        "label": "C",
        "text": "边关一骑 · 长风卷山河",
        "image": "/uploads/quiz/questions/q08-c.jpg",
        "type": "bianzhen_junshi",
        "scoreTags": {},
        "identityScores": {
          "bianzhen_junshi": 9,
          "weisuo_junhu": 8,
          "wuguan_jiangling": 5,
          "jingying_xiaowei": 5,
          "jianghu_zidi": 2
        }
      },
      {
        "label": "D",
        "text": "宫阙一命 · 天光照金瓦",
        "image": "/uploads/quiz/questions/q08-d.jpg",
        "type": "donggong_huangtaizi",
        "scoreTags": {
          "royal": 2,
          "legendary": 2
        },
        "identityScores": {
          "donggong_huangtaizi": 11,
          "daming_gongzhu": 10,
          "daming_tianzi": 8,
          "zhonggong_huanghou": 7,
          "gongting_nuguan": 3
        }
      }
    ],
    "titleLines": [
      "命盘最后一次转动，",
      "你看见怎样的归处？"
    ],
    "tipText": "最后一题会收束你的命格方向，并影响最终身份落点。",
    "prologue": "命盘缓缓停下，金光自明字深处浮起。\n最后归处将显，你的大明命格即将成形。"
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

const identityDefinitions = [
  {
    type: 'jiangnan_shizu_xiaojie',
    title: '江南士族小姐',
    collectionGroup: '士庶民生',
    collectionRarity: 'common',
    outfitTypes: ['士庶妻冠服'],
    theme: 'ivory',
    image: '/assets/images/quiz/identity-elegant.png',
    resultCopy: '春水初生，花影入帘。',
    keywords: ['清雅温婉', '书香门第', '识衣懂礼'],
    costume: '士庶妻冠服',
    scoreTags: { jiangnan: 2, shishu: 2, female: 2, gentle: 2, family: 1, outfit_shishu_wife: 2 },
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
        '若生在大明，你大概会住在临水园林之中。',
        '晨起读书，午后赏花，衣袖之间自有温柔风华。'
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
    }
  },
  {
    type: 'jiangnan_guixiu',
    title: '江南闺秀',
    collectionGroup: '士庶民生',
    collectionRarity: 'common',
    outfitTypes: ['士庶妻冠服'],
    theme: 'ivory',
    resultCopy: '帘外春深，眉目含章。',
    keywords: ['清婉', '含蓄', '闺阁风雅'],
    costume: '士庶妻冠服',
    scoreTags: { jiangnan: 2, female: 2, gentle: 3, inner: 1, outfit_shishu_wife: 2 }
  },
  {
    type: 'shanghu_niangzi',
    title: '商户娘子',
    collectionGroup: '士庶民生',
    collectionRarity: 'common',
    outfitTypes: ['士庶妻冠服'],
    theme: 'red',
    resultCopy: '灯市人间，玲珑会持家。',
    keywords: ['灵巧', '会经营', '烟火气'],
    costume: '士庶妻冠服',
    scoreTags: { market: 3, female: 2, merchant: 3, dexterous: 1, outfit_shishu_wife: 1 }
  },
  {
    type: 'shiren_qishi',
    title: '士人妻室',
    collectionGroup: '士庶民生',
    collectionRarity: 'common',
    outfitTypes: ['士庶妻冠服', '婚丧冠服'],
    theme: 'ivory',
    resultCopy: '持家有度，礼数自成风华。',
    keywords: ['守礼', '持重', '家族体面'],
    costume: '士庶妻冠服 / 婚丧冠服',
    scoreTags: { shishu: 2, female: 2, family: 3, ritual: 2, outfit_shishu_wife: 2, outfit_wedding_funeral: 1 }
  },
  {
    type: 'jiangnan_shiren',
    title: '江南士人',
    collectionGroup: '士庶民生',
    collectionRarity: 'common',
    outfitTypes: ['士庶巾服'],
    theme: 'ink',
    resultCopy: '清风入袖，诗书在怀。',
    keywords: ['清雅', '风雅', '士人气'],
    costume: '士庶巾服',
    scoreTags: { jiangnan: 2, male: 2, scholar: 2, elegant: 2, outfit_shishu_male: 2 }
  },
  {
    type: 'shuyuan_shizi',
    title: '书院士子',
    collectionGroup: '士庶民生',
    collectionRarity: 'common',
    outfitTypes: ['生员巾服'],
    theme: 'ink',
    image: '/assets/images/quiz/identity-scholar.png',
    resultCopy: '案上清墨，窗外竹风。',
    keywords: ['书卷气', '求学', '清正'],
    costume: '生员巾服',
    scoreTags: { school: 3, scholar: 3, student: 2, male: 1, outfit_student: 2 }
  },
  {
    type: 'fuxue_shengyuan',
    title: '府学生员',
    collectionGroup: '士庶民生',
    collectionRarity: 'common',
    outfitTypes: ['生员巾服'],
    theme: 'ink',
    resultCopy: '簿册有名，青衿正盛。',
    keywords: ['生员', '守序', '功名路'],
    costume: '生员巾服',
    scoreTags: { school: 2, student: 3, official_order: 2, scholar: 2, outfit_student: 2 }
  },
  {
    type: 'xianya_liyuan',
    title: '县衙吏员',
    collectionGroup: '士庶民生',
    collectionRarity: 'common',
    outfitTypes: ['生员吏员巾服'],
    theme: 'gold',
    resultCopy: '案牍分明，处事自有章法。',
    keywords: ['案牍', '机敏', '秩序感'],
    costume: '生员吏员巾服',
    scoreTags: { county: 3, clerk: 3, official_order: 2, dexterous: 1, outfit_clerk: 2 }
  },
  {
    type: 'shijing_shanghu',
    title: '市井商户',
    collectionGroup: '士庶民生',
    collectionRarity: 'common',
    outfitTypes: ['士庶巾服'],
    theme: 'blue',
    resultCopy: '市声鼎沸，四方皆可通达。',
    keywords: ['会经营', '阔朗', '烟火气'],
    costume: '士庶巾服',
    scoreTags: { market: 3, merchant: 3, dexterous: 1, shishu: 1, outfit_shishu_male: 2 }
  },
  {
    type: 'jianghu_zidi',
    title: '匠户子弟',
    collectionGroup: '士庶民生',
    collectionRarity: 'common',
    outfitTypes: ['士庶巾服', '仆役巾服'],
    theme: 'green',
    resultCopy: '巧手成器，平凡日子也有光。',
    keywords: ['手艺', '踏实', '巧思'],
    costume: '士庶巾服 / 仆役巾服',
    scoreTags: { artisan: 3, craft: 3, market: 1, service: 1, outfit_shishu_male: 1, outfit_servant: 1 }
  },
  {
    type: 'difang_zhixian',
    title: '地方知县',
    collectionGroup: '朝堂官宦',
    collectionRarity: 'common',
    outfitTypes: ['文官冠服'],
    theme: 'gold',
    resultCopy: '一县风物，尽在案上权衡。',
    keywords: ['秩序', '担当', '文官气'],
    costume: '文官冠服',
    scoreTags: { official: 3, county: 2, power: 2, scholar: 1, outfit_wenguan: 2 }
  },
  {
    type: 'weisuo_junhu',
    title: '卫所军户',
    collectionGroup: '军旅卫所',
    collectionRarity: 'common',
    outfitTypes: ['军校冠服'],
    theme: 'armor',
    resultCopy: '守土有责，长风不负少年心。',
    keywords: ['守边', '坚韧', '军旅'],
    costume: '军校冠服',
    scoreTags: { military: 3, frontier: 2, rarity_common: 2, guard: 2, outfit_military: 2 }
  },
  {
    type: 'bianzhen_junshi',
    title: '边镇军士',
    collectionGroup: '军旅卫所',
    collectionRarity: 'common',
    outfitTypes: ['军校冠服'],
    theme: 'armor',
    image: '/assets/images/quiz/identity-heroic.png',
    resultCopy: '长风在袖，策马山河。',
    keywords: ['英气', '果决', '行动派'],
    costume: '军校冠服',
    scoreTags: { military: 3, frontier: 3, heroic: 2, outfit_military: 2 }
  },
  {
    type: 'fuzhong_shutong',
    title: '府中书童',
    collectionGroup: '百业修行',
    collectionRarity: 'common',
    outfitTypes: ['仆役巾服'],
    theme: 'green',
    resultCopy: '侍书伴墨，灵巧知进退。',
    keywords: ['灵巧', '勤勉', '书香边缘'],
    costume: '仆役巾服',
    scoreTags: { service: 3, school: 2, male: 2, dexterous: 2, outfit_servant: 2 }
  },
  {
    type: 'neizhai_shibi',
    title: '内宅侍婢',
    collectionGroup: '百业修行',
    collectionRarity: 'common',
    outfitTypes: ['仆役巾服'],
    theme: 'green',
    resultCopy: '细致周全，照见人间烟火。',
    keywords: ['细致', '守礼', '灵巧'],
    costume: '仆役巾服',
    scoreTags: { service: 3, inner: 2, female: 2, gentle: 1, outfit_servant: 2 }
  },
  {
    type: 'lisu_jianzhengzhe',
    title: '礼俗见证者',
    collectionGroup: '人生礼俗',
    collectionRarity: 'common',
    outfitTypes: ['婚丧冠服'],
    theme: 'ivory',
    resultCopy: '人生大礼，皆有你见证。',
    keywords: ['礼俗', '见证', '端重'],
    costume: '婚丧冠服',
    scoreTags: { ritual: 3, wedding_funeral: 3, dignified: 2, outfit_wedding_funeral: 2 }
  },
  {
    type: 'gaoming_furen',
    title: '诰命夫人',
    collectionGroup: '朝堂官宦',
    collectionRarity: 'rare',
    outfitTypes: ['命妇冠服'],
    theme: 'gold',
    resultCopy: '凤冠有命，端仪成章。',
    keywords: ['命妇', '端庄', '尊荣'],
    costume: '命妇冠服',
    scoreTags: { rare: 2, official_family: 3, female: 2, status: 3, dignified: 2, outfit_mingfu: 3 }
  },
  {
    type: 'guanhuan_furen',
    title: '官宦夫人',
    collectionGroup: '朝堂官宦',
    collectionRarity: 'rare',
    outfitTypes: ['命妇冠服'],
    theme: 'gold',
    resultCopy: '门第有光，举止自成体面。',
    keywords: ['官宦', '体面', '持家'],
    costume: '命妇冠服',
    scoreTags: { rare: 1, official_family: 3, female: 2, family: 2, dignified: 2, outfit_mingfu: 2 }
  },
  {
    type: 'hanlin_wenguan',
    title: '翰林文官',
    collectionGroup: '朝堂官宦',
    collectionRarity: 'rare',
    outfitTypes: ['文官冠服'],
    theme: 'ink',
    resultCopy: '文章入阁，清贵可期。',
    keywords: ['翰林', '文官', '清贵'],
    costume: '文官冠服',
    scoreTags: { rare: 2, scholar: 3, official: 3, literati: 3, outfit_wenguan: 2 }
  },
  {
    type: 'wuguan_jiangling',
    title: '武官将领',
    collectionGroup: '军旅卫所',
    identityCategories: ['朝堂官宦', '军旅卫所'],
    collectionRarity: 'rare',
    outfitTypes: ['武官冠服', '军校冠服'],
    theme: 'armor',
    resultCopy: '披坚执锐，号令自有锋芒。',
    keywords: ['武官', '英武', '担当'],
    costume: '武官冠服 / 军校冠服',
    scoreTags: { rare: 2, military: 3, official: 2, heroic: 3, power: 1, outfit_wuguan: 2, outfit_military: 1 }
  },
  {
    type: 'gongting_nuguan',
    title: '宫廷女官',
    collectionGroup: '内廷职役',
    collectionRarity: 'rare',
    outfitTypes: ['内使宫人冠服'],
    theme: 'gold',
    resultCopy: '宫阙有序，进退皆成礼。',
    keywords: ['内廷', '端庄', '礼序'],
    costume: '内使宫人冠服',
    scoreTags: { rare: 2, palace: 2, inner_court: 3, female: 2, dignified: 2, outfit_inner_court: 2 }
  },
  {
    type: 'shangfuju_gongren',
    title: '尚服局宫人',
    collectionGroup: '内廷职役',
    collectionRarity: 'rare',
    outfitTypes: ['内使宫人冠服'],
    theme: 'red',
    resultCopy: '识衣知礼，巧手掌宫中衣章。',
    keywords: ['尚服', '巧思', '内廷'],
    costume: '内使宫人冠服',
    scoreTags: { rare: 1, palace: 2, inner_court: 3, dexterous: 3, artisan: 1, outfit_inner_court: 2 }
  },
  {
    type: 'jingying_xiaowei',
    title: '京营校尉',
    collectionGroup: '军旅卫所',
    collectionRarity: 'rare',
    outfitTypes: ['军校冠服'],
    theme: 'armor',
    resultCopy: '京营列阵，少年亦有锋芒。',
    keywords: ['京营', '校尉', '英武'],
    costume: '军校冠服',
    scoreTags: { rare: 2, military: 3, capital_guard: 3, heroic: 2, official_order: 1, outfit_military: 2 }
  },
  {
    type: 'jiaofang_yuegong',
    title: '教坊乐工',
    collectionGroup: '百业修行',
    collectionRarity: 'rare',
    outfitTypes: ['乐舞巾服'],
    theme: 'red',
    resultCopy: '一曲入云，衣袖间皆是风流。',
    keywords: ['乐舞', '才艺', '灵动'],
    costume: '乐舞巾服',
    scoreTags: { rare: 2, music: 3, palace: 1, ritual: 1, dexterous: 2, outfit_music: 3 }
  },
  {
    type: 'daming_tianzi',
    title: '大明天子',
    collectionGroup: '皇室贵胄',
    collectionRarity: 'legendary',
    outfitTypes: ['皇帝冠服'],
    theme: 'gold',
    resultCopy: '日月所照，山河皆入掌中。',
    keywords: ['天命', '权柄', '至尊'],
    costume: '皇帝冠服',
    scoreTags: { legendary: 4, royal: 4, power: 4, male: 2, outfit_emperor: 4, outfit_royal: 2 }
  },
  {
    type: 'zhonggong_huanghou',
    title: '中宫皇后',
    collectionGroup: '皇室贵胄',
    collectionRarity: 'legendary',
    outfitTypes: ['后妃冠服'],
    theme: 'gold',
    image: '/assets/images/quiz/identity-formal.png',
    resultCopy: '凤仪天下，端凝入华章。',
    keywords: ['凤仪', '端庄', '中宫'],
    costume: '后妃冠服',
    scoreTags: { legendary: 4, royal: 4, female: 2, dignified: 3, outfit_empress: 4, outfit_royal: 2 }
  },
  {
    type: 'donggong_huangtaizi',
    title: '东宫皇太子',
    collectionGroup: '皇室贵胄',
    collectionRarity: 'legendary',
    outfitTypes: ['皇子女冠服'],
    theme: 'gold',
    resultCopy: '东宫春晓，未来山河在肩。',
    keywords: ['东宫', '储君', '贵胄'],
    costume: '皇子女冠服',
    scoreTags: { legendary: 3, royal: 4, male: 2, scholar: 1, power: 2, outfit_prince: 4, outfit_royal: 2 }
  },
  {
    type: 'daming_gongzhu',
    title: '大明公主',
    collectionGroup: '皇室贵胄',
    collectionRarity: 'legendary',
    outfitTypes: ['皇子女冠服'],
    theme: 'gold',
    resultCopy: '金枝玉叶，明光照见花影。',
    keywords: ['公主', '尊贵', '清雅'],
    costume: '皇子女冠服',
    scoreTags: { legendary: 3, royal: 4, female: 2, gentle: 2, outfit_princess: 4, outfit_royal: 2 }
  }
]

const rarityLabels = {
  common: '常规',
  rare: '稀有',
  legendary: '传奇'
}

const createIdentityProfile = identity => ({
  type: identity.type,
  title: identity.title,
  name: identity.title,
  image: identity.image || '',
  resultCopy: identity.resultCopy,
  keywords: identity.keywords || [],
  costume: identity.costume || (identity.outfitTypes || []).join(' / '),
  copy: identity.copy || `我在大明的身份是${identity.title}，${identity.resultCopy}`,
  outfitTypes: identity.outfitTypes || [],
  collectionGroup: identity.collectionGroup,
  collectionRarity: identity.collectionRarity,
  result: {
    title: identity.title,
    subtitle: identity.resultCopy,
    sceneLabel: identity.collectionGroup,
    interpretation: identity.interpretation || [
      `你的选择落在“${identity.collectionGroup}”一脉，气质线索与${identity.title}最为相合。`,
      `对应服饰类型为${(identity.outfitTypes || []).join('、')}，可在图鉴中继续补充关联服饰。`,
      '身份图片、海报图和推荐图鉴可在后台“答题身份”中继续维护。'
    ],
    shareSubtitle: identity.resultCopy,
    poster: {
      identityName: identity.title,
      identitySubtitle: identity.resultCopy,
      identityImage: ''
    },
    ...(identity.result || {})
  }
})

const profiles = identityDefinitions.reduce((result, identity) => {
  result[identity.type] = createIdentityProfile(identity)
  return result
}, {})

profiles.elegant = profiles.jiangnan_shizu_xiaojie
profiles.formal = profiles.zhonggong_huanghou
profiles.scholar = profiles.shuyuan_shizi
profiles.heroic = profiles.bianzhen_junshi
profiles.bright = profiles.shijing_shanghu
profiles.artisan = profiles.jianghu_zidi
profiles.official = profiles.difang_zhixian
profiles.merchant = profiles.shijing_shanghu

const identityCards = identityDefinitions.map((identity, index) => ({
  type: identity.type,
  title: identity.title,
  image: identity.image || '',
  revealImage: identity.revealImage || '',
  theme: identity.theme || 'ivory',
  collectionGroup: identity.collectionGroup,
  identityCategories: identity.identityCategories || [identity.collectionGroup],
  collectionRarity: identity.collectionRarity,
  rarityLabel: rarityLabels[identity.collectionRarity] || identity.collectionRarity,
  outfitTypes: identity.outfitTypes || [],
  relatedCostumeTypes: identity.outfitTypes || [],
  relatedAtlasCategories: identity.outfitTypes || [],
  keywords: identity.keywords || [],
  costume: identity.costume || (identity.outfitTypes || []).join(' / '),
  copy: identity.copy || `我在大明的身份是${identity.title}，${identity.resultCopy}`,
  scoreTags: identity.scoreTags || {},
  order: index + 1
}))

module.exports = {
  landing,
  answerPage,
  questions,
  profiles,
  identityCards,
  resultPage
}
