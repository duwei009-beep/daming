# 大明身份测试小程序数据库与数据结构设计

本文档是从当前项目的 `admin/data/config.json`、`admin/data/analytics.json`、后台接口和小程序本地缓存结构整理出来的正式数据库设计。默认数据库为 MySQL 8.0+，字符集使用 `utf8mb4`。

配套建表 SQL：

- `admin/database/schema.mysql.sql`

## 1. 当前系统现状

当前项目没有传统数据库，主要依赖两个 JSON 文件：

- `admin/data/config.json`：页面配置、题目配置、身份配置、后台管理数据、测试记录、反馈、领取记录等。
- `admin/data/analytics.json`：埋点事件、邀请打开、测试完成、保存海报等事件。

小程序端还有一部分本地缓存：

- `clientId`：本地匿名用户标识。
- `ming_profile_type`：最近一次生成的身份类型。
- 测试记录、浏览历史、收藏记录、奖励弹窗已关闭/已领取状态等。

这种方式适合本地演示和快速开发，但正式上线后不适合承载真实用户、邀请、周边领取和发货流程。

## 2. 设计目标

这版数据库设计覆盖以下业务：

1. 小程序用户、匿名设备、微信 openid/unionid 绑定。
2. 八道身份测试题、答案选项、身份匹配规则。
3. 身份类型、身份揭晓页、身份卡、推荐服饰、海报配置。
4. 图鉴、服饰、收藏、浏览历史。
5. 邀请好友、好友完成测试、触发周边领取资格。
6. 周边活动、库存、领取资格、收货地址、发货状态。
7. 弹窗展示状态，避免用户重复看到同一个领取弹窗。
8. 意见反馈和反馈图片。
9. 后台账号、角色、权限、操作日志。
10. 静态资源/上传图片统一管理。
11. 埋点事件和日统计。
12. 小程序页面配置、协议/隐私/关于页面配置。

## 3. 总体模块拆分

| 模块 | 核心表 |
| --- | --- |
| 用户 | `users`, `user_devices`, `user_popup_states` |
| 身份测试 | `quiz_versions`, `quiz_questions`, `quiz_options`, `quiz_runs`, `quiz_answers` |
| 身份结果 | `identity_types`, `identity_tags`, `identity_result_profiles`, `identity_card_instances` |
| 图鉴/服饰 | `atlas_categories`, `atlas_items`, `atlas_item_assets`, `identity_recommended_outfits` |
| 收藏/历史 | `user_favorites`, `browse_history` |
| 邀请 | `invite_shares`, `invite_participants` |
| 周边领取 | `reward_campaigns`, `reward_items`, `reward_claims`, `reward_claim_addresses`, `reward_shipments` |
| 反馈 | `feedbacks`, `feedback_attachments` |
| 后台权限 | `admin_roles`, `admin_permissions`, `admin_role_permissions`, `admin_accounts`, `admin_sessions`, `admin_operation_logs` |
| 素材 | `assets` |
| 配置 | `app_config_entries`, `app_config_versions`, `legal_documents`, `poster_qrcode_cache` |
| 数据统计 | `analytics_events`, `analytics_daily_metrics` |

## 4. 核心业务关系

### 4.1 用户与设备

- `users` 存储已登录或已绑定微信身份的用户。
- `user_devices` 存储小程序端生成的 `clientId`，用于匿名用户也能记录测试、邀请、埋点。
- 一个用户可以绑定多个设备；一个设备同一时间只归属一个用户。

关系：

```text
users 1 ── n user_devices
users 1 ── n quiz_runs
users 1 ── n reward_claims
users 1 ── n user_favorites
```

### 4.2 测试题与身份结果

- `identity_types` 存 8 种身份，例如 `elegant`, `formal`, `scholar`, `heroic`。
- `quiz_versions` 用于题库版本管理，方便以后改题但保留历史记录。
- `quiz_questions` 存题目。
- `quiz_options` 存选项，每个选项指向一种身份类型和一个权重。
- `quiz_runs` 是用户的一次测试。
- `quiz_answers` 是每次测试里的 8 个答案。

关系：

