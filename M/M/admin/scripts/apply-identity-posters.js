const fs = require('fs')
const path = require('path')

const projectRoot = path.resolve(__dirname, '..', '..')
const configPath = path.resolve(projectRoot, 'admin', 'data', 'config.json')
const sourceDir = path.resolve(projectRoot, 'output', 'imagegen', 'ming-identity-posters-750x1017-v2-text-clear')
const uploadRoot = path.resolve(projectRoot, '..', 'admin_uploads')
const targetDir = path.resolve(uploadRoot, 'quiz', 'identities', 'posters')
const publicFolder = '/uploads/quiz/identities/posters'

const identityTypeByTitle = {
  '江南士族小姐': 'jiangnan_shizu_xiaojie',
  '江南闺秀': 'jiangnan_guixiu',
  '商户娘子': 'shanghu_niangzi',
  '士人妻室': 'shiren_qishi',
  '江南士人': 'jiangnan_shiren',
  '书院士子': 'shuyuan_shizi',
  '府学生员': 'fuxue_shengyuan',
  '县衙吏员': 'xianya_liyuan',
  '市井商户': 'shijing_shanghu',
  '匠户子弟': 'jianghu_zidi',
  '地方知县': 'difang_zhixian',
  '卫所军户': 'weisuo_junhu',
  '边镇军士': 'bianzhen_junshi',
  '府中书童': 'fuzhong_shutong',
  '内宅侍婢': 'neizhai_shibi',
  '礼俗见证者': 'lisu_jianzhengzhe',
  '诰命夫人': 'gaoming_furen',
  '官宦夫人': 'guanhuan_furen',
  '翰林文官': 'hanlin_wenguan',
  '武官将领': 'wuguan_jiangling',
  '宫廷女官': 'gongting_nuguan',
  '尚服局宫人': 'shangfuju_gongren',
  '京营校尉': 'jingying_xiaowei',
  '教坊乐工': 'jiaofang_yuegong',
  '大明天子': 'daming_tianzi',
  '中宫皇后': 'zhonggong_huanghou',
  '东宫皇太子': 'donggong_huangtaizi',
  '大明公主': 'daming_gongzhu'
}

const extractTitle = filename => {
  const match = filename.match(/^\d+_(.+?)_身份海报_/)
  return match ? match[1] : ''
}

if (!fs.existsSync(sourceDir)) {
  throw new Error(`Source poster folder does not exist: ${sourceDir}`)
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'))
const files = fs.readdirSync(sourceDir)
  .filter(name => /^\d+_.+_身份海报_.*\.png$/i.test(name))
  .sort((a, b) => a.localeCompare(b, 'zh-CN'))

fs.mkdirSync(targetDir, { recursive: true })

const posterPathByTitle = {}
const copied = []

for (const file of files) {
  const title = extractTitle(file)
  const type = identityTypeByTitle[title]
  if (!type) continue

  const sourcePath = path.join(sourceDir, file)
  const targetName = `${type}.png`
  const targetPath = path.join(targetDir, targetName)
  fs.copyFileSync(sourcePath, targetPath)
  posterPathByTitle[title] = `${publicFolder}/${targetName}`
  copied.push({ title, type, path: posterPathByTitle[title] })
}

let cardUpdates = 0
for (const card of config.quiz.identityCards || []) {
  const posterPath = posterPathByTitle[card.title]
  if (!posterPath) continue
  card.posterImage = posterPath
  cardUpdates += 1
}

let profileUpdates = 0
for (const profile of Object.values((config.results && config.results.profiles) || {})) {
  const title = profile.title || profile.name || (profile.result && profile.result.title)
  const posterPath = posterPathByTitle[title]
  if (!posterPath) continue
  profile.result = profile.result || {}
  profile.result.poster = profile.result.poster || {}
  profile.result.poster.identityImage = posterPath
  profile.posterImage = posterPath
  profileUpdates += 1
}

fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8')

const missing = Object.keys(identityTypeByTitle).filter(title => !posterPathByTitle[title])
console.log(JSON.stringify({
  copied: copied.length,
  cardUpdates,
  profileUpdates,
  missing
}, null, 2))
