const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const { ConfigStore } = require('../server/store')
const { AnalyticsStore } = require('../server/analytics-store')

test('ConfigStore serializes concurrent updates without losing data', async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'ming-store-test-'))
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }))
  const store = new ConfigStore({
    dataFile: path.join(tempRoot, 'config.json'),
    publicBaseUrl: 'http://127.0.0.1:3000'
  })

  await store.ensure()
  await Promise.all(Array.from({ length: 25 }, () => store.update((draft) => {
    const analytics = (draft.adminManagement || {}).analytics || {}
    draft.adminManagement.analytics = {
      ...analytics,
      concurrencyCounter: Number(analytics.concurrencyCounter || 0) + 1
    }
    return draft
  })))

  const saved = await store.read()
  assert.equal(saved.adminManagement.analytics.concurrencyCounter, 25)
  assert.doesNotThrow(
    () => JSON.parse(require('node:fs').readFileSync(path.join(tempRoot, 'config.json'), 'utf8'))
  )
})

test('AnalyticsStore recovers after a failed queued write', async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'ming-analytics-test-'))
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }))
  const dataFile = path.join(tempRoot, 'analytics.json')
  const store = new AnalyticsStore({ dataFile })

  await fs.writeFile(dataFile, '{invalid-json', 'utf8')
  await assert.rejects(() => store.append({
    id: 'first',
    name: 'home_view',
    clientId: 'client-1'
  }))

  await fs.writeFile(dataFile, JSON.stringify({ version: 1, events: [] }), 'utf8')
  const result = await store.append({
    id: 'second',
    name: 'home_view',
    clientId: 'client-1'
  })
  assert.equal(result.accepted, 1)
})