```text
quiz_versions 1 ── n quiz_questions 1 ── n quiz_options
identity_types 1 ── n quiz_options
users/clientId 1 ── n quiz_runs 1 ── n quiz_answers
quiz_runs n ── 1 identity_types
```

### 4.3 身份揭晓页和身份卡

- `identity_result_profiles` 管理每种身份的结果页内容、人物图、文案、海报配置。
- `identity_tags` 管理身份卡上的标签。
- `identity_recommended_outfits` 管理“最适合你的明制穿搭”。
- `identity_card_instances` 存用户生成过的身份卡，可用于分享、海报、历史记录。

当前项目里这些数据大多在 `config.json -> results` 和 `config.json -> quiz.identityCards`。

### 4.4 邀请与周边领取

完整流程：

```text
用户 A 生成身份卡
  -> 分享身份卡二维码
  -> 生成 invite_shares
好友 B 扫码进入
  -> 生成/更新 invite_participants.opened_at
好友 B 完成测试
  -> 更新 invite_participants.completed_at
  -> 创建 reward_claims 领取资格
用户 A 再进入任意页面
  -> 查询 pending reward_claims
  -> 显示领取周边弹窗
用户 A 点击立即领取
  -> 进入收货信息页
  -> 提交 reward_claim_addresses
后台审核/发货
  -> 更新 reward_claims / reward_shipments
```

关系：

```text
invite_shares 1 ── n invite_participants
invite_participants 1 ── 0/1 reward_claims
reward_campaigns 1 ── n reward_items
reward_campaigns 1 ── n reward_claims
reward_claims 1 ── 1 reward_claim_addresses
reward_claims 1 ── n reward_shipments
```

## 5. 关键状态枚举

### 5.1 `reward_claims.status`

| 状态 | 含义 |
| --- | --- |
| `pending_address` | 已获得资格，等待填写地址 |
| `address_submitted` | 用户已提交收货信息 |
| `auditing` | 后台审核中 |
| `approved` | 审核通过 |
| `rejected` | 审核拒绝 |
| `to_ship` | 待发货 |
| `shipped` | 已发货 |
| `completed` | 已完成 |
| `cancelled` | 已取消 |

### 5.2 `reward_claims.popup_status`

| 状态 | 含义 |
| --- | --- |
| `pending` | 有资格但还未展示弹窗 |
| `shown` | 已展示弹窗 |
| `claimed` | 用户已点击领取 |
| `dismissed` | 用户点击稍后再说 |
| `expired` | 资格过期或活动结束 |

### 5.3 `quiz_runs.status`

| 状态 | 含义 |
| --- | --- |
| `started` | 已开始测试 |
| `completed` | 已完成测试 |
| `abandoned` | 中途退出 |
| `deleted` | 用户/后台删除 |

## 6. 前后端主要数据结构

下面是建议 API 返回给小程序端的数据结构，不要求数据库字段完全一一暴露。

### 6.1 用户登录结果

```js
{
  user: {
    id: "uuid",
    openid: "wx-openid",
    nickname: "江南小荷",
    avatarUrl: "https://...",
    phone: "",
    status: "normal"
  },
  clientId: "client-xxxx",
  token: "miniapp-session-token"
}
```

### 6.2 测试配置

```js
{
  quizVersion: 1,
  landing: {},
  answerPage: {},
  limitedReward: {},
  identityCards: [
    {
      type: "elegant",
      title: "江南士族小姐",
      image: "/assets/...",
      theme: {}
    }
  ],
  questions: [
    {
      id: "q1",
      title: "如果一觉醒来身在大明...",
      titleLines: ["如果一觉醒来身在大明，", "你最想把人生落在哪一处风景里？"],
      tipTitle: "小贴士",
      tipText: "第一眼心动的地方...",
      options: [
        {
          id: "option-uuid",
          label: "A",
          text: "江南园林 · 小桥听雨，花影入帘",
          image: "/assets/images/quiz/quiz-option-garden.jpg",
          type: "elegant",
          weight: 1
        }
      ]
    }
  ]
}
```

### 6.3 提交测试记录

