const { assetUrl } = require('../../../../utils/assets')

Component({
  data: {
    assets: {
      compact: assetUrl('/subpkg/beta-benefit/assets/card-frame/compact.png'),
      topLeft: assetUrl('/subpkg/beta-benefit/assets/card-frame/top-left.png'),
      top: assetUrl('/subpkg/beta-benefit/assets/card-frame/top.png'),
      topRight: assetUrl('/subpkg/beta-benefit/assets/card-frame/top-right.png'),
      left: assetUrl('/subpkg/beta-benefit/assets/card-frame/left.png'),
      center: assetUrl('/subpkg/beta-benefit/assets/card-frame/center.png'),
      right: assetUrl('/subpkg/beta-benefit/assets/card-frame/right.png'),
      bottomLeft: assetUrl('/subpkg/beta-benefit/assets/card-frame/bottom-left.png'),
      bottom: assetUrl('/subpkg/beta-benefit/assets/card-frame/bottom.png'),
      bottomRight: assetUrl('/subpkg/beta-benefit/assets/card-frame/bottom-right.png')
    }
  },
  properties: {
    compact: {
      type: Boolean,
      value: false
    }
  }
})
