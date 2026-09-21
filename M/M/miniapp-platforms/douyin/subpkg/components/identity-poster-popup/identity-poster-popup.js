const POSTER_WIDTH = 750
const IDENTITY_HEIGHT = 1017
const BOTTOM_HEIGHT = 250
const BRAND_HEIGHT = 150
const POSTER_HEIGHT = IDENTITY_HEIGHT + BOTTOM_HEIGHT + BRAND_HEIGHT
const POSTER_RATIO = POSTER_HEIGHT / POSTER_WIDTH
const QR_X = 500
const QR_Y = 1065
const QR_SIZE = 142
const { assetUrl, withAssetUrls } = require('../../../utils/assets')
const { getDeviceLayout } = require('../../../utils/layout')

const DEFAULT_POSTER_DATA = {
  identityName: '',
  identitySubtitle: '',
  tags: [],
  characterImage: '',
  identityImage: '',
  rewardImage: '',
  bottomImage: assetUrl('/subpkg/assets/images/quiz/poster-qr-footer.png'),
  brandImage: assetUrl('/subpkg/assets/images/quiz/poster-brand-footer.png'),
  qrcode: '',
  mainTitle: '我的大明身份已揭晓',
  questionTitle: '你，又会是谁？',
  identityLabel: '我在大明的身份是',
  scanTitle: '扫码测测',
  scanDesc: '生成你的专属身份帖',
  bottomTip: '3分钟入梦大明，解锁你的身份命格',
  brandName: '大明衣冠局',
  themeColor: '#9A1F1F',
  textColor: '#3B2416',
  borderColor: '#B68A4A',
  buttonColor: '#9A1F1F'
}

const promisify = (api, options = {}) => new Promise((resolve, reject) => {
  api({
    ...options,
    success: resolve,
    fail: reject
  })
})

const isCancelSaveError = error => /cancel|auth deny|authorize/i.test(
  String((error && (error.errMsg || error.message)) || error || '')
)

