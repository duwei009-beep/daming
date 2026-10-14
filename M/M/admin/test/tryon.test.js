const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { TryOnService, resolveGarment } = require('../server/tryon-service')
const { createTryOnProvider } = require('../server/tryon-provider')

const setup = async (t, overrides = {}) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ming-tryon-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  const objects = new Map()
  const storage = {
    enabled: true,
    put: async (key, body) => { objects.set(key, body) },
    remove: async key => { objects.delete(key) },
    sign: async key => `https://private.cos.example/${key}?signature=temporary`
  }
  const service = new TryOnService({
    cos: { prefix: 'ming' }, storage, dataFile: path.join(root, 'jobs.json'),
    prepareImage: async bytes => bytes,
    provider: { enabled: true, generate: async () => Buffer.from('result') },
    ...overrides
  })
  const create = options => service.create({
    owner: 'wechat:verified-user', costumeId: 'test', consent: true,
    bytes: Buffer.from('photo'), garment: { clothesUrl: 'https://cdn.example/garment.jpg', clothesType: 'Dress' },
    ...options
  })
  return { service, storage, objects, create }
}

const waitFinished = async service => {
  for (let i = 0; i < 100; i += 1) {
    if (!service.running) return
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  throw new Error('try-on task did not finish')
}

test('try-on stays disabled without explicitly enabled provider credentials', () => {
  assert.equal(createTryOnProvider({ COS_SECRET_ID: 'id', COS_SECRET_KEY: 'key' }).enabled, false)
  assert.equal(createTryOnProvider({ TRYON_ENABLED: 'true' }).enabled, false)
})

test('try-on only accepts configured COS garment URLs and supported categories', () => {
  const config = { details: { test: { tryOn: { enabled: true, image: '/uploads/tryon/a.jpg', clothesType: 'Dress' } } } }
  assert.equal(resolveGarment(config, 'test', 'https://cdn.example').clothesUrl, 'https://cdn.example/uploads/tryon/a.jpg')
  config.details.test.tryOn.image = 'https://127.0.0.1/private'
  assert.equal(resolveGarment(config, 'test', 'https://cdn.example'), null)
  config.details.test.tryOn.image = 'https://cdn.example/not-uploads/private'
  assert.equal(resolveGarment(config, 'test', 'https://cdn.example'), null)
})

test('try-on requires consent, ownership and an available service before storing photos', async t => {
  const { service, objects, create } = await setup(t)
  await assert.rejects(create({ consent: false }), /授权/)
  await assert.rejects(create({ owner: '' }), /登录/)
  await assert.rejects(create({ bytes: Buffer.alloc(5 * 1024 * 1024 + 1) }), /5MB/)
  service.provider.enabled = false
  await assert.rejects(create({}), /准备中/)
  assert.equal(objects.size, 0)
})

test('try-on returns a private result, rejects other tokens and removes originals and results', async t => {
  const { service, create, objects } = await setup(t)
  const job = await create({})
  await waitFinished(service)
  const result = await service.get(job.id, job.token)
  assert.equal(result.status, 'succeeded')
  assert.match(result.resultUrl, /signature=temporary/)
  assert.equal([...objects.keys()].some(key => key.endsWith('input.jpg')), false)
  await assert.rejects(service.get(job.id, 'wrong-token'), /不存在/)
  assert.equal(JSON.stringify(service.jobs).includes(job.token), false)
  await service.remove(job.id, job.token)
  assert.equal(objects.size, 0)
  await assert.rejects(service.get(job.id, job.token), /不存在/)
})

test('try-on provider failures delete uploaded photos and do not leak provider details', async t => {
  const { service, create, objects } = await setup(t, {
    provider: { enabled: true, generate: async () => { throw new Error('secret provider internals') } }
  })
  const job = await create({})
  await waitFinished(service)
  const result = await service.get(job.id, job.token)
  assert.equal(result.status, 'failed')
  assert.doesNotMatch(result.error, /secret/)
  assert.equal(objects.size, 0)
})

test('try-on serializes generation and counts deleted jobs against daily limits', async t => {
  let active = 0
  let max = 0
  const { service, create } = await setup(t, {
    env: { TRYON_USER_DAILY_LIMIT: '2' },
    provider: { enabled: true, generate: async () => {
      active += 1
      max = Math.max(max, active)
      await new Promise(resolve => setTimeout(resolve, 20))
      active -= 1
      return Buffer.from('result')
    } }
  })
  const jobs = await Promise.all([create({}), create({})])
  await waitFinished(service)
  assert.equal(max, 1)
  await service.remove(jobs[0].id, jobs[0].token)
  await assert.rejects(create({}), /次数/)
})

test('deleting a processing job never leaves a result object behind', async t => {
  let finish
  const pending = new Promise(resolve => { finish = resolve })
  const { service, create, objects } = await setup(t, {
    provider: { enabled: true, generate: async () => pending }
  })
  const job = await create({})
  await service.remove(job.id, job.token)
  finish(Buffer.from('result'))
  await waitFinished(service)
  assert.equal(objects.size, 0)
})

test('expired private results are deleted during cleanup', async t => {
  let now = Date.now()
  const { service, create, objects } = await setup(t, { now: () => now })
  const job = await create({})
  await waitFinished(service)
  now += 24 * 60 * 60 * 1000 + 1
  await service.clean()
  assert.equal(objects.size, 0)
  await assert.rejects(service.get(job.id, job.token), /不存在/)
})
