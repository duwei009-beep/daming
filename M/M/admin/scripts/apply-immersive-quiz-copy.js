const fs = require('fs')
const path = require('path')

const projectRoot = path.resolve(__dirname, '..', '..')
const adminConfigPath = path.join(projectRoot, 'admin', 'data', 'config.json')
const quizDataPath = path.join(projectRoot, 'data', 'quiz.js')

const immersivePrologueStyle = {
  top: 304,
  left: 112,
  width: 526,
  height: 112,
  fontSize: 24,
  lineHeight: 38,
  letterSpacing: 1,
  color: '#7B5638',
  ornamentColor: '#C69A59'
}

const immersiveQuestions = [
  {
    id: 'rebirth-place',
    title: '钟声惊醒，梦入大明，你第一眼身在何处？',
    titleLines: ['钟声惊醒，梦入大明，', '你第一眼身在何处？'],
    prologue: '陌生晨钟里醒来，窗外水声与马蹄交错。\n第一眼所见，正在写下你的出身。',
    tipText: '第一处落脚地，往往藏着你的出身、阶层与命运线索。',
    options: [
      '江南宅院 · 花影落书案',
      '书院县衙 · 纸墨尚未干',
      '朱墙宫阙 · 宫铃声未歇',
      '边镇市井 · 风沙伴灯火'
    ]
  },
  {
    id: 'first-clothing',
    title: '侍者捧来四套衣冠，你会先触碰哪一件？',
    titleLines: ['侍者捧来四套衣冠，', '你会先触碰哪一件？'],
    prologue: '漆盘轻放案前，四套衣冠静候你选择。\n伸手触碰的一瞬，门第与命数随之偏转。',
    tipText: '衣冠不只是装束，它会把你带向不同的身份秩序。',
    options: [
      '浅色襦裙 · 温软似春水',
      '儒巾长衫 · 墨香沾衣袖',
      '冠带官服 · 举止有章法',
      '冕服凤冠 · 金玉压天命'
    ]
  },
  {
    id: 'life-choice',
    title: '命簿翻到转折处，你会亲手写下什么？',
    titleLines: ['命簿翻到转折处，', '你会亲手写下什么？'],
    prologue: '命簿翻到空白处，朱砂笔落在你掌心。\n这一笔，会决定你此生走向何方。',
    tipText: '这一笔决定你更偏向家宅、仕途、军旅，还是市井百业。',
    options: [
      '安家守礼 · 照拂一门烟火',
      '读书求名 · 从寒窗到朝堂',
      '披甲守城 · 在边风中立名',
      '凭艺谋生 · 靠巧思闯出路'
    ]
  },
  {
    id: 'favorite-scene',
    title: '夜色里一盏灯引路，它照亮了哪里？',
    titleLines: ['夜色里一盏灯引路，', '它照亮了哪里？'],
    prologue: '暮色合拢，一盏灯替你照开前路。\n你走进哪里，命运便在哪里回声。',
    tipText: '你愿意停留的场景，会暴露你最熟悉的生活秩序。',
    options: [
      '花厅帘影 · 香炉微暖',
      '书房案前 · 砚墨新磨',
      '边关帐外 · 鼓角忽起',
      '宫宴乐台 · 衣袂生风'
    ]
  },
  {
    id: 'temperament',
    title: '初入人群，旁人会怎样记住你？',
    titleLines: ['初入人群，', '旁人会怎样记住你？'],
    prologue: '人群中有人抬眼，只一眼便记住了你。\n那份气质，是身份最早露出的线索。',
    tipText: '气质会影响最终身份的人设风格与稀有度倾向。',
    options: [
      '清雅温婉 · 不争也难忘',
      '端庄持重 · 镇得住场面',
      '英武果决 · 敢先一步行',
      '机敏灵巧 · 总有新办法'
    ]
  },
  {
    id: 'core-value',
    title: '若这一世只能守住一样，你最想守住什么？',
    titleLines: ['若这一世只能守住一样，', '你最想守住什么？'],
    prologue: '庭风吹过，命运只许你守住一样东西。\n你握紧什么，一生便朝哪里生长。',
    tipText: '你最看重的东西，会把命格推向家族、仕途、权责或自由。',
    options: [
      '一方家宅 · 门第与安稳',
      '一卷功名 · 名字入簿册',
      '一肩职责 · 担得起目光',
      '一身本事 · 日子自己照亮'
    ]
  },
  {
    id: 'garment-weight',
    title: '更衣镜前，衣冠有重量，哪一种最像你？',
    titleLines: ['更衣镜前，衣冠有重量，', '哪一种最像你？'],
    prologue: '铜镜微亮，衣冠一层层映在眼前。\n越郑重的衣裳，越藏着身份分量。',
    tipText: '衣冠分量对应日常、礼俗、官军与皇室礼制。',
    options: [
      '日常雅服 · 轻巧见气质',
      '礼俗冠服 · 大事才郑重',
      '官军束带 · 品级也是担当',
      '大典华章 · 万众瞩目时'
    ]
  },
  {
    id: 'final-destiny',
    title: '命盘最后一次转动，你看见怎样的归处？',
    titleLines: ['命盘最后一次转动，', '你看见怎样的归处？'],
    prologue: '命盘缓缓停下，金光自明字深处浮起。\n最后归处将显，你的大明命格即将成形。',
    tipText: '最后一题会收束你的命格方向，并影响最终身份落点。',
    options: [
      '江南一梦 · 花影水声起',
      '朝堂一笔 · 墨香入青云',
      '边关一骑 · 长风卷山河',
      '宫阙一命 · 天光照金瓦'
    ]
  }
]