Component({
  properties: {
    show: {
      type: Boolean,
      value: false,
      observer(visible) {
        if (visible) this.refreshView()
      }
    },
    posterData: {
      type: Object,
      value: {},
      observer() {
        this.refreshView()
      }
    }
  },

  data: {
    saving: false,
    previewWidth: 340,
    previewHeight: 604,
    previewScale: 1,
    identityNameClass: '',
    uiImages: {
      closeButton: assetUrl('/subpkg/assets/images/quiz/poster-close-button.png'),
      cancelButton: assetUrl('/subpkg/assets/images/quiz/poster-cancel-button.png'),
      saveButton: assetUrl('/subpkg/assets/images/quiz/poster-save-button.png')
    },
    viewData: DEFAULT_POSTER_DATA
  },

  lifetimes: {
    attached() {
      this.refreshView()
    }
  },

  pageLifetimes: {
    resize() {
      if (this.properties.show) this.refreshView()
    }
  },

  methods: {
    noop() {},

    normalizePosterData() {
      const input = this.properties.posterData || {}
      const viewData = {
        ...DEFAULT_POSTER_DATA,
        ...input,
        tags: Array.isArray(input.tags) ? input.tags.filter(Boolean) : []
      }

      return withAssetUrls({
        ...viewData,
        identityImage: viewData.identityImage || viewData.posterBg || ''
      })
    },

    refreshView() {
      const viewData = this.normalizePosterData()
      const nameLength = Array.from(viewData.identityName || '').length
      let identityNameClass = ''

      if (nameLength > 9) {
        identityNameClass = 'is-very-long'
      } else if (nameLength > 7) {
        identityNameClass = 'is-long'
      }

      const layout = getDeviceLayout()
      const windowWidth = layout.windowWidth
      const windowHeight = layout.viewportHeight

      const baseWidth = windowWidth * 680 / 750
      const maxWidth = windowWidth - 32
      const availableHeight = windowHeight - layout.safeBottom - 48
      const maxPosterHeight = Math.max(320, availableHeight)
      const previewWidth = Math.min(baseWidth, maxWidth, maxPosterHeight / POSTER_RATIO)
      const previewHeight = previewWidth * POSTER_RATIO

      this.setData({
        viewData,
        identityNameClass,
        previewWidth: Math.round(previewWidth * 100) / 100,
        previewHeight: Math.round(previewHeight * 100) / 100,
        previewScale: Math.round(previewWidth / baseWidth * 10000) / 10000
      })
    },

    closePopup() {
      if (this.data.saving) return
      this.triggerEvent('close')
    },

    cancelSave() {
      if (this.data.saving) return
      this.triggerEvent('save-cancel', { source: 'poster-cancel-button' })
      this.triggerEvent('close')
    },

    async savePoster() {
      if (this.data.saving) return
      this.setData({ saving: true })

      try {
        const canvas = await this.getCanvasNode()
        await this.drawPoster(canvas, this.data.viewData)
        await this.waitForCanvasPaint(canvas)
        const tempFilePath = await this.exportPoster(canvas)
        await this.validateExportedPoster(tempFilePath)
        await this.savePosterToAlbum(tempFilePath)
        tt.showToast({ title: '已保存到相册', icon: 'success' })
        this.triggerEvent('save', { tempFilePath })
      } catch (error) {
        console.error('保存身份海报失败', error)
        if (isCancelSaveError(error)) {
          this.triggerEvent('save-cancel', {
            source: 'album-save-cancel',
            message: (error && (error.errMsg || error.message)) || ''
          })
          tt.showToast({
            title: '已取消保存',
            icon: 'none'
          })
          return
        }
        tt.showToast({
          title: '保存失败，请检查相册权限',
          icon: 'none',
          duration: 2200
        })
      } finally {
        this.setData({ saving: false })
      }
    },

    getCanvasNode() {
      return new Promise((resolve, reject) => {
        this.createSelectorQuery()
          .select('#posterCanvas')
          .fields({ node: true, size: true })
          .exec(result => {
            const canvas = result && result[0] && result[0].node
            if (!canvas) {
              reject(new Error('未找到海报 Canvas 节点'))
              return
            }
            canvas.width = POSTER_WIDTH
            canvas.height = POSTER_HEIGHT
            resolve(canvas)
          })
      })
    },

    async resolveImagePath(src) {
      if (!src) return ''
      const info = await promisify(tt.getImageInfo, { src })
      return info.path || src
    },

    loadCanvasImage(canvas, src) {
      if (!src) return Promise.resolve(null)
      return new Promise((resolve, reject) => {
        const image = canvas.createImage()
        image.onload = () => resolve(image)
        image.onerror = reject
        image.src = src
      })
    },

    async getCanvasImage(canvas, src) {
      if (!src) return null
      const localPath = await this.resolveImagePath(src)
      return this.loadCanvasImage(canvas, localPath)
    },

    async getRequiredCanvasImage(canvas, src, label) {
      if (!src) {
        throw new Error(`${label}未配置`)
      }

      try {
        return await this.getCanvasImage(canvas, src)
      } catch (error) {
        throw new Error(`${label}加载失败: ${error.errMsg || error.message || error}`)
      }
    },

    async drawPoster(canvas, posterData) {
      const data = posterData || this.normalizePosterData()
      const ctx = canvas.getContext('2d')
      const [identityImage, bottomImage, brandImage, qrcode] = await Promise.all([
        this.getRequiredCanvasImage(canvas, data.identityImage, '身份图片'),
        this.getRequiredCanvasImage(canvas, data.bottomImage, '扫码区域'),
        this.getRequiredCanvasImage(canvas, data.brandImage, '品牌区域'),
        this.getRequiredCanvasImage(canvas, data.qrcode, '小程序二维码')
      ])

      const rewardImage = await this.getCanvasImage(canvas, data.rewardImage).catch(() => null)

      ctx.clearRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT)
      ctx.fillStyle = '#F7E8C8'
      ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT)

      ctx.drawImage(identityImage, 0, 0, POSTER_WIDTH, IDENTITY_HEIGHT)
      ctx.drawImage(
        bottomImage,
        0,
        IDENTITY_HEIGHT,
        POSTER_WIDTH,
        BOTTOM_HEIGHT
      )
      if (rewardImage) {
        this.drawImageContain(ctx, rewardImage, 50, IDENTITY_HEIGHT + 18, 290, 200)
      }
      ctx.drawImage(qrcode, QR_X, QR_Y, QR_SIZE, QR_SIZE)
      ctx.drawImage(
        brandImage,
        0,
        IDENTITY_HEIGHT + BOTTOM_HEIGHT,
        POSTER_WIDTH,
        BRAND_HEIGHT
      )
    },

    waitForCanvasPaint(canvas) {
      return new Promise(resolve => {
        if (canvas && typeof canvas.requestAnimationFrame === 'function') {
          canvas.requestAnimationFrame(() => {
            canvas.requestAnimationFrame(resolve)
          })
          return
        }

        setTimeout(resolve, 80)
      })
    },

    async validateExportedPoster(tempFilePath) {
      const imageInfo = await promisify(tt.getImageInfo, { src: tempFilePath })
      if (
        imageInfo.width !== POSTER_WIDTH
        || imageInfo.height !== POSTER_HEIGHT
      ) {
        throw new Error(
          `海报导出尺寸错误: ${imageInfo.width}x${imageInfo.height}`
        )
      }
    },

    drawPosterBorder(ctx, borderColor) {
      ctx.save()
      ctx.strokeStyle = borderColor
      ctx.lineWidth = 5
      this.roundRect(ctx, 16, 16, 718, 1302, 24)
      ctx.stroke()
      ctx.lineWidth = 2
      this.roundRect(ctx, 29, 29, 692, 1276, 16)
      ctx.stroke()

      const corners = [
        [42, 42],
        [708, 42],
        [42, 1292],
        [708, 1292]
      ]
      ctx.fillStyle = borderColor
      corners.forEach(([x, y]) => {
        ctx.beginPath()
        ctx.arc(x, y, 6, 0, Math.PI * 2)
        ctx.fill()
      })
      ctx.restore()
    },

    drawTopContent(ctx, data) {
      ctx.save()
      ctx.fillStyle = 'rgba(255,244,218,0.9)'
      ctx.strokeStyle = data.borderColor
      ctx.lineWidth = 3
      this.roundRect(ctx, 230, 45, 290, 70, 12)
      ctx.fill()
      ctx.stroke()

      this.setCanvasFont(ctx, 34, 600)
      ctx.fillStyle = data.textColor
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('大明身份帖', 375, 80)

      this.setCanvasFont(ctx, 36, 600)
      ctx.fillText(data.mainTitle, 375, 171)

      this.setCanvasFont(ctx, 76, 600)
      ctx.fillStyle = data.themeColor
      this.drawFittedText(ctx, data.questionTitle, 375, 260, 660, 76, 54)
      ctx.restore()
    },

    drawIdentityContent(ctx, data) {
      const centerX = 535

      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = data.textColor
      this.setCanvasFont(ctx, 27, 600)
      ctx.fillText(data.identityLabel, centerX, 430)

      ctx.fillStyle = data.themeColor
      this.drawFittedText(ctx, data.identityName, centerX, 535, 390, 66, 42)

      ctx.fillStyle = data.textColor
      this.setCanvasFont(ctx, 28, 500)
      this.drawWrappedText(ctx, data.identitySubtitle, centerX, 625, 365, 42, 2)

      this.drawCanvasTags(ctx, data.tags, 350, 690, 360, data)
      ctx.restore()
    },

    drawCanvasTags(ctx, tags, startX, startY, maxWidth, data) {
      if (!Array.isArray(tags) || !tags.length) return

      this.setCanvasFont(ctx, 22, 500)
      let x = startX
      let y = startY
      const gap = 10
      const rowHeight = 48

      tags.forEach(tag => {
        const width = Math.min(maxWidth, Math.max(105, ctx.measureText(tag).width + 30))
        if (x + width > startX + maxWidth) {
          x = startX
          y += rowHeight + gap
        }

        ctx.fillStyle = 'rgba(255,244,218,0.86)'
        ctx.strokeStyle = data.borderColor
        ctx.lineWidth = 2
        this.roundRect(ctx, x, y, width, rowHeight, 10)
        ctx.fill()
        ctx.stroke()

        ctx.fillStyle = data.textColor
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(tag, x + width / 2, y + rowHeight / 2 + 1)
        x += width + gap
      })
    },

    drawQrPanel(ctx, data, qrcode) {
      const x = 30
      const y = 1025
      const width = 690
      const height = 220

      ctx.save()
      ctx.fillStyle = 'rgba(255,244,218,0.94)'
      ctx.strokeStyle = data.borderColor
      ctx.lineWidth = 3
      this.roundRect(ctx, x, y, width, height, 14)
      ctx.fill()
      ctx.stroke()

      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = data.themeColor
      this.setCanvasFont(ctx, 48, 600)
      ctx.fillText(data.scanTitle, 70, 1088)

      ctx.fillStyle = data.textColor
      this.setCanvasFont(ctx, 28, 600)
      ctx.fillText(data.scanDesc, 70, 1137)

      ctx.fillStyle = data.themeColor
      this.roundRect(ctx, 68, 1172, 390, 40, 7)
      ctx.fill()
      ctx.fillStyle = '#FFF4DA'
      this.setCanvasFont(ctx, 19, 500)
      ctx.fillText(data.bottomTip, 82, 1192)

      ctx.fillStyle = '#FFFDF5'
      ctx.strokeStyle = data.borderColor
      ctx.lineWidth = 2
      this.roundRect(ctx, 516, 1045, 174, 174, 9)
      ctx.fill()
      ctx.stroke()
      if (qrcode) {
        ctx.drawImage(qrcode, 528, 1057, 150, 150)
      }
      ctx.restore()
    },

    drawBrand(ctx, data) {
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = data.textColor
      this.setCanvasFont(ctx, 38, 600)
      ctx.fillText(data.brandName, 375, 1274)
      this.setCanvasFont(ctx, 20, 400)
      ctx.fillText('识衣冠 · 测身份 · 入梦大明', 375, 1310)
      ctx.restore()
    },

    setCanvasFont(ctx, size, weight = 400) {
      ctx.font = `${weight} ${size}px STKaiti, KaiTi, "Songti SC", SimSun, serif`
    },

    drawFittedText(ctx, text, centerX, centerY, maxWidth, initialSize, minSize) {
      let size = initialSize
      this.setCanvasFont(ctx, size, 600)

      while (size > minSize && ctx.measureText(text).width > maxWidth) {
        size -= 2
        this.setCanvasFont(ctx, size, 600)
      }

      if (ctx.measureText(text).width <= maxWidth) {
        ctx.fillText(text, centerX, centerY)
        return
      }

      this.drawWrappedText(ctx, text, centerX, centerY - size * 0.55, maxWidth, size * 1.15, 2)
    },

    drawWrappedText(ctx, text, centerX, startY, maxWidth, lineHeight, maxLines) {
      const chars = Array.from(text || '')
      const lines = []
      let line = ''

      chars.forEach(char => {
        const testLine = line + char
        if (line && ctx.measureText(testLine).width > maxWidth) {
          lines.push(line)
          line = char
        } else {
          line = testLine
        }
      })
      if (line) lines.push(line)

      lines.slice(0, maxLines).forEach((lineText, index) => {
        ctx.fillText(lineText, centerX, startY + index * lineHeight)
      })
    },

    drawImageCover(ctx, image, x, y, width, height) {
      const imageRatio = image.width / image.height
      const boxRatio = width / height
      let sourceX = 0
      let sourceY = 0
      let sourceWidth = image.width
      let sourceHeight = image.height

      if (imageRatio > boxRatio) {
        sourceWidth = image.height * boxRatio
        sourceX = (image.width - sourceWidth) / 2
      } else {
        sourceHeight = image.width / boxRatio
        sourceY = (image.height - sourceHeight) / 2
      }

      ctx.drawImage(
        image,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        x,
        y,
        width,
        height
      )
    },

    drawImageContain(ctx, image, x, y, width, height) {
      const scale = Math.min(width / image.width, height / image.height)
      const drawWidth = image.width * scale
      const drawHeight = image.height * scale
      ctx.drawImage(
        image,
        x + (width - drawWidth) / 2,
        y + height - drawHeight,
        drawWidth,
        drawHeight
      )
    },

    roundRect(ctx, x, y, width, height, radius) {
      const safeRadius = Math.min(radius, width / 2, height / 2)
      ctx.beginPath()
      ctx.moveTo(x + safeRadius, y)
      ctx.arcTo(x + width, y, x + width, y + height, safeRadius)
      ctx.arcTo(x + width, y + height, x, y + height, safeRadius)
      ctx.arcTo(x, y + height, x, y, safeRadius)
      ctx.arcTo(x, y, x + width, y, safeRadius)
      ctx.closePath()
    },

    exportPoster(canvas) {
      return new Promise((resolve, reject) => {
        tt.canvasToTempFilePath({
          canvas,
          x: 0,
          y: 0,
          width: POSTER_WIDTH,
          height: POSTER_HEIGHT,
          destWidth: POSTER_WIDTH,
          destHeight: POSTER_HEIGHT,
          fileType: 'png',
          quality: 1,
          success: result => resolve(result.tempFilePath),
          fail: reject
        }, this)
      })
    },

    async savePosterToAlbum(filePath) {
      try {
        await promisify(tt.saveImageToPhotosAlbum, { filePath })
        return
      } catch (error) {
        const message = String((error && (error.errMsg || error.message)) || error || '')
        const permissionDenied = /auth deny|authorize|permission|system auth deny/i.test(message)
        if (!permissionDenied || /cancel/i.test(message)) throw error
      }

      const modal = await promisify(tt.showModal, {
        title: '需要相册权限',
        content: '请在设置中允许保存图片到相册。',
        confirmText: '去设置'
      })
      if (!modal.confirm) throw new Error('用户取消相册授权')

      const opened = await promisify(tt.openSetting)
      const authSetting = (opened && opened.authSetting) || {}
      if (authSetting['scope.album'] !== true && authSetting['scope.writePhotosAlbum'] !== true) {
        throw new Error('相册权限未开启')
      }
      await promisify(tt.saveImageToPhotosAlbum, { filePath })
    }
  }
})
