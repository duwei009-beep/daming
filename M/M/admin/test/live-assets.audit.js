const fs = require('node:fs')
const path = require('node:path')

const projectRoot = path.resolve(__dirname, '..', '..')
const baseUrl = String(process.env.TEST_BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '')
const extensions = '(?:png|jpe?g|webp|gif|svg|ico|mp3|wav|aac|mp4|woff2?|ttf|otf)'
const assetPattern = new RegExp(`(?:https?://[^\\s"'<>]+|(?<![A-Za-z0-9_.-])/(?:assets|subpkg/assets|uploads)/[^\\s"'<>]+?\\.${extensions})(?:\\?[^\\s"'<>]*)?`, 'gi')
const ignoredFolders = new Set(['.git', 'node_modules'])

const walk = (folder) => {
  const files = []
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (ignoredFolders.has(entry.name)) continue
    const absolute = path.join(folder, entry.name)
    if (entry.isDirectory()) files.push(...walk(absolute))
    else if (['.js', '.json', '.wxml', '.wxss', '.html', '.css'].includes(path.extname(entry.name))) {
      files.push(absolute)
    }
  }
  return files
}

const discovered = new Set()
for (const file of walk(projectRoot)) {
  if (path.relative(projectRoot, file).replaceAll('\\', '/').startsWith('admin/test/')) continue
  const source = fs.readFileSync(file, 'utf8')
  for (const match of source.matchAll(assetPattern)) {
    let value = match[0].replace(/[),;]+$/, '')
    if (/^https?:\/\/(?:127\.0\.0\.1|localhost):\d+\//i.test(value)) {
      const localUrl = new URL(value)
      value = `${localUrl.pathname}${localUrl.search}`
    } else if (/^https?:\/\//i.test(value)) {
      continue
    }
    discovered.add(value)
  }
}

const queue = Array.from(discovered).sort()
const failures = []
let nextIndex = 0

const worker = async () => {
  while (nextIndex < queue.length) {
    const asset = queue[nextIndex]
    nextIndex += 1
    try {
      const response = await fetch(`${baseUrl}${asset}`)
      if (!response.ok) failures.push(`${response.status} ${asset}`)
      else await response.arrayBuffer()
    } catch (error) {
      failures.push(`ERR ${asset} :: ${error.message}`)
    }
  }
}

Promise.all(Array.from({ length: Math.min(10, queue.length || 1) }, worker))
  .then(() => {
    console.log(`Checked ${queue.length} local static asset URLs against ${baseUrl}`)
    if (failures.length) {
      console.error(`Missing or unreachable assets (${failures.length}):`)
      failures.forEach(item => console.error(`- ${item}`))
      process.exitCode = 1
      return
    }
    console.log('All referenced local static assets are reachable')
  })
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
