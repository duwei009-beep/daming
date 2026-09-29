const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const test = require('node:test')
const vm = require('node:vm')

const projectRoot = path.resolve(__dirname, '..', '..')
const ignoredFolders = new Set(['.git', 'node_modules', 'output'])

const walk = (folder, predicate) => {
  const files = []
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (ignoredFolders.has(entry.name)) continue
    const absolute = path.join(folder, entry.name)
    if (entry.isDirectory()) files.push(...walk(absolute, predicate))
    else if (!predicate || predicate(absolute)) files.push(absolute)
  }
  return files
}

const relative = file => path.relative(projectRoot, file).replaceAll('\\', '/')
const MINI_PROGRAM_MEDIA_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.mp3',
  '.wav',
  '.aac',
  '.m4a'
])
const MINI_PROGRAM_SOURCE_DIRS = [
  'pages',
  'subpkg',
  'components',
  'custom-tab-bar',
  'assets'
]
const MINI_PROGRAM_LOCAL_ONLY_DIRS = [
  'miniapp-platforms',
  'output',
  'tmp',
  'refs_yishan',
  '皮弁服批注版',
  '__pycache__'
]
const MINI_PROGRAM_LOCAL_ONLY_FILES = [
  '.codex_probe.js',
  'render_miangguan_comparison.ps1'
]

test('all JavaScript and JSON files are parseable', () => {
  const jsFiles = walk(projectRoot, file => (
    path.extname(file) === '.js'
    && path.basename(file) !== '.codex_probe.js'
  ))
  const failures = []
  for (const file of jsFiles) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
    if (result.status !== 0) failures.push(`${relative(file)}\n${result.stderr}`)
  }
  assert.deepEqual(failures, [])

  const jsonFiles = walk(projectRoot, file => path.extname(file) === '.json')
  for (const file of jsonFiles) {
    assert.doesNotThrow(
      () => JSON.parse(fs.readFileSync(file, 'utf8')),
      `Invalid JSON: ${relative(file)}`
    )
  }
})

test('admin question editor exposes editable identity score weights', () => {
  const markup = fs.readFileSync(
    path.join(projectRoot, 'admin', 'public', 'index.html'),
    'utf8'
  )
  const script = fs.readFileSync(
    path.join(projectRoot, 'admin', 'public', 'app.js'),
    'utf8'
  )
  const styles = fs.readFileSync(
    path.join(projectRoot, 'admin', 'public', 'styles.css'),
    'utf8'
  )

  assert.match(markup, /身份权重分/)
  assert.match(markup, /v-model(?:\.number)?="scoreRow\.score"/)
  assert.match(markup, /@click="addOptionIdentityScore\(option\)"/)
  assert.match(script, /buildIdentityScoresFromRows/)
  assert.match(script, /pickPrimaryIdentityFromScores/)
  assert.match(script, /identityScores/)
  assert.match(styles, /\.identity-score-editor/)
})

test('atlas management editor exposes front-end detail content fields', () => {
  const markup = fs.readFileSync(
    path.join(projectRoot, 'admin', 'public', 'index.html'),
    'utf8'
  )
  const script = fs.readFileSync(
    path.join(projectRoot, 'admin', 'public', 'app.js'),
    'utf8'
  )

  for (const expected of [
    '这里按小程序「服饰图鉴详情」页面顺序配置',
    '图鉴列表信息',
    '顶部主视觉',
    '基本信息',
    '谁穿？',
    '什么时候穿？',
    '组成',
    'activeAtlasDraft.heroImage',
    'activeAtlasDraft.basicInfo',
    'activeAtlasDraft.sceneText',
    'activeAtlasDraft.structureParts',
    '首页/图鉴页顶部文字',
    'config.atlas.brandSubtitle',
    '图鉴详情页通用视觉配置',
    'config.atlas.detailPageImages[field.key]'
  ]) {
    assert.ok(markup.includes(expected), `Atlas editor is missing: ${expected}`)
  }

  assert.ok(!markup.includes('详情配置'), 'Atlas list should not expose a duplicate detail config entry')
  assert.ok(!markup.includes('activeAtlasDraft.pageImages[field.key]'), 'Atlas item editor should not expose global detail visuals')
  assert.ok(!script.includes("label: '详情页'"), 'System settings should not expose a duplicate detail tab')

  for (const expected of [
    'normalizeDetailDraftPayload',
    'normalizeAtlasEditorDraft',
    'addAtlasBasicInfo',
    'addAtlasStructurePart'
  ]) {
    assert.ok(script.includes(expected), `Atlas editor script is missing: ${expected}`)
  }
})