const questionMap = new Map(immersiveQuestions.map(item => [item.id, item]))

const updateQuestions = questions => {
  if (!Array.isArray(questions)) return questions
  return questions.map(question => {
    const immersive = questionMap.get(question && question.id)
    if (!immersive) return question
    return {
      ...question,
      title: immersive.title,
      titleLines: immersive.titleLines,
      prologue: immersive.prologue,
      tipText: immersive.tipText,
      options: Array.isArray(question.options)
        ? question.options.map((option, index) => ({
          ...option,
          text: immersive.options[index] || option.text
        }))
        : question.options
    }
  })
}

const updateAdminConfig = () => {
  const config = JSON.parse(fs.readFileSync(adminConfigPath, 'utf8'))
  if (!config.quiz) config.quiz = {}
  if (!config.quiz.answerPage) config.quiz.answerPage = {}
  config.quiz.answerPage.prologueStyle = {
    ...(config.quiz.answerPage.prologueStyle || {}),
    ...immersivePrologueStyle
  }
  config.quiz.questions = updateQuestions(config.quiz.questions)
  fs.writeFileSync(adminConfigPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8')
}

const updateQuizFallback = () => {
  delete require.cache[require.resolve(quizDataPath)]
  const quizData = require(quizDataPath)
  const updatedQuestions = updateQuestions(quizData.questions)
  const source = fs.readFileSync(quizDataPath, 'utf8')
  const styleStart = source.indexOf('  prologueStyle: {')
  let sourceWithStyle = source
  if (styleStart >= 0) {
    const styleEnd = source.indexOf('  },', styleStart)
    if (styleEnd >= 0) {
      const styleBlock = `  prologueStyle: ${JSON.stringify(immersivePrologueStyle, null, 2)
        .split('\n')
        .map((line, index) => (index === 0 ? line : `  ${line}`))
        .join('\n')},`
      sourceWithStyle = `${source.slice(0, styleStart)}${styleBlock}${source.slice(styleEnd + 4)}`
    }
  }
  const start = sourceWithStyle.indexOf('const questions = ')
  const end = sourceWithStyle.indexOf('const resultPage = ')
  if (start < 0 || end < 0 || end <= start) {
    throw new Error('Unable to find questions block in data/quiz.js')
  }
  const nextSource = [
    sourceWithStyle.slice(0, start),
    `const questions = ${JSON.stringify(updatedQuestions, null, 2)}\n\n`,
    sourceWithStyle.slice(end)
  ].join('')
  fs.writeFileSync(quizDataPath, nextSource, 'utf8')
}

updateAdminConfig()
updateQuizFallback()

console.log(`Updated ${immersiveQuestions.length} immersive quiz questions.`)
