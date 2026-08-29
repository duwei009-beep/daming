# 数据库接入说明

当前后台已经支持两种运行模式：

1. 默认模式：继续使用 `admin/data/config.json` 和 `admin/data/analytics.json`。
2. MySQL 模式：配置数据库环境变量后，核心业务数据优先读写 MySQL。

这样做是为了保证本地开发不被数据库环境阻塞，同时可以平滑迁移到正式数据库。

## 1. 安装依赖

```bash
cd admin
npm install
```

新增的数据库依赖是：

```json
"mysql2": "^3.11.5"
```

如果没有启用数据库，后台不会加载 `mysql2`，现有本地后台仍然可以正常运行。

## 2. 创建数据库账号

示例：

```sql
CREATE DATABASE IF NOT EXISTS ming_identity
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;

CREATE USER IF NOT EXISTS 'ming_app'@'%' IDENTIFIED BY 'replace-with-strong-password';
GRANT ALL PRIVILEGES ON ming_identity.* TO 'ming_app'@'%';
FLUSH PRIVILEGES;
```

## 3. 环境变量

最少配置：

```bash
DB_ENABLED=true
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=ming_identity
DB_USER=ming_app
DB_PASSWORD=replace-with-strong-password
```

也可以使用连接串：

```bash
DATABASE_URL=mysql://ming_app:replace-with-strong-password@127.0.0.1:3306/ming_identity
```

如果你希望数据库连不上就直接启动失败，可以加：

```bash
DB_REQUIRED=true
```

本地开发建议不要开 `DB_REQUIRED`，这样数据库没启动时会自动回退 JSON。

## 4. 建表

建表 SQL：

```bash
admin/database/schema.mysql.sql
```

迁移脚本也会自动执行建表，所以一般直接跑迁移即可。

## 5. 从现有 JSON 迁移到 MySQL

```bash
cd admin
npm run db:migrate
```

迁移脚本会读取：

- `admin/data/config.json`
- `admin/data/analytics.json`

并导入：

- 身份类型
- 题库版本、题目、选项
- 身份结果页配置
- 页面配置
- 用户
- 测试记录
- 反馈
- 周边领取记录
- 埋点事件

迁移是非破坏式的：不会清空表，会尽量 `INSERT` / `UPDATE` 已存在数据。

## 6. 当前已接入数据库的接口

数据库启用且连接可用时，以下接口优先走 MySQL：

### 小程序端

- `POST /api/miniapp/analytics/events`
- `GET /api/miniapp/reward-popup`
- `POST /api/miniapp/reward-popup/:id/claim`
- `POST /api/miniapp/users/login`
- `POST /api/miniapp/test-records`
- `GET /api/miniapp/test-records`
- `DELETE /api/miniapp/test-records`
- `POST /api/miniapp/feedbacks`

### 后台端

- `GET /api/admin/analytics`
- `GET /api/admin/test-records`
- `GET /api/admin/reward-claims`
- `PUT /api/admin/reward-claims/:id`
- `GET /api/admin/feedbacks`
- `PUT /api/admin/feedbacks/:id`
- `GET /api/admin/management`

后台账号、角色、页面配置目前仍保留 JSON 存储，避免一次性迁移影响登录和配置编辑。

## 7. 健康检查

访问：

```bash
GET /api/health
```

会返回数据库状态：

```json
{
  "code": 0,
  "data": {
    "ok": true,
    "publicBaseUrl": "http://127.0.0.1:3000",
    "database": {
      "enabled": true,
      "available": true,
      "database": "ming_identity",
      "host": "127.0.0.1",
      "port": 3306,
      "error": ""
    }
  }
}
```

## 8. 文件说明

- `admin/server/db.js`：MySQL 连接池、建表执行器。
- `admin/server/business-store.js`：用户、测试记录、反馈、领取记录等业务数据读写。
- `admin/server/analytics-store.js`：埋点 JSON/MySQL 双模式。
- `admin/scripts/migrate-json-to-mysql.js`：JSON 到 MySQL 的迁移脚本。
- `admin/database/schema.mysql.sql`：完整建表 SQL。

