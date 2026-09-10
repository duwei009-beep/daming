const costumes = [
  {
    id: 'mamian',
    name: '马面裙',
    dynasty: '明制',
    category: '女子常服',
    atlasImage: '/assets/images/home/atlas-mamian-card.png',
    visualClass: 'mamian-skirt',
    slogan: '前后有裙门，两侧有褶，端庄又便于行走。',
    shortIntro: '明代女子主要裙式之一，结构清晰，礼仪感很强。',
    tags: ['裙门', '侧褶', '襕边'],
    detail: {
      title: '马面裙',
      topSection: {
        brandImage: '/subpkg/assets/images/detail/detail-brand-title.png',
        title: '马面裙',
        subtitle: '明代女子常服',
        tags: ['女子裙装', '端庄大方', '前后有裙门'],
        description: '前后开门，步摇生韵，\n裙襕如画，尽显大明风华。',
        imageMode: 'aspectFill',
        images: [
          '/subpkg/assets/images/detail/detail-hero-mamian.png',
          '/assets/images/home/atlas-mamian-card.png',
          '/subpkg/assets/images/detail/detail-structure-mamian.png'
        ]
      },
      heroImage: '/subpkg/assets/images/detail/detail-hero-mamian.png',
      imageIndex: '1/7',
      seal: '明制',
      chips: ['女子 · 裙装', '明代流行'],
      description: '明代女子主要裙式之一，前后有裙门，两侧有褶，端庄大方，行走自如。',
      meta: [
        { icon: 'calendar', label: '流行时期', value: '明代中期-晚期' },
        { icon: 'person', label: '适用身份', value: '士庶女子皆可' },
        { icon: 'palace', label: '使用场景', value: '日常、礼仪、婚礼等' }
      ],
      structureImage: '/subpkg/assets/images/detail/detail-structure-mamian.png',
      cultureImage: '/subpkg/assets/images/detail/detail-culture-mamian.png',
      relatedTitle: '相关图鉴',
      relatedCards: [
        { id: 'mamian', name: '褶裙', typeLabel: '女子 · 裙装', image: '/assets/images/home/atlas-mamian-card.png' },
        { id: 'xiapei', name: '衫裙', typeLabel: '女子 · 裙装', image: '/assets/images/home/atlas-aoqun-card.png' },
        { id: 'bijia', name: '比甲', typeLabel: '女子 · 外衣', image: '/assets/images/home/atlas-bijia-card.png' },
        { id: 'aoqun', name: '袄裙', typeLabel: '女子 · 套装', image: '/assets/images/home/atlas-aoqun-card.png' }
      ],
      actions: ['收藏', '对比', '相关知识', '查看图片']
    },
    parts: [
      { name: '裙门', text: '前后平整的门幅，是识别马面裙的关键。' },
      { name: '侧褶', text: '两侧打褶，行走时自然展开，动静都有层次。' },
      { name: '襕边', text: '裙摆边缘的装饰区域，常见花鸟、云纹和吉祥纹样。' },
      { name: '系带', text: '用于固定裙身，也让穿着更适应不同身形。' }
    ],
    learnCards: [
      '马面裙是明代女子常见裙式，前后有平整裙门。',
      '一眼识别它，看前后是否有门幅、两侧是否有褶。',
      '侧褶让裙身在行走时展开，既方便活动也显端庄。',
      '襕边常有花鸟、云纹等纹样，是审美重点。',
      '记住口诀：前后裙门，两侧有褶。'
    ]
  },
  {
    id: 'aoqun',
    name: '袄裙',
    dynasty: '明制',
    category: '女子服饰',
    atlasImage: '/assets/images/home/atlas-aoqun-card.png',
    visualClass: 'aoqun-set',
    slogan: '上袄下裙，明代女子日常穿搭的重要组合。',
    shortIntro: '可日常也可精致，最适合做入门穿搭认识。',
    tags: ['短袄', '下裙', '日常'],
    parts: [
      { name: '短袄', text: '上身短衣，常与下裙搭配，比例利落。' },
      { name: '下裙', text: '裙身可素雅也可华丽，取决于场景和用料。' },
      { name: '领型', text: '领口变化很多，是判断风格的重要细节。' }
    ],
    learnCards: ['袄裙是上袄与下裙的组合。', '它比礼服更日常，也能做得很精致。']
  },
  {
    id: 'bijia',
    name: '比甲',
    dynasty: '明制',
    category: '外搭',
    atlasImage: '/assets/images/home/atlas-bijia-card.png',
    visualClass: 'bijia-vest',
    slogan: '无袖长身外衣，常作为叠穿外搭。',
    shortIntro: '比甲让穿搭更有层次，是明制叠穿里的关键单品。',
    tags: ['无袖', '外搭', '叠穿'],
    parts: [
      { name: '衣身', text: '无袖结构，方便叠穿在袄裙之外。' },
      { name: '门襟', text: '正面开合，能突出纵向线条。' }
    ],
    learnCards: ['比甲是常见无袖外搭。', '它能让袄裙穿搭更有层次。']
  },
  {
    id: 'yuanling',
    name: '圆领袍',
    dynasty: '明制',
    category: '男子服饰',
    atlasImage: '/assets/images/home/atlas-yuanling-card.png',
    visualClass: 'yuanling-robe',
    slogan: '圆领、袍身、束带，是明代男子形象的重要符号。',
    shortIntro: '端正利落，常见于男子礼仪与正式场景。',
    tags: ['圆领', '束带', '袍服'],
    parts: [
      { name: '圆领', text: '圆形领口是最直观的识别点。' },
      { name: '束带', text: '腰间束带让袍身更挺括，也体现身份秩序。' }
    ],
    learnCards: ['圆领袍是明代男子重要服饰。', '圆领与束带是它的主要识别点。']
  },
  {
    id: 'xiapei',
    name: '霞帔',
    dynasty: '明制',
    category: '礼服',
    visualClass: 'xiapei-set',
    slogan: '礼服中的华彩之处，常与庄重身份和仪式场景相关。',
    shortIntro: '色彩华丽，仪式感强，适合做礼服知识入口。',
    tags: ['礼服', '仪式', '华彩'],
    parts: [
      { name: '帔身', text: '披挂于身前身后的装饰性服饰部件。' },
      { name: '纹样', text: '纹样与礼仪身份紧密相关，需要结合场景理解。' }
    ],
    learnCards: ['霞帔常出现在礼仪场景中。', '它的纹样和色彩具有身份意味。']
  },
  {
    id: 'bufu',
    name: '补服',
    dynasty: '明制',
    category: '官服',
    visualClass: 'bufu-robe',
    slogan: '胸背补子标识身份等级，是官服认知的关键。',
    shortIntro: '看懂补子，就能理解很多明代官服的身份信息。',
    tags: ['补子', '官服', '品级'],
    parts: [
      { name: '补子', text: '胸背方形纹样，用于显示官员品级与身份。' },
      { name: '袍身', text: '整体端正庄重，服务于礼制秩序。' }
    ],
    learnCards: ['补服通过补子显示身份。', '补子是认识官服等级的入口。']
  }
]

const getCostumeById = (id) => costumes.find((item) => item.id === id) || costumes[0]

module.exports = {
  costumes,
  getCostumeById
}