test('atlas detail hero image defaults to filling the hero frame', () => {
  const markup = fs.readFileSync(
    path.join(projectRoot, 'subpkg', 'detail', 'detail.wxml'),
    'utf8'
  )
  const styles = fs.readFileSync(
    path.join(projectRoot, 'subpkg', 'detail', 'detail.wxss'),
    'utf8'
  )
  const pageScript = fs.readFileSync(
    path.join(projectRoot, 'subpkg', 'detail', 'detail.js'),
    'utf8'
  )
  const adminScript = fs.readFileSync(
    path.join(projectRoot, 'admin', 'public', 'app.js'),
    'utf8'
  )

  assert.match(markup, /class="hero-image"[\s\S]*mode="\{\{topSection\.imageMode\}\}"/)
  assert.match(pageScript, /imageMode: cleanText\(config\.imageMode\) \|\| 'aspectFill'/)
  assert.match(styles, /\.hero-image-wrap\s*\{[\s\S]*padding: 0;/)
  assert.match(styles, /\.hero-image\s*\{[\s\S]*object-fit: cover;/)
  assert.match(adminScript, /imageMode: 'aspectFill'/)
})

test('every admin image upload field has a size guide', () => {
  const markup = fs.readFileSync(
    path.join(projectRoot, 'admin', 'public', 'index.html'),
    'utf8'
  )
  const script = fs.readFileSync(
    path.join(projectRoot, 'admin', 'public', 'app.js'),
    'utf8'
  )
  const guideScript = fs.readFileSync(
    path.join(projectRoot, 'admin', 'public', 'image-upload-guides.js'),
    'utf8'
  )
  const context = { window: {} }
  vm.createContext(context)
  vm.runInContext(guideScript, context)
  const resolveGuide = context.window.resolveImageUploadGuide
  assert.equal(typeof resolveGuide, 'function')

  const normalAttr = (tag, name) => {
    const match = tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))
    return match && match[1]
  }
  const boundAttr = (tag, name) => {
    const match = tag.match(new RegExp(`:${name}="([^"]*)"`))
    return match && match[1]
  }
  const extractArrayLabels = (arrayName) => {
    const match = script.match(new RegExp(`${arrayName}:\\s*\\[([\\s\\S]*?)\\n\\s*\\]`, 'm'))
    if (!match) return []
    return Array.from(match[1].matchAll(/label:\s*'([^']+)'/g), item => item[1])
  }

  const uploads = []
  const uploadTags = Array.from(
    markup.matchAll(/<image-upload-field[\s\S]*?(?:><\/image-upload-field>|\/>)/g),
    match => match[0]
  )

  for (const tag of uploadTags) {
    const folder = normalAttr(tag, 'folder') || 'common'
    const directLabel = normalAttr(tag, 'label')
    const boundLabel = boundAttr(tag, 'label')
    const vForMatch = tag.match(/v-for="field in ([^"]+)"/)
    if (vForMatch) {
      for (const label of extractArrayLabels(vForMatch[1])) {
        uploads.push({ label, folder })
      }
    } else if (directLabel) {
      uploads.push({ label: directLabel, folder })
    } else if (boundLabel && boundLabel.includes("'展示图 '")) {
      uploads.push({ label: '展示图 1', folder })
    } else if (boundLabel && boundLabel.includes("'组成图片 '")) {
      uploads.push({ label: '组成图片 1', folder })
    } else if (boundLabel && boundLabel.includes("item.label + '图标'")) {
      uploads.push({ label: '功能图标', folder })
    } else {
      uploads.push({ label: '(无法识别标签)', folder })
    }
  }

  const uniqueUploads = Array.from(new Map(
    uploads.map(item => [`${item.folder}|${item.label}`, item])
  ).values())
  const missing = uniqueUploads
    .filter(item => !resolveGuide(item))
    .map(item => `${item.folder} -> ${item.label}`)
  assert.deepEqual(missing, [])
})

test('portable app font asset and every explicit WXSS font declaration are consistent', () => {
  const fontFile = path.join(
    projectRoot,
    'admin',
    'static',
    'fonts',
    'ming-wenkai-subset.woff'
  )
  const licenseFile = path.join(
    projectRoot,
    'admin',
    'static',
    'fonts',
    'OFL-LXGW-WenKai.txt'
  )
  assert.ok(fs.existsSync(fontFile), 'Missing hosted app font')
  assert.ok(fs.existsSync(licenseFile), 'Missing app font license')
  const font = fs.readFileSync(fontFile)
  assert.equal(font.subarray(0, 4).toString('ascii'), 'wOFF')
  assert.ok(font.length > 100000 && font.length < 2500000)

  const wxssFiles = walk(projectRoot, file => path.extname(file) === '.wxss')
  const inconsistent = []
  for (const file of wxssFiles) {
    const source = fs.readFileSync(file, 'utf8')
    for (const match of source.matchAll(/font-family:\s*([^;]+);/g)) {
      const family = match[1].trim()
      if (family !== 'inherit' && !family.startsWith('"MingWenKai"')) {
        inconsistent.push(`${relative(file)} -> ${family}`)
      }
    }
  }
  assert.deepEqual(inconsistent, [])
})

