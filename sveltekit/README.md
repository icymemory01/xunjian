# 寻建 SvelteKit + MySQL 迁移版

这是寻建主站与急售区的 SvelteKit 全栈迁移工程。使用一个 SvelteKit 应用同时承载两个站点：

- 主站：`xunjian.wwyl-room.cn`，根路径 `/`
- 急售区：`xunjian-jishou.wwyl-room.cn`，通过 `src/hooks.js` 的 `reroute` 映射到 `/jishou/*`
- 本地开发时可直接访问 `/jishou` 路径预览急售区

## 技术结构

- SvelteKit 3 / Svelte 5 / Vite 8
- `@sveltejs/adapter-node`
- MySQL 8 + `mysql2/promise`
- 数据库结构：`src/lib/server/schema.sql`
- 数据库连接：`src/lib/server/db.js`
- 登录 / 会话 / 急售会话 / SSO 基础函数：`src/lib/server/auth.js`
- 主站状态读取与统计：`src/lib/server/state.js`
- 急售货源查询：`src/lib/server/jishou.js`

## 环境变量

本地开发和生产都通过进程环境变量读取 MySQL 配置：

```dotenv
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=xunjian_app
MYSQL_PASSWORD=...
MYSQL_DATABASE=xunjian
MYSQL_POOL_SIZE=10
XUNJIAN_OPERATOR_IDENTIFIERS=手机号或邮箱
```

生产 env 在服务器 `/opt/xunjian-sveltekit/.env`，由 systemd `EnvironmentFile` 加载。

## 开发

```sh
pnpm install
pnpm check
pnpm dev
```

本地若连接生产 MySQL，可先建立 SSH 隧道，把 `MYSQL_PORT` 指向隧道端口。

## 构建

```sh
pnpm check
pnpm build
```

生产运行：

```sh
node build
```

## 数据迁移

`scripts/migrate-sqlite-to-mysql.mjs` 将现有 SQLite 表迁移到 MySQL，包括：

- 账号、企业、企业请求、会话、SSO 令牌、meta
- 项目、供应商、企业信用档案、黑名单、报价、锁定、信用线索
- 急售货源、咨询、联系、收藏、举报、VIP、列表事件、信用事件
- 短信发送记录与急售价格参考

用法示例：

```sh
SQLITE_PATH=... MYSQL_DATABASE=xunjian pnpm exec node scripts/migrate-sqlite-to-mysql.mjs
```

迁移前必须用 `VACUUM INTO` 备份 SQLite；当前生产迁移前备份为 `/opt/xunjian/backups/pre-svelte-20270102-100036.db`。

## 当前已迁移范围

- 主站首页、项目大厅、项目详情、货源大厅、信用中心、智能匹配
- 主站密码登录、退出、个人中心、企业后台只读
- 主站发布项目（进入待核验）
- 管理员工作台只读队列
- 急售首页、急售列表、急售详情、登录、发布急售
- 急售卖家中心只读、运营审核只读

## 尚未迁移的旧功能

以下旧功能仍在旧站（SQLite）中，迁移版尚未替代：

- 个人 / 企业注册、验证码登录、找回密码
- 企业创建 / 加入 / 邀请 / 退出、管理员审批与管理员申请
- 项目审核、供应商 / 货源 / 信用线索审批的操作按钮
- 供应商创建与货源挂单
- 报价、锁定供货、信用线索提交
- 短信分轮通知、AI 助手、标书识别、文件上传、公告抓取
- 主站与急售区的完整双向 SSO

因此当前生产策略是：旧站继续对外提供服务；SvelteKit 版通过预览 Cookie 并行验证，暂不切换主域名。

## 生产预览

服务：`xunjian-sveltekit.service`，监听 `127.0.0.1:8790`。

Nginx 已配置预览 Cookie：

- 打开 `https://xunjian.wwyl-room.cn/__preview` 后访问主站预览
- 打开 `https://xunjian-jishou.wwyl-room.cn/__preview` 后访问急售区预览
- 访问 `/__preview-off` 清除当前域名的预览 Cookie
- 不带 Cookie 时仍然访问旧站

注意：预览版读写的是 MySQL，旧站读写的是 SQLite；预览期间两套数据会分叉。预览写入不会回写 SQLite，旧站写入也不会同步 MySQL。正式切换前需要冻结旧站写入并做一次最终增量迁移。
