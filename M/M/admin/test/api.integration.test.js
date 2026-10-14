const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const test = require('node:test')
const { createDefaultConfig } = require('../server/default-config')

const projectRoot = path.resolve(__dirname, '..', '..')

const findFreePort = () => new Promise((resolve, reject) => {
  const server = http.createServer()
  server.once('error', reject)
  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address()
    server.close(error => error ? reject(error) : resolve(port))
  })
})

const waitForHealth = async (baseUrl, child) => {
  const startedAt = Date.now()
  while (Date.now() - startedAt < 10000) {
    if (child.exitCode !== null) throw new Error(`Test server exited with ${child.exitCode}`)
    try {
      const response = await fetch(`${baseUrl}/api/health`)
      if (response.ok) return
    } catch (error) {
      // The server may still be starting.
    }
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new Error('Timed out waiting for test server')
}

const jsonRequest = async (baseUrl, requestPath, options = {}) => {
  const headers = { ...(options.headers || {}) }
  let body = options.body
  if (body !== undefined && !Buffer.isBuffer(body) && typeof body !== 'string') {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }
  const response = await fetch(`${baseUrl}${requestPath}`, {
    ...options,
    headers,
    body
  })
  const text = await response.text()
  let payload
  try {
    payload = text ? JSON.parse(text) : null
  } catch (error) {
    payload = text
  }
  return { response, payload }
}

test('backend API, authorization, persistence and uploads', async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'ming-admin-test-'))
  const tempAdmin = path.join(tempRoot, 'admin')
  const uploadRoot = path.join(tempRoot, 'uploads')
  const port = await findFreePort()
  const baseUrl = `http://127.0.0.1:${port}`
  await fs.cp(path.join(projectRoot, 'admin'), tempAdmin, {
    recursive: true,
    filter: source => !source.includes(`${path.sep}node_modules${path.sep}`)
  })
  await fs.cp(path.join(projectRoot, 'data'), path.join(tempRoot, 'data'), {
    recursive: true
  })
  await fs.mkdir(path.join(tempAdmin, 'data'), { recursive: true })
  await fs.writeFile(
    path.join(tempAdmin, 'data', 'config.json'),
    `${JSON.stringify(createDefaultConfig(baseUrl), null, 2)}\n`,
    'utf8'
  )
  await fs.mkdir(path.join(tempAdmin, 'publicity'), { recursive: true })
  await fs.writeFile(path.join(tempAdmin, 'publicity', 'secret.txt'), 'must-not-be-public', 'utf8')

  const child = spawn(process.execPath, [path.join(tempAdmin, 'server', 'index.js')], {
    cwd: tempAdmin,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(port),
      PUBLIC_BASE_URL: baseUrl,
      UPLOAD_ROOT: uploadRoot,
      COS_ENABLED: '0',
      COS_SECRET_ID: '',
      COS_SECRET_KEY: '',
      COS_BUCKET: '',
      COS_REGION: '',
      CDN_PUBLIC_BASE_URL: '',
      COS_PUBLIC_BASE_URL: '',
      DB_ENABLED: '0',
      DB_REQUIRED: '0',
      DATABASE_URL: '',
      DB_HOST: '',
      DB_PORT: '',
      DB_USER: '',
      DB_PASSWORD: '',
      DB_NAME: '',
      ANALYTICS_DATA_FILE: path.join(tempAdmin, 'data', 'analytics-test.json'),
      ADMIN_DEFAULT_PASSWORD: 'Admin@123456',
      ADMIN_CONTENT_PASSWORD: 'Content@123456'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  let serverOutput = ''
  child.stdout.on('data', chunk => { serverOutput += chunk })
  child.stderr.on('data', chunk => { serverOutput += chunk })

  t.after(async () => {
    if (child.exitCode === null) {
      child.kill('SIGTERM')
      await new Promise(resolve => child.once('exit', resolve))
    }
    await fs.rm(tempRoot, { recursive: true, force: true })
  })

  try {
    await waitForHealth(baseUrl, child)
  } catch (error) {
    throw new Error(`${error.message}\n${serverOutput}`)
  }

  await t.test('health, redirects, static admin and CORS', async () => {
    const health = await jsonRequest(baseUrl, '/api/health')
    assert.equal(health.response.status, 200)
    assert.equal(health.payload.data.ok, true)
    assert.equal(health.payload.data.publicBaseUrl, baseUrl)

    const rootResponse = await fetch(`${baseUrl}/`, { redirect: 'manual' })
    assert.equal(rootResponse.status, 302)
    assert.equal(rootResponse.headers.get('location'), '/admin/')

    for (const filePath of ['/admin/', '/admin/app.js', '/admin/styles.css']) {
      const response = await fetch(`${baseUrl}${filePath}`)
      assert.equal(response.status, 200, filePath)
      assert.ok((await response.arrayBuffer()).byteLength > 0, filePath)
    }

    const fontResponse = await fetch(`${baseUrl}/uploads/static/fonts/ming-wenkai-subset.woff`)
    assert.equal(fontResponse.status, 200)
    assert.equal(fontResponse.headers.get('content-type'), 'font/woff')
    assert.match(fontResponse.headers.get('cache-control') || '', /max-age=2592000/)
    assert.ok(fontResponse.headers.get('etag'))
    assert.ok((await fontResponse.arrayBuffer()).byteLength > 100000)
    const cachedFontResponse = await fetch(`${baseUrl}/uploads/static/fonts/ming-wenkai-subset.woff`, {
      headers: { 'If-None-Match': fontResponse.headers.get('etag') }
    })
    assert.equal(cachedFontResponse.status, 304)

    const options = await fetch(`${baseUrl}/api/miniapp/quiz-config`, { method: 'OPTIONS' })
    assert.equal(options.status, 204)
    assert.equal(options.headers.get('access-control-allow-origin'), '*')

    const traversal = await fetch(`${baseUrl}/admin/..%2Fpublicity%2Fsecret.txt`)
    assert.equal(traversal.status, 403)
  })

  await t.test('AI try-on reports disabled status and refuses uploads before service activation', async () => {
    const { response, payload } = await jsonRequest(baseUrl, '/api/miniapp/tryon/config?costumeId=mamian')
    assert.equal(response.status, 200)
    assert.equal(payload.data.enabled, false)
    assert.match(response.headers.get('cache-control'), /no-store/)
    const upload = await jsonRequest(baseUrl, '/api/miniapp/tryon/jobs?costumeId=mamian', {
      method: 'POST', body: Buffer.from('not-a-photo')
    })
    assert.equal(upload.response.status, 503)
    assert.match(upload.payload.message, /准备中/)
  })

  await t.test('public mini-program configuration endpoints', async () => {
    for (const requestPath of [
      '/api/miniapp/atlas-config',
      '/api/miniapp/quiz-config',
      '/api/miniapp/login-config',
      '/api/miniapp/mine-config',
      '/api/miniapp/legal-config?type=agreement',
      '/api/miniapp/legal-config?type=privacy',
      '/api/miniapp/detail-config?id=mamian',
      '/api/miniapp/result-config?type=elegant'
    ]) {
      const result = await jsonRequest(baseUrl, requestPath)
      assert.equal(result.response.status, 200, requestPath)
      assert.equal(result.payload.code, 0, requestPath)
      assert.ok(result.payload.data && typeof result.payload.data === 'object', requestPath)
      assert.match(result.response.headers.get('cache-control') || '', /max-age=60/, requestPath)
      assert.ok(result.response.headers.get('etag'), requestPath)
    }

    const missingDetail = await jsonRequest(baseUrl, '/api/miniapp/detail-config?id=does-not-exist')
    assert.equal(missingDetail.payload.data.id, 'does-not-exist')
    const missingResult = await jsonRequest(baseUrl, '/api/miniapp/result-config?type=does-not-exist')
    assert.equal(missingResult.payload.data.profiles['does-not-exist'].type, 'does-not-exist')
    const quizConfig = await jsonRequest(baseUrl, '/api/miniapp/quiz-config')
    assert.equal(quizConfig.payload.data.landing.virtualParticipantCount, 123000)
    assert.equal(quizConfig.payload.data.landing.actualParticipantCount, 0)
    assert.equal(quizConfig.payload.data.landing.totalParticipantCount, 123000)
    assert.equal(quizConfig.payload.data.landing.audienceText, '12.3w人已参与')
    const landingConfig = await jsonRequest(baseUrl, '/api/miniapp/quiz-config?scope=landing')
    assert.equal(landingConfig.response.status, 200)
    assert.equal(landingConfig.payload.code, 0)
    assert.ok(landingConfig.payload.data.landing)
    assert.ok(landingConfig.payload.data.limitedReward)
    assert.equal(landingConfig.payload.data.questions, undefined)
    assert.equal(landingConfig.payload.data.identityCards, undefined)
    const cachedLandingConfig = await fetch(`${baseUrl}/api/miniapp/quiz-config?scope=landing`, {
      headers: { 'If-None-Match': landingConfig.response.headers.get('etag') }
    })
    assert.equal(cachedLandingConfig.status, 304)
    const qrcode = await jsonRequest(baseUrl, '/api/miniapp/poster-qrcode', {
      method: 'POST',
      body: { scene: 'test' }
    })
    assert.equal(qrcode.response.status, 200)
    assert.equal(qrcode.payload.code, 0)
    assert.equal(typeof qrcode.payload.data.qrcode, 'string')
  })

  let adminToken = ''
  const adminHeaders = () => ({ Authorization: `Bearer ${adminToken}` })

  await t.test('admin authentication and session lifecycle', async () => {
    const unauthorized = await jsonRequest(baseUrl, '/api/admin/config')
    assert.equal(unauthorized.response.status, 401)

    const wrongLogin = await jsonRequest(baseUrl, '/api/admin/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'wrong-password' }
    })
    assert.equal(wrongLogin.response.status, 401)

    const login = await jsonRequest(baseUrl, '/api/admin/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'Admin@123456' }
    })
    assert.equal(login.response.status, 200)
    assert.equal(login.payload.data.isSuperAdmin, true)
    assert.ok(login.payload.data.token)
    assert.equal(Object.hasOwn(login.payload.data.account, 'passwordHash'), false)
    adminToken = login.payload.data.token

    const me = await jsonRequest(baseUrl, '/api/admin/auth/me', { headers: adminHeaders() })
    assert.equal(me.response.status, 200)
    assert.equal(me.payload.data.account.username, 'admin')
  })

  await t.test('analytics accepts valid events, rejects invalid events and deduplicates ids', async () => {
    const invalid = await jsonRequest(baseUrl, '/api/miniapp/analytics/events', {
      method: 'POST',
      body: { name: 'not-allowed', clientId: 'client-a' }
    })
    assert.equal(invalid.payload.data.accepted, 0)

    const event = {
      id: 'test-event-1',
      name: 'home_view',
      clientId: 'client-a',
      sessionId: 'session-a'
    }
    const accepted = await jsonRequest(baseUrl, '/api/miniapp/analytics/events', {
      method: 'POST',
      body: { event }
    })
    assert.equal(accepted.payload.data.accepted, 1)
    const duplicate = await jsonRequest(baseUrl, '/api/miniapp/analytics/events', {
      method: 'POST',
      body: { event }
    })
    assert.equal(duplicate.payload.data.accepted, 0)

    const report = await jsonRequest(baseUrl, '/api/admin/analytics?days=7', {
      headers: adminHeaders()
    })
    assert.equal(report.response.status, 200)
    assert.equal(report.payload.data.days, 7)
    assert.ok(report.payload.data.summary.totalEvents >= 1)
  })

  await t.test('invite records are derived from share, open and completion events', async () => {
    const missingInviter = await jsonRequest(baseUrl, '/api/miniapp/invite-records')
    assert.equal(missingInviter.response.status, 400)

    const events = await jsonRequest(baseUrl, '/api/miniapp/analytics/events', {
      method: 'POST',
      body: {
        events: [
          {
            id: 'invite-share-event',
            name: 'invite_share',
            clientId: 'inviter-client',
            inviteId: 'invite-integration'
          },
          {
            id: 'invite-open-event',
            name: 'invite_open',
            clientId: 'friend-client',
            inviteId: 'invite-integration',
            metadata: { nickname: '受邀好友' }
          },
          {
            id: 'invite-complete-event',
            name: 'quiz_complete',
            clientId: 'friend-client',
            runId: 'friend-quiz'
          }
        ]
      }
    })
    assert.equal(events.response.status, 200)
    assert.equal(events.payload.data.accepted, 3)

    const records = await jsonRequest(
      baseUrl,
      '/api/miniapp/invite-records?inviterId=inviter-client'
    )
    assert.equal(records.response.status, 200)
    assert.equal(records.payload.data.records.length, 1)
    assert.equal(records.payload.data.records[0].nickname, '受邀好友')
    assert.equal(records.payload.data.records[0].completed, true)
    assert.equal(records.payload.data.records[0].status, '已完成测试')
  })

  await t.test('invite reward popup appears after a referred friend completes the quiz', async () => {
    const friendPopup = await jsonRequest(
      baseUrl,
      '/api/miniapp/reward-popup?clientId=friend-client'
    )
    assert.equal(friendPopup.response.status, 200)
    assert.equal(friendPopup.payload.data.visible, false)

    const inviterPopup = await jsonRequest(
      baseUrl,
      '/api/miniapp/reward-popup?clientId=inviter-client'
    )
    assert.equal(inviterPopup.response.status, 200)
    assert.equal(inviterPopup.payload.data.visible, true)
    assert.match(inviterPopup.payload.data.claim.id, /^claim-invite-/)
    assert.ok(inviterPopup.payload.data.claim.friendNickname)

    const rewardClaims = await jsonRequest(baseUrl, '/api/admin/reward-claims', {
      headers: adminHeaders()
    })
    assert.equal(rewardClaims.response.status, 200)
    const inviteClaim = rewardClaims.payload.data.items
      .find(item => item.id === inviterPopup.payload.data.claim.id)
    assert.ok(inviteClaim)
    assert.equal(inviteClaim.source, 'invite-completion')
    assert.equal(inviteClaim.friendClientId, 'friend-client')

    const claimedPopup = await jsonRequest(
      baseUrl,
      `/api/miniapp/reward-popup/${encodeURIComponent(inviterPopup.payload.data.claim.id)}/claim`,
      {
        method: 'POST',
        body: {
          clientId: 'inviter-client',
          recipientName: 'Reward Tester',
          phone: '13800002222',
          region: 'Zhejiang Hangzhou Xihu',
          address: 'No. 1 Test Road',
          remark: 'leave at front desk'
        }
      }
    )
    assert.equal(claimedPopup.response.status, 200)
    assert.equal(claimedPopup.payload.data.claim.popupStatus, 'claimed')
    assert.equal(claimedPopup.payload.data.claim.recipientName, 'Reward Tester')
    assert.equal(claimedPopup.payload.data.claim.phone, '13800002222')
    assert.equal(claimedPopup.payload.data.claim.shippingRegion, 'Zhejiang Hangzhou Xihu')
    assert.equal(claimedPopup.payload.data.claim.shippingAddress, 'No. 1 Test Road')

    const hiddenPopup = await jsonRequest(
      baseUrl,
      '/api/miniapp/reward-popup?clientId=inviter-client'
    )
    assert.equal(hiddenPopup.response.status, 200)
    assert.equal(hiddenPopup.payload.data.visible, false)
  })

  await t.test('qr scan reward popup appears only after the scanned friend completes the quiz', async () => {
    const beforeCompleteEvents = await jsonRequest(baseUrl, '/api/miniapp/analytics/events', {
      method: 'POST',
      body: {
        events: [
          {
            id: 'qr-scan-open-event',
            name: 'invite_open',
            clientId: 'qr-scan-friend',
            inviterId: 'qr-scan-owner',
            metadata: { nickname: '扫码好友' }
          }
        ]
      }
    })
    assert.equal(beforeCompleteEvents.response.status, 200)
    assert.equal(beforeCompleteEvents.payload.data.accepted, 1)

    const beforeCompletePopup = await jsonRequest(
      baseUrl,
      '/api/miniapp/reward-popup?clientId=qr-scan-owner'
    )
    assert.equal(beforeCompletePopup.response.status, 200)
    assert.equal(beforeCompletePopup.payload.data.visible, false)

    const completeEvents = await jsonRequest(baseUrl, '/api/miniapp/analytics/events', {
      method: 'POST',
      body: {
        events: [
          {
            id: 'qr-scan-complete-event',
            name: 'quiz_complete',
            clientId: 'qr-scan-friend',
            runId: 'qr-scan-friend-quiz'
          }
        ]
      }
    })
    assert.equal(completeEvents.response.status, 200)
    assert.equal(completeEvents.payload.data.accepted, 1)

    const afterCompletePopup = await jsonRequest(
      baseUrl,
      '/api/miniapp/reward-popup?clientId=qr-scan-owner'
    )
    assert.equal(afterCompletePopup.response.status, 200)
    assert.equal(afterCompletePopup.payload.data.visible, true)
    assert.equal(afterCompletePopup.payload.data.claim.friendNickname, '扫码好友')
  })

  await t.test('poster save never unlocks reward popup', async () => {
    const events = await jsonRequest(baseUrl, '/api/miniapp/analytics/events', {
      method: 'POST',
      body: {
        events: [
          {
            id: 'poster-save-test-unlock-event',
            name: 'poster_save',
            clientId: 'poster-save-client',
            metadata: { rewardPopupTest: true, source: 'integration-test' }
          }
        ]
      }
    })
    assert.equal(events.response.status, 200)
    assert.equal(events.payload.data.accepted, 1)

    const popup = await jsonRequest(
      baseUrl,
      '/api/miniapp/reward-popup?clientId=poster-save-client'
    )
    assert.equal(popup.response.status, 200)
    assert.equal(popup.payload.data.visible, false)

    const rewardClaims = await jsonRequest(baseUrl, '/api/admin/reward-claims', {
      headers: adminHeaders()
    })
    assert.equal(rewardClaims.response.status, 200)
    const claim = rewardClaims.payload.data.items.find(item => item.source === 'poster-save-test')
    assert.equal(claim, undefined)
  })

  await t.test('user login and test record create, list, reward and delete flow', async () => {
    const unscopedList = await jsonRequest(baseUrl, '/api/miniapp/test-records')
    assert.equal(unscopedList.response.status, 400)

    const user = {
      id: 'integration-user',
      openid: 'integration-openid',
      nickname: '接口测试用户',
      boundPhone: '13800001111',
      signature: '接口签名'
    }
    const login = await jsonRequest(baseUrl, '/api/miniapp/users/login', {
      method: 'POST',
      body: user
    })
    assert.equal(login.response.status, 200)
    assert.equal(login.payload.data.id, user.id)
    assert.equal(login.payload.data.signature, user.signature)

    const record = await jsonRequest(baseUrl, '/api/miniapp/test-records', {
      method: 'POST',
      body: {
        recordId: 'integration-record',
        userId: user.id,
        openid: user.openid,
        nickname: user.nickname,
        boundPhone: user.boundPhone,
        identityName: '江南士族小姐',
        identityType: 'elegant',
        score: 8,
        answers: [{ questionId: 'q1', optionId: 'a' }],
        result: { matchPercent: 92 }
      }
    })
    assert.equal(record.response.status, 200)
    assert.equal(record.payload.data.id, 'integration-record')

    const quizConfigAfterRecord = await jsonRequest(baseUrl, '/api/miniapp/quiz-config')
    assert.equal(quizConfigAfterRecord.payload.data.landing.actualParticipantCount, 1)
    assert.equal(quizConfigAfterRecord.payload.data.landing.totalParticipantCount, 123001)

    const list = await jsonRequest(baseUrl, `/api/miniapp/test-records?userId=${user.id}`)
    assert.equal(list.response.status, 200)
    assert.equal(list.payload.data.length, 1)
    assert.equal(list.payload.data[0].identityName, '江南士族小姐')

    const rewards = await jsonRequest(baseUrl, '/api/admin/reward-claims', {
      headers: adminHeaders()
    })
    assert.equal(rewards.response.status, 200)
    const claim = rewards.payload.data.items.find(item => item.testRecordId === 'integration-record')
    assert.ok(claim)
    assert.equal(claim.matchPercent, 92)

    const updatedClaim = await jsonRequest(
      baseUrl,
      `/api/admin/reward-claims/${encodeURIComponent(claim.id)}`,
      {
        method: 'PUT',
        headers: adminHeaders(),
        body: { status: '已发放', handler: 'tester', remark: 'integration test' }
      }
    )
    assert.equal(updatedClaim.response.status, 200)
    assert.equal(updatedClaim.payload.data.status, '已发放')

    const removed = await jsonRequest(
      baseUrl,
      `/api/miniapp/test-records?userId=${encodeURIComponent(user.id)}`,
      { method: 'DELETE' }
    )
    assert.equal(removed.response.status, 200)
    assert.equal(
      removed.payload.data.records.some(item => item.userId === user.id),
      false
    )
  })

  await t.test('feedback validation, submission and admin processing', async () => {
    const malformed = await jsonRequest(baseUrl, '/api/miniapp/feedbacks', {
      method: 'POST',
      body: '{"content":'
    })
    assert.equal(malformed.response.status, 400)
    const oversizedJson = await jsonRequest(baseUrl, '/api/miniapp/feedbacks', {
      method: 'POST',
      body: JSON.stringify({ content: 'x', padding: 'a'.repeat(2 * 1024 * 1024) })
    })
    assert.equal(oversizedJson.response.status, 413)

    const invalid = await jsonRequest(baseUrl, '/api/miniapp/feedbacks', {
      method: 'POST',
      body: { content: '   ' }
    })
    assert.equal(invalid.response.status, 400)

    const created = await jsonRequest(baseUrl, '/api/miniapp/feedbacks', {
      method: 'POST',
      body: {
        userId: 'integration-user',
        nickname: '接口测试用户',
        type: '功能异常',
        content: '接口集成测试反馈',
        images: ['/uploads/feedback/example.png']
      }
    })
    assert.equal(created.response.status, 200)
    assert.equal(created.payload.data.status, '待处理')

    const list = await jsonRequest(baseUrl, '/api/admin/feedbacks', {
      headers: adminHeaders()
    })
    assert.equal(list.response.status, 200)
    assert.ok(list.payload.data.some(item => item.id === created.payload.data.id))

    const updated = await jsonRequest(
      baseUrl,
      `/api/admin/feedbacks/${encodeURIComponent(created.payload.data.id)}`,
      {
        method: 'PUT',
        headers: adminHeaders(),
        body: { status: '已处理', reply: '已解决', handler: 'tester' }
      }
    )
    assert.equal(updated.response.status, 200)
    assert.equal(updated.payload.data.status, '已处理')
    assert.ok(updated.payload.data.processedAt)
  })

  await t.test('admin configuration endpoints round-trip safely', async () => {
    const config = await jsonRequest(baseUrl, '/api/admin/config', { headers: adminHeaders() })
    assert.equal(config.response.status, 200)
    assert.ok(config.payload.data.quiz)
    assert.ok(config.payload.data.atlas)
    assert.equal(Object.hasOwn(config.payload.data, 'adminManagement'), false)
    const managementBeforeFullSave = await jsonRequest(baseUrl, '/api/admin/management', {
      headers: adminHeaders()
    })
    const fullConfigSave = await jsonRequest(baseUrl, '/api/admin/config', {
      method: 'PUT',
      headers: adminHeaders(),
      body: {
        ...config.payload.data,
        atlas: {
          ...config.payload.data.atlas,
          fullConfigMarker: 'full-config-ok'
        }
      }
    })
    assert.equal(fullConfigSave.response.status, 200)
    assert.equal(fullConfigSave.payload.data.atlas.fullConfigMarker, 'full-config-ok')
    assert.equal(Object.hasOwn(fullConfigSave.payload.data, 'adminManagement'), false)
    const managementAfterFullSave = await jsonRequest(baseUrl, '/api/admin/management', {
      headers: adminHeaders()
    })
    assert.equal(
      managementAfterFullSave.payload.data.accounts.length,
      managementBeforeFullSave.payload.data.accounts.length
    )
    assert.equal(
      managementAfterFullSave.payload.data.users.length,
      managementBeforeFullSave.payload.data.users.length
    )

    const atlas = await jsonRequest(baseUrl, '/api/admin/atlas', { headers: adminHeaders() })
    const updatedAtlas = {
      ...atlas.payload.data,
      integrationMarker: 'atlas-ok',
      brandSubtitle: '接口测试顶部标语',
      detailPageImages: {
        ...((atlas.payload.data || {}).detailPageImages || {}),
        pageBg: '/uploads/static/detail/page/global-bg.png',
        favoriteButton: '/uploads/static/detail/page/global-favorite.png'
      }
    }
    const atlasSave = await jsonRequest(baseUrl, '/api/admin/atlas', {
      method: 'PUT',
      headers: adminHeaders(),
      body: updatedAtlas
    })
    assert.equal(atlasSave.payload.data.integrationMarker, 'atlas-ok')
    assert.equal(atlasSave.payload.data.brandSubtitle, '接口测试顶部标语')

    const miniAtlas = await jsonRequest(baseUrl, '/api/miniapp/atlas-config')
    assert.equal(miniAtlas.payload.data.brandSubtitle, '接口测试顶部标语')

    const quiz = await jsonRequest(baseUrl, '/api/admin/quiz', { headers: adminHeaders() })
    const quizSave = await jsonRequest(baseUrl, '/api/admin/quiz', {
      method: 'PUT',
      headers: adminHeaders(),
      body: {
        ...quiz.payload.data,
        landing: {
          ...quiz.payload.data.landing,
          integrationMarker: 'quiz-ok'
        }
      }
    })
    assert.equal(quizSave.payload.data.landing.integrationMarker, 'quiz-ok')

    const detailId = 'integration-detail'
    const detailSave = await jsonRequest(baseUrl, `/api/admin/details/${detailId}`, {
      method: 'PUT',
      headers: adminHeaders(),
      body: {
        name: '接口测试图鉴',
        modeKey: 'integration-mode',
        categoryKey: 'integration-category',
        group: 'integration-category',
        heroImage: '/uploads/static/detail/hero/integration.png',
        topSection: {
          title: '接口测试图鉴',
          subtitle: '后台配置详情',
          tags: ['后台', '详情'],
          images: ['/uploads/static/atlas/items/integration.png']
        },
        basicInfo: [{ icon: '冠', label: '时期', value: '明代' }],
        effectGallery: [{ label: '正面', image: '/uploads/static/detail/gallery/front.png' }],
        sceneItems: [{ icon: '礼', label: '朝会' }],
        structureParts: [{ name: '冠', text: '礼冠', image: '/uploads/static/detail/parts/crown.png' }],
        pageImages: { pageBg: '/uploads/static/detail/page/item-bg-should-not-show.png' }
      }
    })
    assert.equal(detailSave.payload.data.id, detailId)
    assert.equal(detailSave.payload.data.basicInfo[0].label, '时期')
    assert.equal(detailSave.payload.data.effectGallery[0].label, '正面')
    assert.equal(detailSave.payload.data.sceneItems[0].label, '朝会')
    assert.equal(detailSave.payload.data.structureParts[0].name, '冠')
    const miniAtlasWithDetail = await jsonRequest(baseUrl, '/api/miniapp/atlas-config')
    const atlasDetailItem = miniAtlasWithDetail.payload.data.items.find(item => item.id === detailId)
    assert.ok(atlasDetailItem, 'saved details should appear in public atlas items')
    assert.equal(atlasDetailItem.image, '/uploads/static/atlas/items/integration.png')
    const miniDetail = await jsonRequest(baseUrl, `/api/miniapp/detail-config?id=${detailId}`)
    assert.equal(miniDetail.payload.data.heroImage, '/uploads/static/detail/hero/integration.png')
    assert.equal(miniDetail.payload.data.basicInfo[0].value, '明代')
    assert.equal(miniDetail.payload.data.pageImages.pageBg, '/uploads/static/detail/page/global-bg.png')
    assert.equal(miniDetail.payload.data.pageImages.favoriteButton, '/uploads/static/detail/page/global-favorite.png')
    const heroOnlyDetailId = 'integration-detail-hero-only'
    const heroOnlyDetailSave = await jsonRequest(baseUrl, `/api/admin/details/${heroOnlyDetailId}`, {
      method: 'PUT',
      headers: adminHeaders(),
      body: {
        name: '接口测试旧列表名',
        modeKey: 'integration-mode',
        categoryKey: 'integration-category',
        group: 'integration-category',
        heroImage: '/uploads/static/detail/hero/hero-only.png',
        topSection: {
          title: '接口测试主图兜底',
          subtitle: '没有列表封面时使用详情主图',
          tags: [],
          images: []
        }
      }
    })
    assert.equal(heroOnlyDetailSave.payload.data.id, heroOnlyDetailId)
    const miniAtlasWithHeroOnly = await jsonRequest(baseUrl, '/api/miniapp/atlas-config')
    const heroOnlyAtlasItem = miniAtlasWithHeroOnly.payload.data.items.find(item => item.id === heroOnlyDetailId)
    assert.ok(heroOnlyAtlasItem, 'hero-only details should appear in public atlas items')
    assert.equal(heroOnlyAtlasItem.displayName, '接口测试旧列表名')
    assert.equal(heroOnlyAtlasItem.image, '')
    const heroOnlyDetailDelete = await jsonRequest(baseUrl, `/api/admin/details/${heroOnlyDetailId}`, {
      method: 'DELETE',
      headers: adminHeaders()
    })
    assert.equal(heroOnlyDetailDelete.payload.data.deleted, true)
    const detailDelete = await jsonRequest(baseUrl, `/api/admin/details/${detailId}`, {
      method: 'DELETE',
      headers: adminHeaders()
    })
    assert.equal(detailDelete.payload.data.deleted, true)

    for (const [requestPath, value] of [
      ['/api/admin/results/page', { title: 'integration-result-page', poster: {} }],
      ['/api/admin/results/integration-profile', { name: 'integration-profile', result: {} }],
      ['/api/admin/qrcode', { appId: '', appSecret: '', fallbackUrl: '/fallback.png' }],
      ['/api/admin/mine', { integrationMarker: 'mine-ok' }],
      ['/api/admin/legal', { agreement: { title: 'integration-agreement' } }]
    ]) {
      const result = await jsonRequest(baseUrl, requestPath, {
        method: 'PUT',
        headers: adminHeaders(),
        body: value
      })
      assert.equal(result.response.status, 200, requestPath)
      assert.equal(result.payload.code, 0, requestPath)
    }

    for (const requestPath of [
      '/api/admin/test-records',
      '/api/admin/details',
      '/api/admin/results',
      '/api/admin/results/page',
      '/api/admin/results/integration-profile',
      '/api/admin/qrcode',
      '/api/admin/mine',
      '/api/admin/legal'
    ]) {
      const result = await jsonRequest(baseUrl, requestPath, {
        headers: adminHeaders()
      })
      assert.equal(result.response.status, 200, requestPath)
      assert.equal(result.payload.code, 0, requestPath)
    }
  })

  await t.test('restricted roles only receive and mutate their permitted modules', async () => {
    const management = await jsonRequest(baseUrl, '/api/admin/management', {
      headers: adminHeaders()
    })
    const roles = [
      ...management.payload.data.roles,
      {
        id: 'identity-only',
        name: '身份编辑',
        permissions: ['答题身份'],
        status: '启用'
      },
      {
        id: 'question-only',
        name: '题目编辑',
        permissions: ['题目管理'],
        status: '启用'
      }
    ]
    const accounts = [
      ...management.payload.data.accounts,
      {
        id: 'identity-test-account',
        username: 'identity-test',
        displayName: '身份测试账号',
        roleId: 'identity-only',
        role: '身份编辑',
        status: '启用',
        newPassword: 'Identity@123'
      },
      {
        id: 'question-test-account',
        username: 'question-test',
        displayName: '题目测试账号',
        roleId: 'question-only',
        role: '题目编辑',
        status: '启用',
        newPassword: 'Question@123'
      }
    ]
    const savedManagement = await jsonRequest(baseUrl, '/api/admin/management', {
      method: 'PUT',
      headers: adminHeaders(),
      body: { roles, accounts }
    })
    assert.equal(savedManagement.response.status, 200)

    const identityLogin = await jsonRequest(baseUrl, '/api/admin/auth/login', {
      method: 'POST',
      body: { username: 'identity-test', password: 'Identity@123' }
    })
    assert.equal(identityLogin.response.status, 200)
    const identityHeaders = {
      Authorization: `Bearer ${identityLogin.payload.data.token}`
    }
    const identityConfig = await jsonRequest(baseUrl, '/api/admin/config', {
      headers: identityHeaders
    })
    assert.deepEqual(
      Object.keys(identityConfig.payload.data).sort(),
      ['quiz', 'results']
    )
    const identityQuestionTitle = identityConfig.payload.data.quiz.questions[0].title
    const identityCardTitle = identityConfig.payload.data.quiz.identityCards[0].title
    const identityQuizSave = await jsonRequest(baseUrl, '/api/admin/quiz', {
      method: 'PUT',
      headers: identityHeaders,
      body: {
        ...identityConfig.payload.data.quiz,
        questions: identityConfig.payload.data.quiz.questions.map((item, index) => (
          index === 0 ? { ...item, title: '身份账号不得修改题目' } : item
        )),
        identityCards: identityConfig.payload.data.quiz.identityCards.map((item, index) => (
          index === 0 ? { ...item, title: `${identityCardTitle}-已验证` } : item
        ))
      }
    })
    assert.equal(identityQuizSave.response.status, 200)
    assert.equal(identityQuizSave.payload.data.questions[0].title, identityQuestionTitle)
    assert.equal(identityQuizSave.payload.data.identityCards[0].title, `${identityCardTitle}-已验证`)
    const identityProfile = await jsonRequest(baseUrl, '/api/admin/results/elegant', {
      method: 'PUT',
      headers: identityHeaders,
      body: { name: '身份编辑权限验证', result: {} }
    })
    assert.equal(identityProfile.response.status, 200)
    const identityQrcode = await jsonRequest(baseUrl, '/api/admin/qrcode', {
      headers: identityHeaders
    })
    assert.equal(identityQrcode.response.status, 403)

    const questionLogin = await jsonRequest(baseUrl, '/api/admin/auth/login', {
      method: 'POST',
      body: { username: 'question-test', password: 'Question@123' }
    })
    assert.equal(questionLogin.response.status, 200)
    const questionHeaders = {
      Authorization: `Bearer ${questionLogin.payload.data.token}`
    }
    const questionConfig = await jsonRequest(baseUrl, '/api/admin/config', {
      headers: questionHeaders
    })
    assert.deepEqual(Object.keys(questionConfig.payload.data), ['quiz'])
    const questionLandingTitle = questionConfig.payload.data.quiz.landing.title
    const questionIdentityTitle = questionConfig.payload.data.quiz.identityCards[0].title
    const questionQuizSave = await jsonRequest(baseUrl, '/api/admin/quiz', {
      method: 'PUT',
      headers: questionHeaders,
      body: {
        ...questionConfig.payload.data.quiz,
        landing: {
          ...questionConfig.payload.data.quiz.landing,
          title: '题目账号不得修改测试首页'
        },
        questions: questionConfig.payload.data.quiz.questions.map((item, index) => (
          index === 0 ? { ...item, title: '题目编辑权限验证' } : item
        )),
        identityCards: questionConfig.payload.data.quiz.identityCards.map((item, index) => (
          index === 0 ? { ...item, title: '题目账号不得修改身份' } : item
        ))
      }
    })
    assert.equal(questionQuizSave.response.status, 200)
    assert.equal(questionQuizSave.payload.data.landing.title, questionLandingTitle)
    assert.equal(questionQuizSave.payload.data.questions[0].title, '题目编辑权限验证')
    assert.equal(questionQuizSave.payload.data.identityCards[0].title, questionIdentityTitle)
    const questionUpload = await jsonRequest(
      baseUrl,
      '/api/admin/upload?folder=questions&filename=question.png',
      {
        method: 'POST',
        headers: questionHeaders,
        body: Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
          0x00, 0x00, 0x00, 0x00
        ])
      }
    )
    assert.equal(questionUpload.response.status, 200)
    const questionProfile = await jsonRequest(baseUrl, '/api/admin/results/elegant', {
      headers: questionHeaders
    })
    assert.equal(questionProfile.response.status, 403)
  })

  await t.test('upload endpoints validate and serve files', async () => {
    const emptyFeedbackUpload = await jsonRequest(
      baseUrl,
      '/api/miniapp/feedback-upload?filename=empty.png',
      { method: 'POST', body: Buffer.alloc(0) }
    )
    assert.equal(emptyFeedbackUpload.response.status, 400)

    const imageBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x00
    ])
    const traversalUpload = await jsonRequest(
      baseUrl,
      '/api/admin/upload?folder=..&filename=traversal.png',
      {
        method: 'POST',
        headers: adminHeaders(),
        body: imageBytes
      }
    )
    assert.equal(traversalUpload.response.status, 200)
    assert.equal(traversalUpload.payload.data.path.includes('..'), false)
    assert.match(traversalUpload.payload.data.path, /^\/uploads\/file\//)

    const fakeFeedbackUpload = await jsonRequest(
      baseUrl,
      '/api/miniapp/feedback-upload?filename=fake.png',
      { method: 'POST', body: Buffer.from('not-an-image') }
    )
    assert.equal(fakeFeedbackUpload.response.status, 400)

    const emptyAdminUpload = await jsonRequest(
      baseUrl,
      '/api/admin/upload?folder=integration&filename=empty.png',
      {
        method: 'POST',
        headers: adminHeaders(),
        body: Buffer.alloc(0)
      }
    )
    assert.equal(emptyAdminUpload.response.status, 400)

    const fakeAdminUpload = await jsonRequest(
      baseUrl,
      '/api/admin/upload?folder=integration&filename=fake.png',
      {
        method: 'POST',
        headers: adminHeaders(),
        body: Buffer.from('not-an-image')
      }
    )
    assert.equal(fakeAdminUpload.response.status, 400)
    const unsupportedAdminUpload = await jsonRequest(
      baseUrl,
      '/api/admin/upload?folder=integration&filename=image.svg',
      {
        method: 'POST',
        headers: adminHeaders(),
        body: imageBytes
      }
    )
    assert.equal(unsupportedAdminUpload.response.status, 400)

    const upload = await jsonRequest(
      baseUrl,
      '/api/admin/upload?folder=integration&filename=test.png',
      {
        method: 'POST',
        headers: adminHeaders(),
        body: imageBytes
      }
    )
    assert.equal(upload.response.status, 200)
    assert.equal(upload.payload.data.size, imageBytes.length)
    const served = await fetch(`${baseUrl}${upload.payload.data.path}`)
    assert.equal(served.status, 200)
    assert.equal(Buffer.from(await served.arrayBuffer()).length, imageBytes.length)

    const chineseNameUpload = await jsonRequest(
      baseUrl,
      `/api/admin/upload?folder=integration&filename=${encodeURIComponent('图鉴列表封面图.png')}`,
      {
        method: 'POST',
        headers: adminHeaders(),
        body: imageBytes
      }
    )
    assert.equal(chineseNameUpload.response.status, 200)
    assert.match(chineseNameUpload.payload.data.path, /\.png$/)
  })

  await t.test('admin logout invalidates the token', async () => {
    const logout = await jsonRequest(baseUrl, '/api/admin/auth/logout', {
      method: 'POST',
      headers: adminHeaders()
    })
    assert.equal(logout.response.status, 200)
    const me = await jsonRequest(baseUrl, '/api/admin/auth/me', { headers: adminHeaders() })
    assert.equal(me.response.status, 401)
  })
})
