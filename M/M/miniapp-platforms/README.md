# 小程序平台版本

- `wechat/`: 当前微信原生小程序源码快照，可用微信开发者工具打开。
- `douyin/`: 由微信源码转换出的抖音原生小程序包，可用抖音开发者工具打开；首次导入后请在 `project.config.json` 填入抖音小程序 AppID。

重新生成：

```bash
node tools/build-miniapp-platforms.js
```

说明：

- 根目录仍保留现有微信工程，方便继续用原来的本地调试流程。
- 平台包用于开发者工具导入、预览和上传，默认连接线上接口与 CDN 静态资源，不需要同时启动本地后台。
- 平台包会通过 `packOptions.ignore` 排除 `assets/data/subpkg/*/assets` 等大资源目录，避免微信代码质量扫描报主包体积和图片/音频资源超限。
- 抖音包会转换 `.wxml/.wxss` 为 `.ttml/.ttss`，并把模板 `wx:` 指令与 JS `wx.*` API 改为抖音端写法。
- 抖音登录需要服务器配置 `DOUYIN_APP_ID` 和 `DOUYIN_APP_SECRET`；基础库 3.51.0 及以上的手机号动态令牌还需配置与开放平台应用公钥配套的 `DOUYIN_APP_PRIVATE_KEY`。微信登录继续使用原有 `WECHAT_APP_ID` 和 `WECHAT_APP_SECRET`。
- 抖音头像昵称授权使用 `tt.getUserProfile`，需在抖音开放平台隐私协议中声明 `jsapi.specialGetUserProfile` 权限；用户拒绝时仍可继续手机号登录。
- 抖音审核包不注册内测福利、周边领取和福利弹窗，并在 `utils/douyin-quiz-fallback.js` 内置轻量题库，线上配置不可用时仍可完成测试。
- 抖音邀请/海报二维码也使用 `DOUYIN_APP_ID` 和 `DOUYIN_APP_SECRET` 生成；未配置时会返回前端传入的 fallback 图。
