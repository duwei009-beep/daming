const assert = require('node:assert/strict')
const test = require('node:test')
const { cacheControlForUploadPath } = require('../server/cos-storage')

test('COS upload cache control uses long-lived headers for static mini-program assets', () => {
  assert.equal(
    cacheControlForUploadPath('/uploads/static/assets/images/quiz/landing.jpg', {}),
    'public, max-age=2592000'
  )
  assert.equal(
    cacheControlForUploadPath('/uploads/static/fonts/ming-wenkai-subset.woff', {}),
    'public, max-age=2592000'
  )
  assert.equal(
    cacheControlForUploadPath('/uploads/feedback/example.png', {}),
    'public, max-age=604800'
  )
  assert.equal(
    cacheControlForUploadPath('/uploads/config/latest.json', {}),
    'public, max-age=300'
  )
})

test('COS upload cache control allows environment overrides', () => {
  assert.equal(
    cacheControlForUploadPath('/uploads/static/assets/example.png', {
      COS_STATIC_CACHE_CONTROL: 'public, max-age=31536000'
    }),
    'public, max-age=31536000'
  )
  assert.equal(
    cacheControlForUploadPath('/uploads/feedback/example.png', {
      COS_UPLOAD_CACHE_CONTROL: 'public, max-age=86400'
    }),
    'public, max-age=86400'
  )
})