test('favorite button images are served through the static asset resolver', () => {
  const projectConfig = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'project.config.json'), 'utf8')
  )
  const ignoredFoldersInPackage = new Set(
    (((projectConfig.packOptions || {}).ignore) || [])
      .filter(item => item.type === 'folder')
      .map(item => String(item.value || '').replaceAll('\\', '/').replace(/\/+$/, ''))
  )
  const includedFiles = new Set(
    (((projectConfig.packOptions || {}).include) || [])
      .filter(item => item.type === 'file')
      .map(item => String(item.value || '').replaceAll('\\', '/').replace(/^\/+/, ''))
  )
  const source = fs.readFileSync(
    path.join(projectRoot, 'subpkg', 'favorites', 'favorites.js'),
    'utf8'
  )
  const assetPaths = Array.from(
    source.matchAll(/\b(?:cardFrame|removeButton|matchButton):\s*assetUrl\(['"]([^'"]+)['"]\)/g),
    match => match[1].replace(/^\/+/, '')
  )

  assert.equal(assetPaths.length, 3)
  for (const assetPath of assetPaths) {
    assert.ok(fs.existsSync(path.join(projectRoot, assetPath)), `Missing ${assetPath}`)
    assert.ok(!includedFiles.has(assetPath), `${assetPath} should be loaded from static assets instead of the package`)
    assert.ok(
      Array.from(ignoredFoldersInPackage).some(ignoredFolder => (
        assetPath === ignoredFolder || assetPath.startsWith(`${ignoredFolder}/`)
      )),
      `${assetPath} should be excluded from the package and served by the backend`
    )
  }

  const markup = fs.readFileSync(
    path.join(projectRoot, 'subpkg', 'favorites', 'favorites.wxml'),
    'utf8'
  )
  assert.match(
    markup,
    /class="match-button-image"[\s\S]*?style="width: 160rpx; height: 50rpx;"[\s\S]*?mode="aspectFit"/
  )
  assert.match(
    markup,
    /class="favorite-card-background"[\s\S]*?src="\{\{assets\.cardFrame\}\}"/
  )
})

test('mini-program main package stays below the WeChat code-quality limit', () => {
  const projectConfig = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'project.config.json'), 'utf8')
  )
  const ignoredPackageEntries = (((projectConfig.packOptions || {}).ignore) || [])
    .map(item => ({
      ...item,
      value: String(item.value || '').replaceAll('\\', '/').replace(/^\/+/, '').replace(/\/+$/, '')
    }))
  const ignoredFoldersInPackage = new Set(
    ignoredPackageEntries
      .filter(item => item.type === 'folder')
      .map(item => item.value)
  )
  const subPackageRoots = new Set(
    ((projectConfig.subPackages || []).map(item => (
      String(item.root || '').replaceAll('\\', '/').replace(/^\/+/, '').replace(/\/+$/, '')
    )))
  )
  const isIgnoredByPackOptions = (file) => {
    const rel = relative(file)
    return ignoredPackageEntries.some(item => {
      if (item.type === 'folder') return rel === item.value || rel.startsWith(`${item.value}/`)
      return item.type === 'file' && rel === item.value
    })
  }
  const isSubPackageFile = (file) => {
    const rel = relative(file)
    return Array.from(subPackageRoots).some(root => rel === root || rel.startsWith(`${root}/`))
  }

  assert.ok(ignoredFoldersInPackage.has('assets'), 'Root assets should be served by the backend, not bundled')
  assert.ok(ignoredFoldersInPackage.has('data'), 'Backend seed data should not be bundled into the mini-program')
  assert.ok(!fs.existsSync(path.join(projectRoot, 'services', 'login-config.js')), 'Subpackage-only login config service should not stay in the main package')
  assert.ok(fs.existsSync(path.join(projectRoot, 'subpkg', 'services', 'login-config.js')), 'Login config service should live inside the login subpackage')
  assert.ok(!fs.existsSync(path.join(projectRoot, 'services', 'legal-config.js')), 'Unused root services/legal-config.js should stay removed')

  const tabSource = fs.readFileSync(path.join(projectRoot, 'custom-tab-bar', 'index.js'), 'utf8')
  const tabMarkup = fs.readFileSync(path.join(projectRoot, 'custom-tab-bar', 'index.wxml'), 'utf8')
  assert.doesNotMatch(tabSource, /assetUrl\(/, 'Tab bar icons should be packaged locally to avoid online switching flicker')
  assert.match(tabSource, /\/custom-tab-bar\/assets\/tab-quiz\.png/)
  assert.match(tabSource, /\/custom-tab-bar\/assets\/tab-mine-selected\.png/)
  assert.match(tabMarkup, /tab-icon-default/)
  assert.match(tabMarkup, /tab-icon-active/)
  assert.doesNotMatch(tabMarkup, /selected === index \? item\.selectedIconPath : item\.iconPath/)

  for (const file of [
    'tab-quiz.png',
    'tab-quiz-selected.png',
    'tab-atlas.png',
    'tab-atlas-selected.png',
    'tab-mine.png',
    'tab-mine-selected.png'
  ]) {
    const absolute = path.join(projectRoot, 'custom-tab-bar', 'assets', file)
    assert.ok(fs.existsSync(absolute), `Missing packaged tab icon: ${file}`)
    assert.ok(fs.statSync(absolute).size <= 200 * 1024, `Packaged tab icon is too large: ${file}`)
  }

  const mainPackageFiles = walk(projectRoot).filter(file => (
    !isIgnoredByPackOptions(file)
    && !isSubPackageFile(file)
  ))
  const mainPackageBytes = mainPackageFiles.reduce((sum, file) => (
    sum + fs.statSync(file).size
  ), 0)
  const limit = 1.5 * 1024 * 1024

  assert.ok(
    mainPackageBytes < limit,
    `Estimated main package is ${(mainPackageBytes / 1024 / 1024).toFixed(2)}MB`
  )
})

