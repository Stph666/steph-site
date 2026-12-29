# Steph · 全栈个人网站（steph-site）

个人博客、项目作品与生活短记的全栈站点：面向读者的 **SSR 公共门户**、面向站主的 **三栏写作后台**，以及统一的 **Spring Boot 内容 API**。

- 仓库地址：https://github.com/Stph666/steph-site
- 旧版静态站（Astro 6 + Sveltia CMS）已完整保留在远端 Git tag **`astro-static-v1`**（`git checkout astro-static-v1` 可回看）。

## 技术栈

| 模块 | 位置 | 技术选型 |
| --- | --- | --- |
| 公共门户 | `apps/web` | Nuxt 3（SSR）· Vue 3 · TypeScript · Tailwind CSS v4 · GSAP（首页动效） |
| 管理后台 | `apps/admin` | Vue 3 · Vite · TypeScript · Tailwind CSS · Vue Router · Pinia · Axios · CodeMirror 6（Ghost 风格三栏写作） |
| 后端服务 | `backend` | Spring Boot 3.3 · JDK 21 · Spring Security · Spring Session JDBC · Spring Data Redis · MyBatis-Plus · Flyway |
| 共享渲染 | `packages/markdown` | markdown-it + Shiki 语法高亮（SSR 异步、后台预览同步回退）+ sanitize-html 严格白名单 |
| 数据与缓存 | — | MySQL 9（唯一内容源）· Redis（公开内容缓存 + 登录失败限流） |

## 目录结构

```text
apps/
  web/          Nuxt 3 公共门户（/、/blog、/projects、/fragments、/about、/preview、/rss.xml、/sitemap.xml）
  admin/        Vue 3 后台 SPA（构建 base 与本地路由均为 /admin/）
backend/        Spring Boot API、Flyway 迁移、Dockerfile
deploy/         Nginx 网关配置与后台静态构建镜像 Dockerfile
packages/
  markdown/     前后台共用的 Markdown 渲染与安全白名单
scripts/        一键本地编排、构建包装、内容迁移、E2E 与动效验收脚本
licenses/       Inter / Inter Tight 的 SIL OFL 1.1 许可证全文
docs/           架构说明与设计规格
```

## 本地开发（推荐方式）

### 前置环境

- **Node.js 22+** 与 npm
- **JDK 21**（脚本自动定位 JAVA_HOME / PATH；非标准安装路径可在 `.env` 中配置 `JAVA21_HOME`）
- **Maven 3.9+**（脚本支持 `mvn` 在 PATH 或常见安装目录自动查找）
- **MySQL 8.4+/9.x** 本地服务已启动，并预先建好空库（默认库名 `steph_site`，字符集 `utf8mb4`）：
  `CREATE DATABASE steph_site DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
- **Redis**：本机若已安装 `redis-server.exe`，`npm run dev` 会用**独立目录、独立端口密码**拉起一个隔离的开发实例，不改写你的 Redis 原配置和 `dump.rdb`（可通过 `.env` 的 `REDIS_SERVER_PATH` 指定可执行文件路径）。

### 配置 `.env`

复制 `.env.example` 为仓库根目录的 `.env`（`.env` 已被 `.gitignore` 忽略，**绝不提交**），至少填写：

- `MYSQL_PASSWORD`：本地 MySQL root（或对应账号）密码；
- `REDIS_PASSWORD`：本地开发 Redis 密码（随机强密码）；
- `ADMIN_INITIAL_PASSWORD`：首次启动时创建的初始管理员密码（仅在 `users` 表为空时生效）；
- `APP_PREVIEW_SECRET`：签名预览链接用的 HMAC 密钥（建议 32 位以上随机字符串）。

### 一键启动

```bash
npm install
npm run dev
```

`npm run dev` 通过 `scripts/dev-up.mjs` 同时拉起 Redis、Spring Boot、Nuxt SSR 与 Admin Vite，并给日志加上 `[api]` / `[web]` / `[admin]` 前缀；按 `Ctrl+C` 会结束整棵进程树。

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| 公共门户 | http://localhost:3000 | Nuxt SSR 开发服务器 |
| 管理后台 | http://localhost:5173/admin/ | Vite dev，`/api` 与 `/uploads` 代理到 8080 |
| 后端健康检查 | http://localhost:8080/api/v1/public/site | Spring Boot |

后台默认初始账号为 `admin`（或 `.env` 中的 `ADMIN_INITIAL_USERNAME`），**初始密码请查看你自己本地 `.env` 中的 `ADMIN_INITIAL_PASSWORD`**（不在文档与聊天中记录明文）。首次登录后建议立即在后台右上角「账号安全」修改密码。

### 从旧 Markdown 导入文章（可选）

仓库中的历史 Markdown 已迁移至 MySQL。若以后需要把外部 frontmatter Markdown 批量导入：

```bash
npm run migrate -- --src D:\path\to\legacy-content
```

`--src` 指向包含 `blog/`、`projects/`、`fragments/` 子目录（`.md` 文件带 YAML frontmatter）的父目录；不传时默认读取旧版 `src/content`。脚本按文件名生成 slug 并跳过数据库中已存在的 slug（幂等），目录不存在时会提示并跳过。**迁移完成后内容只存于 MySQL，后台编辑不再写回 Markdown 源文件。**

## Docker Compose 一体化运行

> 网关容器同时托管公共站反向代理、`/admin/` 后台静态产物与 `/api` 反向代理，浏览器只面对同一个源，不存在跨域问题。

```bash
cp .env.docker.example .env   # 按实际填写强密码（Windows PowerShell 用 Copy-Item）
docker compose --env-file .env up --build -d
```

- 公共站：`http://localhost:8088`（可通过 `DOCKER_GATEWAY_PORT` 修改）
- 后台：`http://localhost:8088/admin/`
- 上传文件持久化在 `uploads-data` 卷，数据库与缓存分别在 `mysql-data`、`redis-data` 卷；MySQL/Redis 不暴露宿主端口。
- 对外 HTTPS 部署时把 `COOKIE_SECURE=true` 并在网关/外层反代开启 TLS。

