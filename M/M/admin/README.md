# 大明衣冠局后台

这是配套小程序的 JavaScript 后台服务 + Vue 管理端。

## 启动

```bash
cd admin
npm start
```

默认地址：

- 后台管理端：`http://127.0.0.1:3000/admin/`
- 图鉴分类接口：`http://127.0.0.1:3000/api/miniapp/atlas-config`
- 详情页接口：`http://127.0.0.1:3000/api/miniapp/detail-config?id=mamian`
- 结果页接口：`http://127.0.0.1:3000/api/miniapp/result-config?type=elegant`
- 小程序码接口：`http://127.0.0.1:3000/api/miniapp/poster-qrcode`
- 邀请记录接口：`http://127.0.0.1:3000/api/miniapp/invite-records?inviterId=客户端标识`

## 测试

```bash
cd admin
npm test
```

测试套件覆盖小程序页面注册与路由、配置与存储服务、完整答题流程、后台鉴权与权限、全部主要接口、上传校验、并发写入和邀请记录等场景。

后台运行后还可以检查代码与配置引用的本地静态资源：

```bash
npm run test:assets
```

## 与小程序前端对应

小程序会按运行环境选择后台地址：

```js
开发者工具： http://127.0.0.1:3000
体验版 / 真机： https://dm.hanguanrj.cn
```

所以体验版看不到内容时，优先检查线上后台和静态资源是否已经同步发布。

```bash
cd admin
npm run check:online
```

如果需要生成线上发布包：

```bash
cd admin
npm run package:deploy
```

发布包会输出到 `output/deploy/`，其中包含后台接口、管理端、静态资源和当前本地配置。

## 多平台小程序包

根目录执行以下命令可生成微信/抖音两端源码快照：

```bash
node tools/build-miniapp-platforms.js
```

输出目录：

- `miniapp-platforms/wechat`：微信原生小程序包。
- `miniapp-platforms/douyin`：抖音原生小程序包，首次导入抖音开发者工具后需在 `project.config.json` 填入抖音小程序 AppID。

## 小程序码

本地未配置微信密钥时，接口会返回后台配置里的 `fallbackUrl`。

要真实生成小程序码，可以设置环境变量：

```bash
WECHAT_APP_ID=xxx WECHAT_APP_SECRET=xxx npm start
```

或在后台“二维码配置”里填写 AppID/AppSecret。

抖音端登录可设置：

```bash
DOUYIN_APP_ID=xxx DOUYIN_APP_SECRET=xxx DOUYIN_APP_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\\n..." npm start
```

抖音二维码会使用同一组 `DOUYIN_APP_ID` / `DOUYIN_APP_SECRET` 生成；未配置时返回前端传入的 fallback 图，避免误生成微信码。
抖音基础库 3.51.0 及以上的手机号动态令牌还需要配置 `DOUYIN_APP_PRIVATE_KEY`（也兼容 `TT_APP_PRIVATE_KEY`），内容应与开放平台“开发配置”中的应用公钥配套；环境变量内可使用 `\\n` 表示换行。

## 图片上传

管理端“图片上传”默认会把文件保存到服务器上传目录，并返回可直接配置到小程序接口里的 URL。

如果启用腾讯云 COS，后台上传图片、反馈截图、海报二维码会自动写入 COS；未配置 COS 时继续使用服务器本地上传目录。

服务器环境变量：

```bash
COS_ENABLED=true
COS_BUCKET=你的 Bucket 完整名称，例如 xxx-1250000000
COS_REGION=地域，例如 ap-guangzhou
COS_SECRET_ID=腾讯云 SecretId
COS_SECRET_KEY=腾讯云 SecretKey
COS_PUBLIC_BASE_URL=https://你的 COS 访问域名或 CDN 域名
CDN_PUBLIC_BASE_URL=https://你的 CDN 加速域名
COS_KEY_PREFIX=
COS_KEEP_LOCAL_BACKUP=true
```

说明：

- `COS_PUBLIC_BASE_URL` 是 COS 直连访问域名；如果没有单独 CDN，可以使用 COS 默认域名。
- `CDN_PUBLIC_BASE_URL` 是用户最终访问图片的 CDN 域名；填写后后台上传图片、反馈截图、海报二维码返回的 URL 会优先使用 CDN 域名。
- `COS_KEY_PREFIX` 可以留空；如填写 `daming-mini`，文件会上传到该目录前缀下。
- `COS_KEEP_LOCAL_BACKUP=true` 会在上传 COS 的同时保留服务器本地备份；确认稳定后可改为 `false`。
- 小程序需要把 COS/CDN 域名加入微信后台的 `downloadFile 合法域名`。

CDN 接入建议：

- 接口和后台管理仍使用 `https://dm.hanguanrj.cn`，不要对 `/api/` 做强缓存。
- 图片、字体和静态资源使用 CDN 域名，例如 `https://static.hanguanrj.cn` 或腾讯云分配的 CDN 加速域名。
- CDN 源站建议选择 COS Bucket，源站域名为 `daming-1429150374.cos.ap-chengdu.myqcloud.com`。
- CDN 域名必须配置 HTTPS，并加入微信公众平台的 `downloadFile 合法域名`。

历史资源迁移：

```bash
npm run cos:dry-run
npm run cos:migrate
```

正式迁移会把服务器上传目录上传到 COS，并把后台配置中引用的 `/uploads/...` 图片地址替换为 COS 地址，替换前会自动备份 `admin/data/config.json`。

## 真机字体

小程序启动时会通过 `wx.loadFontFace` 加载：

`/uploads/static/fonts/ming-wenkai-subset.woff`

字体文件位于 `admin/static/fonts/`，部署后台时必须一并发布。线上域名
`https://dm.hanguanrj.cn` 需要保持 HTTPS、允许跨域，并在微信公众平台配置为
合法的 downloadFile 域名。开发者工具使用本地后台，真机预览和真机调试使用线上域名。
## 数据库模式

后台默认仍使用 `admin/data/config.json` 与 `admin/data/analytics.json`，方便本地开发。

如需启用 MySQL：

```bash
cd admin
npm install
set DB_ENABLED=true
set DB_HOST=127.0.0.1
set DB_PORT=3306
set DB_NAME=ming_identity
set DB_USER=ming_app
set DB_PASSWORD=replace-with-strong-password
npm run db:migrate
npm start
```

数据库设计、建表 SQL 和迁移说明见：

- `admin/database/schema.mysql.sql`
- `admin/database/README.md`
- `docs/database-design.md`