test('mini-program image and audio resources stay below the WeChat code-quality limit', () => {
  const limit = 200 * 1024
  const oversized = MINI_PROGRAM_SOURCE_DIRS
    .map(folder => path.join(projectRoot, folder))
    .filter(folder => fs.existsSync(folder))
    .flatMap(folder => walk(folder, file => MINI_PROGRAM_MEDIA_EXTENSIONS.has(path.extname(file).toLowerCase())))
    .filter(file => fs.statSync(file).size > limit)
    .map(file => `${relative(file)} ${(fs.statSync(file).size / 1024).toFixed(1)}KB`)

  assert.deepEqual(oversized, [])
})

test('mini-program root keeps generated and reference files outside DevTools scan scope', () => {
  const projectConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'project.config.json'), 'utf8'))
  const packIgnore = new Set(
    (((projectConfig.packOptions || {}).ignore) || [])
      .map(item => String((item && item.value) || '').replaceAll('\\', '/').replace(/^\/+/, ''))
  )
  const leftovers = [
    ...MINI_PROGRAM_LOCAL_ONLY_DIRS
      .map(name => path.join(projectRoot, name))
      .filter(file => fs.existsSync(file))
      .map(file => relative(file))
      .filter(file => !packIgnore.has(file)),
    ...MINI_PROGRAM_LOCAL_ONLY_FILES
      .map(name => path.join(projectRoot, name))
      .filter(file => fs.existsSync(file))
      .map(file => relative(file))
      .filter(file => !packIgnore.has(file))
  ]

  assert.deepEqual(leftovers, [])
})

test('standalone platform packages keep remote assets and data out of DevTools uploads', () => {
  const remoteOnlyEntries = [
    'assets',
    'data',
    'subpkg/assets',
    'subpkg/beta-benefit/assets',
    'subpkg/feedback/assets',
    'subpkg/identity-gallery/assets',
    'subpkg/invite/assets'
  ]

  for (const platform of ['wechat', 'douyin']) {
    const platformRoot = path.join(projectRoot, 'miniapp-platforms', platform)
    const platformRelative = file => path.relative(platformRoot, file).replaceAll('\\', '/')
    const projectConfig = JSON.parse(fs.readFileSync(path.join(platformRoot, 'project.config.json'), 'utf8'))
    const ignoredPackageEntries = (((projectConfig.packOptions || {}).ignore) || [])
      .map(item => ({
        ...item,
        value: String((item && item.value) || '').replaceAll('\\', '/').replace(/^\/+|\/+$/g, '')
      }))
    const packIgnore = new Set(
      ignoredPackageEntries
        .filter(item => item.type === 'folder')
        .map(item => item.value)
    )
    const appConfig = JSON.parse(fs.readFileSync(path.join(platformRoot, 'app.json'), 'utf8'))
    assert.deepEqual(
      appConfig.preloadRule && appConfig.preloadRule['pages/quiz/quiz'],
      { network: 'all', packages: ['subpkg'] },
      `${platform} should preload the shared subpackage from the first screen`
    )
    const subPackageRoots = new Set(
      ((appConfig.subPackages || []).map(item => (
        String(item.root || '').replaceAll('\\', '/').replace(/^\/+|\/+$/g, '')
      )))
    )
    const isIgnoredByPackOptions = (file) => {
      const rel = platformRelative(file)
      return ignoredPackageEntries.some(item => {
        if (item.type === 'folder') return rel === item.value || rel.startsWith(`${item.value}/`)
        return item.type === 'file' && rel === item.value
      })
    }
    const isSubPackageFile = (file) => {
      const rel = platformRelative(file)
      return Array.from(subPackageRoots).some(root => rel === root || rel.startsWith(`${root}/`))
    }

    for (const entry of remoteOnlyEntries) {
      assert.equal(packIgnore.has(entry), true, `${platform} package should ignore ${entry}`)
      const intentionallyRemoved = platform === 'douyin' && entry === 'subpkg/beta-benefit/assets'
      if (!intentionallyRemoved) {
        assert.ok(fs.existsSync(path.join(platformRoot, entry)), `${platform} package missing source copy ${entry}`)
      }
    }

    const includedFiles = walk(platformRoot).filter(file => !isIgnoredByPackOptions(file))
    const includedMediaBytes = includedFiles
      .filter(file => MINI_PROGRAM_MEDIA_EXTENSIONS.has(path.extname(file).toLowerCase()))
      .reduce((sum, file) => sum + fs.statSync(file).size, 0)
    const mainPackageBytes = includedFiles
      .filter(file => !isSubPackageFile(file))
      .reduce((sum, file) => sum + fs.statSync(file).size, 0)

    assert.ok(
      includedMediaBytes < 200 * 1024,
      `${platform} included media is ${(includedMediaBytes / 1024).toFixed(1)}KB`
    )
    assert.ok(
      mainPackageBytes < 1.5 * 1024 * 1024,
      `${platform} estimated main package is ${(mainPackageBytes / 1024 / 1024).toFixed(2)}MB`
    )

    const directDataRequires = walk(platformRoot, file => (
      path.extname(file) === '.js'
      && !platformRelative(file).startsWith('utils/local-data.js')
    ))
      .filter(file => /(?:\.\.\/data|\.\.\\data)/.test(fs.readFileSync(file, 'utf8')))
      .map(file => platformRelative(file))

    assert.deepEqual(directDataRequires, [])

    const runtimeEnv = fs.readFileSync(path.join(platformRoot, 'utils', 'runtime-env.js'), 'utf8')
    assert.match(runtimeEnv, /const LOCAL_SERVER_BASE = 'https:\/\/dm\.hanguanrj\.cn'/)
  }
})

