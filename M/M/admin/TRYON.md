# AI 试穿

微信与抖音共用详情页。后端接腾讯云 `ChangeClothes`（2022-12-29），默认关闭。
接口文档：https://cloud.tencent.com/document/product/1668/108532

## 开通

1. 在腾讯云开通模特换装，并为服务器子账号授权 `aiart:ChangeClothes`。
2. 在服务器 `admin/.env` 配置如下字段。密钥不进入 Git 或小程序包。

```dotenv
TRYON_ENABLED=true
TRYON_REGION=ap-guangzhou
# 可配置专用密钥；省略时复用 TENCENTCLOUD_SECRET_* 或 COS_SECRET_*。
TRYON_SECRET_ID=
TRYON_SECRET_KEY=
TRYON_USER_DAILY_LIMIT=3
TRYON_DAILY_LIMIT=20
```

3. 后台「图鉴管理」为每套服饰上传正面平铺试穿素材，选择类型并启用。
   图片宽高均大于512、小于3000像素，推荐900×1200。不要用人物穿着展示图替代平铺图。
4. 微信、抖音后台更新照片使用用途和第三方腾讯云处理说明。
   配置请求、上传、下载域名；私有结果使用 COS 桶域名的短时签名 URL，需列入下载域名。
5. 重启后端，分别真机验证授权、生成、相册保存、删除，再重新上传小程序提审。

## 接口

- GET `/api/miniapp/tryon/config?costumeId=...`：仅返回是否就绪及提示。
- POST `/api/miniapp/tryon/jobs?costumeId=...`：最多5MB照片二进制。
  需要 `x-tryon-consent: true`、`x-miniapp-platform: wechat|douyin`、`x-tryon-login-code`。
  服务端通过平台 `code2Session` 校验身份，返回任务 ID 与随机访问 token。
- GET / DELETE `/api/miniapp/tryon/jobs/:id`：必须在 `x-tryon-token` 中携带任务 token。

## 存储与额度

照片和结果使用私有 COS ACL、`private,no-store`，不走公共 CDN。
原照生成完成或失败后删除，结果24小时过期，每5分钟清理。
不保存照片在服务器本地，`admin/data/tryon-jobs.json` 只记录任务元数据与 token 哈希。
任务队列为单进程串行，额度按最近24小时统计；删除任务不能返还次数。
当前部署只支持一个后端进程。多进程需要先把队列和额度迁移到共享数据库/队列。
生产 COS 应额外为 `tryon-private/` 前缀配置生命周期自动过期，作为服务停机时的清理保障。
任务重启后标为失败，清理原照，不自动重复计费重试。
云端生成接口没有开通前，不接受任何试穿照片上传，不产生模型调用费用。