## 测试、检查与构建

```bash
npm test            # packages/markdown 单元测试（渲染、白名单、同步/异步一致）
npm run typecheck   # markdown tsc + admin vue-tsc + web nuxi typecheck
npm run lint        # ESLint（JS/TS/Vue）
npm run test:backend # Spring Boot 测试（单测 + 独立测试库 steph_site_test 集成测试）
npm run build       # 依次构建共享包、后台静态产物、公共站 SSR 产物

# 以下验收脚本需要三端已在本地运行（npm run dev），会自动创建并在结束后清理测试数据：
npm run test:e2e    # 全链路 API + 真实浏览器后台写作/自动保存/发布/回收站验收
npm run test:motion # 首页句号演员动效采样、主题切换、reduced-motion、无 JS SSR 与移动端溢出验收
```

## 设计要点

- **小而美的门户**：首页为左右双栏（左侧粘性大标题与句号动效、右侧精选内容流），无 Motion Lab / Motion Studio / 重播按钮。句号紫色方块演员在 2.22s 内完成落点—挤压—回弹—静止闭环，随后紫色方块与真实文本句号在同一位置互换（几何对齐由自动测试逐帧验证 ≤2px 偏差）。
- **统一浅/深主题**：默认浅色，右上角可手动切换并写入 `localStorage`（`steph-theme`），紫色强调色两主题统一 `#b593ff`；尊重 `prefers-reduced-motion` 直接呈现终态；禁用 JS 时 SSR HTML 内容完整可读。
- **Ghost 风后台**：左栏状态与类型筛选、中栏内容列表、右栏 CodeMirror 6 Markdown 编辑 + 220ms 防抖实时预览，右侧抽屉管理 slug/标签/封面/SEO 设置，支持自动保存、手动保存、版本乐观锁冲突提示、历史快照回滚、定时发布、回收站与恢复、标签管理与图床上传。
- **私密内容安全**：`visibility=PRIVATE` 的条目不会出现在任何公开列表、详情、标签计数、sitemap、RSS 或公开统计中；`DRAFT`/`SCHEDULED`/`ARCHIVED` 非 `PUBLISHED` 状态同样对外不可见；预览通过带过期时间的 HMAC token 访问并设置 `Cache-Control: no-store`、`X-Robots-Tag: noindex, nofollow`。
- **登录与 CSRF 防护**：Session 存于 JDBC（多实例可共享），Cookie `HttpOnly` + `SameSite=Lax`；非安全方法要求 CSRF Token；登录失败在 Redis 计数限流；密码使用 BCrypt 存储。公开读接口通过 Redis 缓存加速，后台写操作自动失效相关缓存。

## 字体与许可

源码以 [MIT License](./LICENSE) 开源。Inter 与 Inter Tight 字体遵循 SIL Open Font License 1.1，完整文本见 [`licenses/`](./licenses/) 与 [`THIRD_PARTY_LICENSES.md`](./THIRD_PARTY_LICENSES.md)。