test('platform packages can initialize when optional local data is excluded', () => {
  for (const platform of ['wechat', 'douyin']) {
    const platformRoot = path.join(projectRoot, 'miniapp-platforms', platform)
    const projectConfig = JSON.parse(fs.readFileSync(path.join(platformRoot, 'project.config.json'), 'utf8'))
    const packIgnore = new Set(
      (((projectConfig.packOptions || {}).ignore) || [])
        .map(item => String((item && item.value) || '').replaceAll('\\', '/').replace(/^\/+|\/+$/g, ''))
    )

    for (const entry of ['assets', 'data']) {
      assert.equal(packIgnore.has(entry), true, `${platform} package should ignore ${entry}`)
    }

    const localDataSource = fs.readFileSync(path.join(platformRoot, 'utils', 'local-data.js'), 'utf8')
    assert.match(localDataSource, /try \{/)
    assert.match(localDataSource, /fallbackQuizData/)
    if (platform === 'douyin') {
      assert.match(localDataSource, /require\('\.\/douyin-quiz-fallback'\)/)
      const fallbackPath = path.join(platformRoot, 'utils', 'douyin-quiz-fallback.js')
      delete require.cache[require.resolve(fallbackPath)]
      const fallbackQuiz = require(fallbackPath)
      assert.equal(fallbackQuiz.questions.length, 8)
      assert.ok(fallbackQuiz.identityCards.length >= 8)
    } else {
      assert.match(localDataSource, /require\('\.\.\/data\/quiz'\)/)
    }
  }
})

test('douyin platform package uses native tabBar icons', () => {
  const platformRoot = path.join(projectRoot, 'miniapp-platforms', 'douyin')
  const appConfig = JSON.parse(fs.readFileSync(path.join(platformRoot, 'app.json'), 'utf8'))
  assert.equal(Object.prototype.hasOwnProperty.call(appConfig.tabBar || {}, 'custom'), false)

  const expectedIcons = {
    'pages/quiz/quiz': ['custom-tab-bar/assets/tab-quiz.png', 'custom-tab-bar/assets/tab-quiz-selected.png'],
    'pages/atlas/atlas': ['custom-tab-bar/assets/tab-atlas.png', 'custom-tab-bar/assets/tab-atlas-selected.png'],
    'pages/mine/mine': ['custom-tab-bar/assets/tab-mine.png', 'custom-tab-bar/assets/tab-mine-selected.png']
  }

  for (const item of ((appConfig.tabBar || {}).list || [])) {
    const expected = expectedIcons[item.pagePath]
    assert.ok(expected, `Unexpected Douyin tab page: ${item.pagePath}`)
    assert.equal(item.iconPath, expected[0])
    assert.equal(item.selectedIconPath, expected[1])
    for (const icon of expected) {
      const absolute = path.join(platformRoot, icon)
      assert.ok(fs.existsSync(absolute), `Missing Douyin tab icon: ${icon}`)
      assert.ok(fs.statSync(absolute).size <= 200 * 1024, `Douyin tab icon is too large: ${icon}`)
    }
  }
})

test('douyin platform package uses standard navigation layout compatibility', () => {
  const platformRoot = path.join(projectRoot, 'miniapp-platforms', 'douyin')
  const appConfig = JSON.parse(fs.readFileSync(path.join(platformRoot, 'app.json'), 'utf8'))
  const registeredPages = (appConfig.subPackages || []).flatMap(pkg => (
    (pkg.pages || []).map(page => `${pkg.root}/${page}`)
  ))
  assert.equal(registeredPages.includes('subpkg/beta-benefit/beta-benefit'), false)
  assert.equal(registeredPages.includes('subpkg/reward-claim/reward-claim'), false)
  assert.equal(Object.hasOwn(appConfig.usingComponents || {}, 'reward-claim-popup'), false)
  assert.equal(fs.existsSync(path.join(platformRoot, 'subpkg', 'beta-benefit')), false)
  assert.equal(fs.existsSync(path.join(platformRoot, 'subpkg', 'reward-claim')), false)
  assert.equal(fs.existsSync(path.join(platformRoot, 'components', 'reward-claim-popup')), false)

  const pageConfigFiles = walk(platformRoot, file => (
    path.extname(file) === '.json'
    && !['app.json', 'project.config.json'].includes(path.basename(file))
  ))
  const customNavigationPages = pageConfigFiles
    .filter(file => JSON.parse(fs.readFileSync(file, 'utf8')).navigationStyle === 'custom')
    .map(file => path.relative(platformRoot, file).replaceAll('\\', '/'))

  assert.deepEqual(customNavigationPages, [])

  const mineConfig = JSON.parse(fs.readFileSync(path.join(platformRoot, 'pages', 'mine', 'mine.json'), 'utf8'))
  const feedbackConfig = JSON.parse(fs.readFileSync(path.join(platformRoot, 'subpkg', 'feedback', 'feedback.json'), 'utf8'))
  assert.equal(mineConfig.navigationBarTitleText, '个人中心')
  assert.equal(feedbackConfig.navigationBarTitleText, '意见反馈')

  const layoutSource = fs.readFileSync(path.join(platformRoot, 'utils', 'layout.js'), 'utf8')
  assert.match(layoutSource, /USE_DOUYIN_STANDARD_NAVIGATION = true/)
  assert.match(layoutSource, /statusBarHeight: 0/)
  assert.match(layoutSource, /navigationHeight: 0/)
  assert.match(layoutSource, /navHeight: 0/)
  assert.match(layoutSource, /safeBottomRpx/)
  assert.match(layoutSource, /tabPageBottomReserveRpx/)
  assert.match(layoutSource, /flowBottomReserveRpx/)

  const quizMarkup = fs.readFileSync(path.join(platformRoot, 'pages', 'quiz', 'quiz.ttml'), 'utf8')
  assert.match(quizMarkup, /<scroll-view tt:else class="quiz-flow-scroll"/)
  assert.match(quizMarkup, /class="quiz-landing-bg"[^>]*mode="widthFix"/)
  assert.doesNotMatch(quizMarkup, /beta-benefit-float/)
  const rewardPopupMarkup = walk(platformRoot, file => path.extname(file) === '.ttml')
    .filter(file => /<reward-claim-popup\b/.test(fs.readFileSync(file, 'utf8')))
    .map(file => path.relative(platformRoot, file).replaceAll('\\', '/'))
  assert.deepEqual(rewardPopupMarkup, [])
  const quizSource = fs.readFileSync(path.join(platformRoot, 'pages', 'quiz', 'quiz.js'), 'utf8')
  assert.match(quizSource, /showBetaBenefitFloat: false/)
  assert.doesNotMatch(quizSource, /betaBenefitFloat/)
  assert.doesNotMatch(quizSource, /tt\.navigateTo\(\{ url: '\/subpkg\/beta-benefit\/beta-benefit'/)
  const quizStyle = fs.readFileSync(path.join(platformRoot, 'pages', 'quiz', 'quiz.ttss'), 'utf8')
  assert.doesNotMatch(quizStyle, /beta-benefit-float/)
  assert.doesNotMatch(quizStyle, /- 96rpx - var\(--safe-bottom/)
  assert.match(quizStyle, /\.quiz-flow-scroll/)
  assert.match(quizStyle, /var\(--flow-bottom-reserve-rpx, 172rpx\)/)
  assert.match(quizStyle, /\.quiz-flow \{[\s\S]*?overflow: visible;/)
  assert.match(quizStyle, /\.quiz-page\.is-landing \.quiz-landing-bg \{[\s\S]*?top: -40rpx;[\s\S]*?height: auto;/)

  const douyinLoginSource = fs.readFileSync(path.join(platformRoot, 'subpkg', 'login', 'login.js'), 'utf8')
  assert.match(douyinLoginSource, /login-douyin-button\.png/)
  assert.doesNotMatch(douyinLoginSource, /pageImages\.buttonImage \|\| config\.buttonImage/)
  const douyinLoginMarkup = fs.readFileSync(path.join(platformRoot, 'subpkg', 'login', 'login.ttml'), 'utf8')
  assert.match(
    douyinLoginMarkup,
    /<button[\s\S]*?open-type="getPhoneNumber"[\s\S]*?<image class="phone-login-button-image"/
  )
  assert.doesNotMatch(
    douyinLoginMarkup,
    /<view class="phone-login-action">\s*<image class="phone-login-button-image"/
  )
  const douyinLoginStyle = fs.readFileSync(path.join(platformRoot, 'subpkg', 'login', 'login.ttss'), 'utf8')
  assert.match(douyinLoginStyle, /\.phone-login-button \{[\s\S]*?opacity: 1;/)
  assert.doesNotMatch(douyinLoginStyle, /\.phone-login-button \{[\s\S]*?opacity: 0\.01;/)
  const douyinLoginButton = path.join(
    projectRoot,
    'admin',
    'static',
    'assets',
    'images',
    'login',
    'login-douyin-button.png'
  )
  assert.ok(fs.existsSync(douyinLoginButton))
  assert.ok(fs.statSync(douyinLoginButton).size <= 200 * 1024)

  const posterSource = fs.readFileSync(
    path.join(platformRoot, 'subpkg', 'components', 'identity-poster-popup', 'identity-poster-popup.js'),
    'utf8'
  )
  assert.doesNotMatch(posterSource, /\btt\.authorize\b/)
  assert.match(posterSource, /savePosterToAlbum\(tempFilePath\)/)
  assert.match(posterSource, /authSetting\['scope\.album'\]/)

  const authSource = fs.readFileSync(path.join(platformRoot, 'services', 'auth.js'), 'utf8')
  assert.match(authSource, /const getDouyinUserProfile =/)
  assert.match(authSource, /tt\.getUserProfile\(\{/)
  assert.match(authSource, /userInfo\.nickName/)
  assert.match(authSource, /avatarUrl: avatar/)
  assert.match(authSource, /const syncDouyinUserProfile = async/)

  const loginSource = fs.readFileSync(path.join(platformRoot, 'subpkg', 'login', 'login.js'), 'utf8')
  assert.match(loginSource, /const profileRequest = getDouyinUserProfile\(\{ force: true \}\)/)
  assert.doesNotMatch(loginSource, /await profileRequest/)
  assert.match(loginSource, /\.then\(profile => syncDouyinUserProfile\(profile\)\)/)
  assert.match(loginSource, /privacy permission is not authorized/)

  const tabPageStyles = [
    path.join(platformRoot, 'pages', 'atlas', 'atlas.ttss'),
    path.join(platformRoot, 'pages', 'mine', 'mine.ttss')
  ]
  for (const styleFile of tabPageStyles) {
    const styleSource = fs.readFileSync(styleFile, 'utf8')
    assert.match(styleSource, /--tab-page-bottom-reserve-rpx/)
  }

  const legacySafeBottomStyles = walk(platformRoot, file => (
    path.extname(file) === '.ttss'
    && /var\(--safe-bottom, 0px\)/.test(fs.readFileSync(file, 'utf8'))
  ))
  assert.deepEqual(
    legacySafeBottomStyles.map(file => path.relative(platformRoot, file).replaceAll('\\', '/')),
    []
  )
  const legacySafeAreaStyles = walk(platformRoot, file => (
    path.extname(file) === '.ttss'
    && /safe-area-inset-bottom|constant\(safe-area|env\(safe-area/.test(fs.readFileSync(file, 'utf8'))
  ))
  assert.deepEqual(
    legacySafeAreaStyles.map(file => path.relative(platformRoot, file).replaceAll('\\', '/')),
    []
  )

  const globalStyle = fs.readFileSync(path.join(platformRoot, 'app.ttss'), 'utf8')
  for (const selector of ['.mine-nav', '.feedback-nav', '.reveal-navigation', '.result-back', '.login-back']) {
    assert.match(globalStyle, new RegExp(selector.replace('.', '\\.')))
  }
})

test('douyin user profile adapter maps authorized nickname and avatar', async () => {
  const authPath = path.join(projectRoot, 'miniapp-platforms', 'douyin', 'services', 'auth.js')
  const originalTt = global.tt
  const originalGetApp = global.getApp
  let requestOptions

  global.getApp = () => ({
    globalData: {
      staticAssetBase: 'https://cdn.hanguanrj.cn/uploads/static'
    }
  })
  global.tt = {
    getStorageSync: () => '',
    setStorageSync: () => {},
    removeStorageSync: () => {},
    getUserProfile(options) {
      requestOptions = options
      options.success({
        userInfo: {
          nickName: '抖音测试用户',
          avatarUrl: 'https://example.com/douyin-avatar.png'
        }
      })
    }
  }

  delete require.cache[require.resolve(authPath)]
  try {
    const { getDouyinUserProfile } = require(authPath)
    const profile = await getDouyinUserProfile()
    assert.equal(requestOptions.force, true)
    assert.equal(profile.name, '抖音测试用户')
    assert.equal(profile.nickname, '抖音测试用户')
    assert.equal(profile.avatar, 'https://example.com/douyin-avatar.png')
    assert.equal(profile.avatarUrl, 'https://example.com/douyin-avatar.png')
  } finally {
    delete require.cache[require.resolve(authPath)]
    global.tt = originalTt
    global.getApp = originalGetApp
  }
})

test('every registered mini-program page has a complete file set', () => {
  const appConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'app.json'), 'utf8'))
  const pagePaths = [
    ...(appConfig.pages || []),
    ...(appConfig.subPackages || []).flatMap(pkg => (
      (pkg.pages || []).map(page => `${pkg.root}/${page}`)
    ))
  ]
  const unique = new Set(pagePaths)
  assert.equal(unique.size, pagePaths.length, 'app.json contains duplicate page paths')

  for (const pagePath of pagePaths) {
    for (const extension of ['.js', '.json', '.wxml', '.wxss']) {
      assert.ok(
        fs.existsSync(path.join(projectRoot, `${pagePath}${extension}`)),
        `Missing ${pagePath}${extension}`
      )
    }
  }

  for (const item of ((appConfig.tabBar || {}).list || [])) {
    assert.ok(unique.has(item.pagePath), `Tab page is not registered: ${item.pagePath}`)
  }
})

test('custom navigation pages expose a visible back action', () => {
  const appConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'app.json'), 'utf8'))
  const tabPages = new Set(((appConfig.tabBar || {}).list || []).map(item => item.pagePath))
  const pagePaths = [
    ...(appConfig.pages || []),
    ...(appConfig.subPackages || []).flatMap(pkg => (
      (pkg.pages || []).map(page => `${pkg.root}/${page}`)
    ))
  ]
  const missing = []

  for (const pagePath of pagePaths) {
    if (tabPages.has(pagePath)) continue
    const config = JSON.parse(
      fs.readFileSync(path.join(projectRoot, `${pagePath}.json`), 'utf8')
    )
    if (config.navigationStyle !== 'custom') continue
    const markup = fs.readFileSync(path.join(projectRoot, `${pagePath}.wxml`), 'utf8')
    if (!/\b(?:bind|catch)tap="(?:goBack|[A-Za-z_$][\w$]*Back)"/.test(markup)) {
      missing.push(pagePath)
    }
  }

  const quizMarkup = fs.readFileSync(path.join(projectRoot, 'pages/quiz/quiz.wxml'), 'utf8')
  if (!/class="quiz-flow-back"[\s\S]*?bindtap="returnQuizHome"/.test(quizMarkup)) {
    missing.push('pages/quiz/quiz#flow')
  }

  assert.deepEqual(missing, [])
})

test('relative CommonJS imports resolve to files', () => {
  const jsFiles = walk(projectRoot, file => (
    path.extname(file) === '.js'
    && !relative(file).startsWith('admin/public/')
  ))
  const unresolved = []
  const requirePattern = /require\(\s*['"](\.[^'"]+)['"]\s*\)/g

  for (const file of jsFiles) {
    const source = fs.readFileSync(file, 'utf8')
    for (const match of source.matchAll(requirePattern)) {
      const target = path.resolve(path.dirname(file), match[1])
      if (
        !fs.existsSync(target)
        && !fs.existsSync(`${target}.js`)
        && !fs.existsSync(path.join(target, 'index.js'))
        && !fs.existsSync(`${target}.json`)
      ) {
        unresolved.push(`${relative(file)} -> ${match[1]}`)
      }
    }
  }
  assert.deepEqual(unresolved, [])
})

test('WXML event handlers exist in their page or component JavaScript', () => {
  const wxmlFiles = walk(projectRoot, file => path.extname(file) === '.wxml')
  const missing = []
  const bindingPattern = /\b(?:bind|catch)(?::|-)?[a-z-]+\s*=\s*"([A-Za-z_$][\w$]*)"/g

  for (const wxmlFile of wxmlFiles) {
    const jsFile = wxmlFile.replace(/\.wxml$/, '.js')
    if (!fs.existsSync(jsFile)) continue
    const markup = fs.readFileSync(wxmlFile, 'utf8')
    const source = fs.readFileSync(jsFile, 'utf8')
    const handlers = new Set(Array.from(markup.matchAll(bindingPattern), match => match[1]))

    for (const handler of handlers) {
      const methodPattern = new RegExp(`(?:^|[,{\\n]\\s*)(?:async\\s+)?${handler}\\s*\\(`, 'm')
      const propertyPattern = new RegExp(`\\b${handler}\\s*:\\s*(?:function\\b|[A-Za-z_$][\\w$]*\\s*=>)`)
      if (!methodPattern.test(source) && !propertyPattern.test(source)) {
        missing.push(`${relative(wxmlFile)} -> ${handler}`)
      }
    }
  }
  assert.deepEqual(missing, [])
})

test('hard-coded mini-program navigation targets are registered', () => {
  const appConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'app.json'), 'utf8'))
  const registered = new Set([
    ...(appConfig.pages || []),
    ...(appConfig.subPackages || []).flatMap(pkg => (
      (pkg.pages || []).map(page => `${pkg.root}/${page}`)
    ))
  ].map(item => `/${item}`))
  const jsFiles = walk(projectRoot, file => (
    path.extname(file) === '.js'
    && !relative(file).startsWith('admin/')
  ))
  const missing = []
  const routePattern = /(?:url|path)\s*:\s*['"]((?:\/pages|\/subpkg)\/[^'"?]+)(?:\?[^'"]*)?['"]/g

  for (const file of jsFiles) {
    const source = fs.readFileSync(file, 'utf8')
    for (const match of source.matchAll(routePattern)) {
      if (!registered.has(match[1])) missing.push(`${relative(file)} -> ${match[1]}`)
    }
  }
  assert.deepEqual(missing, [])
})

test('declared custom components resolve to complete component files', () => {
  const jsonFiles = walk(projectRoot, file => path.extname(file) === '.json')
  const missing = []

  for (const jsonFile of jsonFiles) {
    const config = JSON.parse(fs.readFileSync(jsonFile, 'utf8'))
    for (const componentPath of Object.values(config.usingComponents || {})) {
      if (!componentPath || componentPath.startsWith('plugin://')) continue
      const componentBase = componentPath.startsWith('/')
        ? path.join(projectRoot, componentPath)
        : path.resolve(path.dirname(jsonFile), componentPath)
      for (const extension of ['.js', '.json', '.wxml', '.wxss']) {
        if (!fs.existsSync(`${componentBase}${extension}`)) {
          missing.push(`${relative(jsonFile)} -> ${componentPath}${extension}`)
        }
      }
    }
  }
  assert.deepEqual(missing, [])
})
