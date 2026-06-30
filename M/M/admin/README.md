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

## 与小程序前端对应

小程序已经使用以下全局配置：

```js
atlasConfigApi: 'http://127.0.0.1:3000/api/miniapp/atlas-config'
detailConfigApi: 'http://127.0.0.1:3000/api/miniapp/detail-config?id={id}'
resultConfigApi: 'http://127.0.0.1:3000/api/miniapp/result-config?type={type}'
```

如果要部署到服务器，把 `app.js` 里的 `API_BASE` 改成线上域名即可。

## 小程序码

本地未配置微信密钥时，接口会返回后台配置里的 `fallbackUrl`。

要真实生成小程序码，可以设置环境变量：

```bash
WECHAT_APP_ID=xxx WECHAT_APP_SECRET=xxx npm start
```

或在后台“二维码配置”里填写 AppID/AppSecret。

## 图片上传

管理端“图片上传”会把文件保存到 `admin/uploads/`，并返回可直接配置到小程序接口里的 URL。

生产环境建议替换为对象存储或 CDN URL。
