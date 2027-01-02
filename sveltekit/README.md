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
XUNJIAN_SSO_SECRET=至少32位共享密钥
XUNJIAN_JISHOU_ORIGIN=https://xunjian-jishou.wwyl-room.cn
XUNJIAN_JISHOU_SSO_PATH=/auth/sso
XUNJIAN_MAIN_ORIGIN=https://xunjian.wwyl-room.cn
XUNJIAN_MAIN_SSO_PATH=/auth/sso-xunjian
XUNJIAN_PROJECT_SMS_MODE=demo
XUNJIAN_SMS_ROUND_INTERVAL_MINUTES=30
XUNJIAN_PUBLIC_ORIGIN=https://xunjian.wwyl-room.cn
XUNJIAN_AI_API_KEY=...
XUNJIAN_AI_BASE_URL=https://api.deepseek.com/v1
XUNJIAN_AI_MODEL=deepseek-chat
XUNJIAN_UPLOADS_DIR=/opt/xunjian/server/uploads
```

短信通道支持 `demo` 和 `webhook`；`webhook` 另需 `XUNJIAN_PROJECT_SMS_WEBHOOK_URL`、可选 `XUNJIAN_PROJECT_SMS_WEBHOOK_TOKEN`。

生产 env 在服务器 `/opt/xunjian-sveltekit/.env`，由 systemd `EnvironmentFile` 加载。当前预览阶段为了留在预览链路，`XUNJIAN_JISHOU_ORIGIN` 临时指向主域、`XUNJIAN_JISHOU_SSO_PATH=/jishou/auth/sso`；正式切换急售域名后改回上例。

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
- 主站密码登录、短信验证码登录、找回密码、退出、个人中心
- 主站发布项目（进入待核验）
- 个人 / 企业注册（演示验证码，可直接显示；企业注册支持新建企业和加入已有企业待审批）
- 管理员申请提交与总管理审批
- 企业创建、加入申请、邀请、退出申请、第一负责人转交
- 管理员工作台：项目 / 供应商 / 货源 / 信用线索 / 企业 / 管理员申请审批操作
- 企业后台：审批加入 / 退出、发送邀请、转交第一负责人
- 企业后台：供应商入驻、供应商核验状态、新增 / 编辑 / 删除货源挂单
- 项目详情：匹配已核验货源、企业提交报价、项目方锁定供货、发布方移除待核验项目
- 项目短信：按供应商距离 / 完整供货能力生成多轮通知、发送、下一轮、停止、响应链接
- 文件上传：标书 / 货源图片上传、登录后访问附件、旧上传目录兼容
- AI 小寻：平台问答、招标文本解析、货源描述润色
- 信用中心：提交信用线索 / 信用档案更新申请、查看我的提交
- 管理员商会公告导入：公开 HTML 抓取、标题 / 来源 / 日期 / 摘要解析、写入企业信用档案
- 急售首页、急售列表、急售详情、登录、发布急售
- 急售详情：收藏、联系卖家、留言 / 采购意向、举报 / 标记存疑、我的留言
- 急售卖家中心：咨询回复、编辑货源、下架、申诉、重新上架 / 续期、VIP 申请、信用记录
- 急售运营：申诉通过 / 驳回、强制下架、举报核验 / 驳回、VIP 审批、行情规则更新、卖家违规记录
- 主站与急售区双向 SSO（主站“急售”入口、急售区“常规货源”入口）

## 尚未迁移的旧功能

以下旧功能仍在旧站（SQLite）中，迁移版尚未替代：

- 阿里云短信 / 阿里云 OTP 直连（当前短信支持 demo / webhook，OTP 为演示）
- 急售信用事件申诉等剩余运营细节

## 生产切换与回滚

主域名与急售域名已由 Nginx 直接代理到 `127.0.0.1:8790`，旧 SQLite 服务 `xunjian`、`xunjian-jishou` 已停止。

切换时执行：
- 冻结旧站写入并停止旧服务
- SQLite 备份：`/opt/xunjian/backups/sqlite-cutover-20270102-110623.db`
- MySQL 切换前备份：`/opt/xunjian/backups/mysql-pre-cutover-20270102-110623.sql`
- 以 SQLite 备份重新全量迁移 MySQL
- 更新 SSO 配置，主站与急售区恢复双向 SSO
- Nginx 主站与急售配置切换，旧配置已备份
- 切换后 MySQL 备份：`/opt/xunjian/backups/mysql-post-cutover-20270102-110707.sql`

回滚方式：
1. 恢复 Nginx 配置 `/opt/xunjian/backups/nginx-main-pre-cutover-20270102-110646.conf` 和 `/opt/xunjian-jishou/backups/nginx-jishou-pre-cutover-20270102-110646.conf`
2. `nginx -t && systemctl reload nginx`
3. `systemctl enable --now xunjian xunjian-jishou`
4. 恢复 MySQL 备份 `/opt/xunjian/backups/mysql-pre-cutover-20270102-110623.sql`（仅当需要回滚切换期间数据时）

切换后不再使用预览 Cookie。