```js
{
  clientId: "client-xxxx",
  userId: "uuid 或空",
  runId: "run-xxxx",
  quizVersion: 1,
  source: "quiz-page",
  startedAt: "2026-07-31T12:00:00.000Z",
  completedAt: "2026-07-31T12:00:14.000Z",
  durationSeconds: 14,
  answers: [
    {
      questionId: "q1",
      optionId: "option-uuid",
      answer: "边关驿站 · 长风烈马，天地辽阔",
      type: "heroic"
    }
  ],
  result: {
    type: "heroic",
    title: "武职少年",
    matchPercent: 86
  }
}
```

### 6.4 身份结果页配置

```js
{
  page: {
    backgroundImage: "/subpkg/assets/images/quiz/quiz-reveal-bg.jpg",
    retestButtonImage: "/assets/images/quiz/result-retest-button.png",
    shareButtonImage: "/assets/images/quiz/result-share-button.png"
  },
  profile: {
    type: "heroic",
    title: "武职少年",
    subtitle: "长风在袖，策马山河。",
    sceneLabel: "边关山河景致",
    heroImage: "/subpkg/assets/...",
    characterImage: "/subpkg/assets/...",
    tagImages: [],
    outfits: [],
    interpretation: []
  }
}
```

### 6.5 周边领取弹窗

```js
{
  visible: true,
  claim: {
    id: "claim-uuid",
    claimNo: "RC202607310001",
    title: "恭喜你！",
    subtitle: "你邀请的好友已完成身份测试",
    friendNickname: "云想衣裳花想容",
    friendAvatar: "https://...",
    rewardTitle: "限量周边领取资格",
    rewardName: "定制大明皇帝、皇后 Q版钥匙扣",
    rewardImage: "/uploads/...",
    remainingText: "剩余 198 份",
    buttonText: "立即领取周边",
    laterText: "稍后再说"
  }
}
```

### 6.6 提交领取信息

```js
{
  claimId: "claim-uuid",
  receiverName: "张三",
  phone: "13800138000",
  province: "广东省",
  city: "深圳市",
  district: "南山区",
  regionCode: "440305",
  detailAddress: "科技园 xxx 号",
  remark: "工作日收货"
}
```

## 7. 现有 JSON 到数据库的迁移映射

| 当前位置 | 目标表 |
| --- | --- |
| `quiz.identityCards` | `identity_types` |
| `quiz.questions` | `quiz_versions`, `quiz_questions`, `quiz_options` |
| `quiz.limitedReward` | `reward_campaigns`, `reward_items`, `app_config_entries` |
| `results.resultPage` | `app_config_entries` |
| `results.resultPage.revealComplete` | `app_config_entries` 或 `identity_result_profiles.reveal_json` |
| `results.profiles` | `identity_result_profiles`, `identity_tags`, `identity_recommended_outfits` |
| `atlas` | `atlas_categories`, `atlas_items`, `app_config_entries` |
| `details` | `atlas_items.content_json` 或独立详情配置 |
| `mine.user` | `app_config_entries` |
| `mine.favorites` | 初始演示数据，可迁移到 `atlas_items` |
| `mine.records` / `mine.features` | `app_config_entries` |
| `adminManagement.users` | `users` |
| `adminManagement.testRecords` | `quiz_runs`, `quiz_answers` |
| `adminManagement.feedbacks` | `feedbacks`, `feedback_attachments` |
| `adminManagement.roles` | `admin_roles`, `admin_permissions`, `admin_role_permissions` |
| `adminManagement.accounts` | `admin_accounts` |
| `adminManagement.logs` | `admin_operation_logs` |
| `adminManagement.rewardClaims` | `reward_claims`, `reward_claim_addresses`, `reward_shipments` |
| `qrcode` | `poster_qrcode_cache`, `app_config_entries` |
| `analytics.json.events` | `analytics_events` |

## 8. 建议接口拆分

### 8.1 小程序接口

