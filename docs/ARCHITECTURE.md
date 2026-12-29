# 架构说明 · Steph 全栈 Monorepo

## 1. 总体结构

仓库采用 npm workspaces 管理的单仓多包结构，职责边界如下：

```text
apps/web (Nuxt 3 SSR)  ──┐
                         ├── HTTP /api/v1/** ──► backend (Spring Boot 3.3) ──► MySQL 9 (唯一内容源)
apps/admin (Vue 3 SPA) ──┘         │                                      └─► 本地磁盘 uploads/
                                   ├─ Redis：公开读缓存 (cache-aside) + 登录失败限流
                                   └─ Spring Session JDBC：后台会话持久化

packages/markdown ──► 同时被 apps/web（SSR 与客户端）与 apps/admin（实时预览）引用
```

- **MySQL 是唯一内容源**：所有文章、项目、短记（含公开、草稿、定时发布、归档、私密与回收站）统一存放在 `entries` 表。公共门户不写任何内容，后台编辑只通过 API 更新数据库。
- **共享渲染不跨库**：`packages/markdown` 的默认入口（`@steph/markdown`）只提供同步纯函数渲染（markdown-it + sanitize-html 白名单 + 轻量代码块转义），不含任何 Shiki 运行时，因此后台浏览器预览直接引用它、构建产物完全不打包 Shiki；服务端与 SSR 语法高亮从独立子路径入口 `@steph/markdown/server` 引入异步 `renderMarkdown`（内部共享单例 Shiki 高亮器）。

## 2. 后端分层（backend）

包根：`com.steph.site`

- `config/`：`SecurityConfig`（Cookie 会话、CSRF、CORS、BCrypt、权限拦截）、缓存与 Jackson 配置。
- `controller/`：
  - `PublicContentController`（`/api/v1/public/**`）：站点信息、公开内容分页与筛选（类型、标签、关键词）、详情、公开标签、关于页；**所有查询强制拼接 `status = PUBLISHED AND visibility = PUBLIC AND deleted_at IS NULL`**。
  - `AdminContentController`（`/api/v1/admin/**`）：条目 CRUD、草稿/发布/归档/定时发布、快照列表与回滚、回收站列表/恢复/彻底删除（仅回收站条目可物理删除）、标签管理、统计、站点设置、账号改密、媒体上传、签名预览链接签发。
- `service/`：业务编排（slug 唯一性、标签 upsert 与主标签 `entry_tags.is_primary`、乐观锁 `lockVersion` 校验失败返回 HTTP 409 `VERSION_CONFLICT`、快照生成、缓存失效、HMAC 预览 token 签发与校验）。
- `mapper/`（MyBatis-Plus）与 `entity/` / `dto/`：持久化与传输对象分离；敏感字段（密码哈希等）绝不进入任何响应 DTO。
- `db/migration/V1__init.sql`：Flyway 建表与初始数据约束；启动时若用户表为空，根据环境变量创建 BCrypt 初始管理员。

### 数据模型核心

- `entries`：统一承载 `BLOG` / `PROJECT` / `FRAGMENT` 三种内容类型，以及 `FRAGMENT` 的细分形态（`essay` / `note` / `quote` 等）。关键字段：`type`、`status`（`DRAFT`/`PUBLISHED`/`SCHEDULED`/`ARCHIVED`）、`visibility`（`PUBLIC`/`PRIVATE`）、`slug`、`title`、`summary`、`content_md`、`content_html`（冗余缓存或按需渲染）、`cover_url`、`primary_tag_id`、`seo_title`/`seo_description`、`published_at`、`scheduled_at`、`lock_version`、`deleted_at`。
- `tags` 与 `entry_tags`：多对多关联，`is_primary` 标记主标签；公开标签计数只统计公开已发布条目。
- `entry_snapshots`：手动保存/发布等关键节点保留历史正文与标题快照，支持后台回滚（回滚本身也生成一条新快照，不丢历史）。
- `media`：后台上传图片元数据；文件落盘在 `UPLOAD_DIR`（本地默认 `backend/data/uploads`，Docker 卷 `/data/uploads`），通过 `/uploads/**` 提供静态访问。
- `site_settings`：站点名称、简介、社交链接、关于页绑定等 KV 配置。
- `SPRING_SESSION*`：Spring Session JDBC 自动维护的会话表。

