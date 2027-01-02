# 旧版代码归档

`legacy/jishou/` 是原独立急售平台 `xunjian_jishou` 的代码归档，来源：

`https://github.com/icymemory01/xunjian_jishou.git`

它只用于对照和回滚参考，不再运行。

当前运行的主站和急售区已经合并为一个 SvelteKit 应用：

- 主站：`sveltekit/src/routes/(main)/`
- 急售区：`sveltekit/src/routes/jishou/`
- 统一入口服务：`xunjian-sveltekit.service`
- 统一数据库：MySQL 数据库 `xunjian`
- 账号共用 `users` 表
- 急售业务表以 `jsq_` 开头

不要为急售区单独复制一个数据库；复制后会导致账号、登录、SSO、信用和审核数据分叉。

生产旧服务 `xunjian`、`xunjian-jishou` 已停止并禁用，旧 SQLite 文件只作为回滚备份保留。
