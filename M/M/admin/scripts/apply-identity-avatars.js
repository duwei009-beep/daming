const fs = require('fs')
const path = require('path')

const projectRoot = path.resolve(__dirname, '..', '..')
const configPath = path.resolve(projectRoot, 'admin', 'data', 'config.json')
const sourceDir = path.resolve(projectRoot, 'output', 'imagegen', 'ming-identity-avatars-512x512-sharp-no-ring')
const uploadRoot = path.resolve(projectRoot, '..', 'admin_uploads')
const targetDir = path.resolve(uploadRoot, 'quiz', 'identities', 'avatars')
const publicFolder = '/uploads/quiz/identities/avatars'

const extractTitle = filename => {
  const match = filename.match(/^\d+_(.+?)_清晰头像_无圆环_512x512\.png$/i)
  return match ? match[1] : ''
}

if (!fs.existsSync(sourceDir)) {
  throw new Error(`Source avatar folder does not exist: ${sourceDir}`)
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'))
const identityCards = (config.quiz && Array.isArray(config.quiz.identityCards))
  ? config.quiz.identityCards
  : []
const typeByTitle = new Map(identityCards.map(card => [card.title, card.type]))

const files = fs.readdirSync(sourceDir)
  .filter(name => /^\d+_.+_清晰头像_无圆环_512x512\.png$/i.test(name))
  .sort((a, b) => a.localeCompare(b, 'zh-CN'))

fs.mkdirSync(targetDir, { recursive: true })

const avatarPathByTitle = {}
const copied = []
const skipped = []

for (const file of files) {
  const title = extractTitle(file)
  const type = typeByTitle.get(title)
  if (!type) {
    skipped.push(file)
    continue
  }

  const sourcePath = path.join(sourceDir, file)
  const targetName = `${type}.png`
  const targetPath = path.join(targetDir, targetName)
  fs.copyFileSync(sourcePath, targetPath)
  avatarPathByTitle[title] = `${publicFolder}/${targetName}`
  copied.push({ title, type, path: avatarPathByTitle[title] })
}

let cardUpdates = 0
for (const card of identityCards) {
  const avatarPath = avatarPathByTitle[card.title]
  if (!avatarPath) continue
  card.image = avatarPath
  cardUpdates += 1
}

let profileUpdates = 0
const profiles = (config.results && config.results.profiles) || {}
for (const [type, profile] of Object.entries(profiles)) {
  const card = identityCards.find(item => item.type === type)
  if (!card) continue
  const title = card.title
  const avatarPath = avatarPathByTitle[title]
  if (!avatarPath) continue
  profile.image = avatarPath
  profileUpdates += 1
}

fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8')

const missing = identityCards
  .map(card => card.title)
  .filter(title => !avatarPathByTitle[title])

console.log(JSON.stringify({
  sourceDir,
  targetDir,
  copied: copied.length,
  cardUpdates,
  profileUpdates,
  missing,
  skipped
}, null, 2))