| 接口 | 说明 |
| --- | --- |
| `POST /api/miniapp/users/login` | 登录/注册/绑定设备 |
| `GET /api/miniapp/quiz-config` | 获取已发布题库和页面配置 |
| `POST /api/miniapp/test-records` | 保存测试记录和答案 |
| `GET /api/miniapp/test-records` | 查询我的测试记录 |
| `DELETE /api/miniapp/test-records/:id` | 删除测试记录 |
| `GET /api/miniapp/result-config` | 获取身份结果页配置 |
| `POST /api/miniapp/invite-shares` | 创建分享邀请 |
| `POST /api/miniapp/invite-opens` | 记录好友打开 |
| `GET /api/miniapp/invite-records` | 获取邀请记录 |
| `GET /api/miniapp/reward-popup` | 查询是否展示领取弹窗 |
| `POST /api/miniapp/reward-claims/:id/popup-claim` | 用户点击立即领取 |
| `POST /api/miniapp/reward-claims/:id/address` | 提交收货信息 |
| `POST /api/miniapp/feedbacks` | 提交反馈 |
| `POST /api/miniapp/analytics/events` | 批量上报埋点 |

### 8.2 后台接口

| 接口 | 说明 |
| --- | --- |
| `POST /api/admin/auth/login` | 后台登录 |
| `GET /api/admin/auth/me` | 当前管理员信息 |
| `GET/PUT /api/admin/quiz` | 题库管理 |
| `GET/PUT /api/admin/identities` | 身份配置管理 |
| `GET/PUT /api/admin/results/page` | 结果页公共配置 |
| `GET/PUT /api/admin/atlas` | 图鉴管理 |
| `GET /api/admin/users` | 用户管理 |
| `GET /api/admin/test-records` | 测试记录 |
| `GET/PATCH /api/admin/reward-claims/:id` | 领取记录审核/处理 |
| `GET/PATCH /api/admin/feedbacks/:id` | 反馈处理 |
| `GET/PUT /api/admin/roles` | 角色权限 |
| `GET/PUT /api/admin/accounts` | 后台账号 |
| `GET /api/admin/analytics` | 数据统计 |
| `POST /api/admin/upload` | 素材上传 |

## 9. 索引策略

重点索引已经放在 SQL 里，主要服务这些场景：

- 用户维度查询：`users.openid`, `user_devices.client_id`
- 测试记录分页：`quiz_runs(user_id, created_at)`, `quiz_runs(client_id, created_at)`
- 测试结果统计：`quiz_runs(result_identity_code)`, `quiz_answers(identity_code)`
- 邀请关系查询：`invite_shares.invite_id`, `invite_participants(invite_id, invitee_client_id)`
- 领取记录后台筛选：`reward_claims(campaign_id, status, created_at)`, `reward_claims(client_id, created_at)`
- 弹窗查询：`reward_claims(popup_status, created_at)`, `user_popup_states(client_id, popup_type, target_id)`
- 埋点统计：`analytics_events(name, event_date)`, `analytics_events(client_id, occurred_at)`

## 10. 上线前推荐迁移步骤

1. 保留现有 JSON 读写逻辑，先新增 MySQL 连接。
2. 跑一次迁移脚本，把 `config.json` 和 `analytics.json` 导入数据库。
3. 后台接口先改成“读数据库，失败时回退 JSON”。
4. 小程序写入类接口改成写数据库。
5. 验证后台配置、测试流程、邀请流程、领取流程。
6. 关闭 JSON 写入，只保留为备份导出。
7. 增加定时备份和操作日志。

## 11. 推荐环境变量

```bash
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=ming_identity
DB_USER=ming_app
DB_PASSWORD=replace-with-strong-password
DB_POOL_MIN=2
DB_POOL_MAX=10
```

正式环境建议再增加：

```bash
JWT_SECRET=replace-with-random-secret
PUBLIC_BASE_URL=https://dm.hanguanrj.cn
UPLOAD_DIR=/var/www/ming-uploads
WECHAT_APP_ID=...
WECHAT_APP_SECRET=...
```

## 12. 设计取舍

这版设计没有把所有页面视觉配置都拆成极细字段，而是采用“核心业务结构化 + 页面视觉 JSON 化”的方式：

- 用户、测试、邀请、领取、发货、权限、埋点必须结构化。
- 页面背景、按钮图、标签图、文案组合可以放在 JSON 配置里。

这样做的好处是：

- 后台页面继续灵活配置，不会因为 UI 经常调整就频繁改表。
- 核心业务数据可以可靠查询、筛选、统计和审计。
- 后面接订单、发货、短信、客服系统时不会推倒重来。