## 3. 认证、授权与防护

- **认证**：`/api/v1/auth/login` 校验 BCrypt 密码成功后建立 Spring Session JDBC 会话，浏览器保存 `HttpOnly` Cookie（`SameSite=Lax`；生产 HTTPS 下设 `COOKIE_SECURE=true`）。
- **CSRF**：非 GET/HEAD/OPTIONS 请求必须携带后端下发的 CSRF Token（请求头 `X-XSRF-TOKEN`），后台 Axios 拦截器自动读取 Cookie 中的 token 并附带。
- **限流**：连续登录失败按用户名/IP 在 Redis 中计数，触发阈值后短时间拒绝尝试。
- **预览**：未发布或私密草稿不能靠公开 URL 访问。后台点击预览调用受保护接口换取限时 HMAC token，再打开 `/preview?token=...`。Nuxt 服务端校验 token 签名与有效期，渲染时写入 `Cache-Control: no-store` 与 `X-Robots-Tag: noindex, nofollow`。

## 4. 缓存策略（Redis）

- 公开读接口采用 cache-aside，缓存键带统一前缀（如 `steph:cache:*`）与合理 TTL。
- 后台任何写操作（新建、保存、发布、删除、标签或设置变更）调用缓存清理方法按前缀清除相关缓存，避免公开站读到旧内容。
- 开发脚本拉起的隔离 Redis 实例禁用 AOF 与 RDB 落盘，不污染本机既有 Redis 数据文件。

## 5. 公共门户（apps/web）

- **SSR 数据获取**：页面使用 `useAsyncData` / `$fetch` 请求后端公开 API；浏览器端直接访问 `/api`（由 Nitro `routeRules.proxy` 或 Nginx 代理到后端），SSR 阶段使用运行时配置 `apiInternal`（本地 `http://127.0.0.1:8080`，Docker 内 `http://backend:8080`）直连后端。
- **URL 与 SEO**：
  - 详情路径：`/blog/{slug}`、`/projects/{slug}`、`/fragments/{slug}`；
  - 旧路径兼容：`/essays/**` 与 `/notes/**` 301 重定向到 `/fragments/**`，尾部斜杠统一去斜杠；
  - 详情页输出 canonical、`og:title`/`og:description`/`og:image` 等 Open Graph 标签与 JSON-LD；
  - `/rss.xml`、`/sitemap.xml`、`/robots.txt` 由 Nitro server routes 实时从公开 API 生成（仅包含公开已发布内容）。
- **主题与动效**：主题状态保存在 `<html data-theme="...">` 与 `localStorage('steph-theme')`；动效由 GSAP 时间轴驱动（见 `docs/design-spec.md`），并完整支持 `prefers-reduced-motion` 和无 JavaScript 降级。

## 6. 管理后台（apps/admin）

- Vite 配置 `base: '/admin/'`，Vue Router 使用 `createWebHistory('/admin/')`，因此生产环境 Nginx 只需 `location /admin/ { try_files $uri $uri/ /admin/index.html; }`。
- 视图结构：`WorkspaceView` 负责内容工作区（列表 + 编辑器 + 设置抽屉），其余独立页面包括标签管理、媒体库、回收站、站点设置、账号安全与登录页。
- 编辑器自动保存采用防抖触发 + 携带 `lockVersion` 的增量 PUT，遇到 `409` 冲突时提示用户刷新或对比，不静默覆盖他人/其他标签页的修改。

## 7. 部署拓扑

本地开发（`npm run dev`）：
浏览器 `:3000`（Nuxt）/ `:5173/admin/`（Vite）──► `:8080`（Spring Boot）──► 本机 MySQL + 开发 Redis。

Docker Compose：
浏览器 `:8088`（`gateway` Nginx）─┬─ `/admin/` → 镜像内静态 `dist`
                                ├─ `/api/` → `backend:8080`
                                ├─ `/uploads/` → `uploads-data` 卷
                                └─ `/` → `web:3000`（Nuxt `.output` Node 服务）──► `backend:8080` / MySQL / Redis。
