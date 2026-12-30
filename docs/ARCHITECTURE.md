# 架构与数据流说明

## 1. 总体拓扑（单一前端应用）

```text
访客 / 作者浏览器
        │  HTTPS（Nginx 或开发期直连 3000）
        ▼
┌───────────────────────────────────────────────────────────────┐
│ apps/web（唯一 Nuxt 3 SSR 应用，端口 3000）                     │
│  ├─ 公共页面（/、/blog、/projects、/fragments、/about）          │
│  │    · 手写语义 CSS 变量（浅 / 深主题）                         │
│  │    · SSR 渲染正文与 Shiki 代码高亮                           │
│  └─ 同一应用内的作者路由（/admin、/admin/*、/login）             │
│       · 极简登录卡 / Ghost 风三栏工作台（CodeMirror 6）          │
│       · Tailwind CSS v4 工具类，经 PostCSS 插件限定 .admin-scope │
│       · Axios baseURL=/api/v1（同源，withCredentials）           │
└───────────────┬───────────────────────────────────────────────┘
                │  /api/** 与 /uploads/** 代理（开发期 routeRules）
                ▼
┌───────────────────────────────────────────────────────────────┐
│ Spring Boot 3（端口 8080）                                     │
│  SecurityFilterChain（Session Cookie + CookieCsrfToken）       │
│  Controller ─► Service ─► MyBatis-Plus Mapper ─► MySQL 8+      │
│                       └─► Redis（公开读缓存 / 登录限流）        │
│  LocalStorageService ─► ./data/uploads（媒体文件 + 缩略图）     │
└───────────────────────────────────────────────────────────────┘
```

要点：

- **不再有独立的后台 SPA 工程、独立的 `5173` 端口或独立的 `/admin/` 静态目录**。`pages/admin.vue` 是工作台父路由，`pages/admin/*.vue` 是普通子路由（`/admin`、`/admin/tags`、`/admin/media`、`/admin/trash`、`/admin/settings`、`/admin/account`），与 `/blog` 地位完全相同。
- `apps/web/admin/` 存放工作台专用的组件、视图、Axios 客户端、类型与状态 composables，通过显式路径导入，不参与 Nuxt 组件自动命名，也不泄漏到公共包首屏关键路径。
- 生产 Docker Compose 中，Nginx 把 `/api/` 代理到 `api`、把 `/uploads/` 映射到媒体共享卷，其余所有路径统一 `proxy_pass` 到 `web:3000`。后端返回的签名预览链接基于 `PUBLIC_WEB_URL`，自然指向同一 Nuxt 应用的 `/preview?token=...`。

## 2. 状态与 SSR 隔离

- 后端 API 类型集中在 `apps/web/admin/types.ts`，`PageResult<T>`、`EntrySummary`、`EntryDetail`、`UserView` 与后端 DTO 对齐。
- 会话、统计与 Toast 使用 Nuxt `useState`（见 `admin/stores/session.ts`、`admin/stores/toast.ts`），在服务端**按请求隔离**，不会像模块级 `reactive` 单例那样在 SSR 下跨用户串数据。
- `app.vue` 顶层 `await session.fetchMe()`：服务端读取请求 `cookie` 头直调后端 `/api/v1/auth/me` 并写入 `useState('auth-user')`；Nuxt 将 `useState` 序列化进水合 payload，客户端首屏复用同一份状态，因此：
  - 未登录访客 SSR HTML 与原版公共站完全一致；
  - 已登录作者刷新 `/admin` 或任意公共页时，SSR HTML 即包含「写作台」，无访客态闪烁；
  - 浏览器端通过 Axios 请求 `/api/v1/auth/login`、`logout`、`csrf` 等 `/auth/` 路径时不触发全局 401 弹窗。

## 3. Markdown 渲染双入口与包体积隔离

`@steph/markdown` 拆分为两个入口：

- 默认入口 `@steph/markdown`：`renderMarkdownSync`（MarkdownIt + sanitize-html 白名单），无 Shiki 运行时依赖，供工作台「分栏/预览」客户端实时渲染。
- 子路径 `@steph/markdown/server`：异步 `renderMarkdown`（内部动态 `import('shiki')`），仅在 Nuxt SSR 服务端页面使用（`ArticleView.vue`、`pages/preview.vue`），通过 `build.transpile` 和 `nitro.externals.inline` 内联打包。

CodeMirror 6 通过 `defineAsyncComponent` + `<ClientOnly>` 只在客户端加载，避免 SSR 阶段访问 `window`/`document`；Vite `optimizeDeps.include` 预声明 CodeMirror 相关包，避免开发服务器运行中途重新预构建刷新页面。Nginx/Node 静态产物中也验证了客户端 bundle 不包含 Shiki 语言包。

## 4. 认证、CSRF 与会话续写

- Cookie：
  - `STEPH_SESSION`：`HttpOnly`、`SameSite=Lax`、`Path=/`，生产 HTTPS 下开启 `COOKIE_SECURE`。
  - `XSRF-TOKEN`：非 HttpOnly，`CookieCsrfTokenRepository` 维护，前端 Axios 以 `X-XSRF-TOKEN` 请求头回传。
- 登录会轮换 Session ID 防会话固定攻击；前端在登录前与登录后各刷新一次 CSRF token，保证后续写请求携带最新 token。
- CSRF 失败（403 且 `code=CSRF_OR_FORBIDDEN`）时，Axios 响应拦截器自动强制重取 `/auth/csrf` 并**重试原请求一次**（`_csrfRetried` 防无限重试）。
- 业务接口 401 处理（非 `/auth/` 接口）：
  1. `api/client.ts` 通知 `onUnauthorized` 订阅者（在 `app.vue` 挂载时注册）。
  2. `useSession().authExpired` 置为 `true`；**不修改 `user`**、不跳转路由，因此工作台组件树与 `EditorPane` 保持挂载。
  3. `pages/admin.vue` 在 Teleport 遮罩层中渲染极简登录卡（标题「重新登录」）。
  4. 重登成功后 `authExpired` 变为 `false`，`EditorPane` 内的 watcher 清除 `saveError` 并自动重发尚未保存的本地修改。
- 退出登录只有「主动点击退出」才执行：清 Cookie、清 `user` 与统计缓存并 `router.push('/')`。修改密码成功后后端注销当前 Session，前端跳转 `/login`。
- 缓存隔离：`server/middleware/session-cache.ts` 对携带 `STEPH_SESSION` 的非静态资源响应强制 `Cache-Control: private, no-store`；`/admin` 与 `/login` 另配 `noindex, nofollow`。

## 5. 编辑器功能边界（与后端实现一致）

- 状态字段 `status`：`DRAFT` 或 `PUBLISHED`；可见性 `visibility`：`PUBLIC` 或 `PRIVATE`（公开列表/详情/sitemap/RSS 仅暴露 `PUBLISHED` + `PUBLIC`）。
- 编辑器模式：源码、分栏（编辑 + 220ms 防抖实时预览）、预览；`Mod-s` 手动保存并写快照（`saveSnapshot: true`）。
- 自动保存：表单深监听，停止输入 1600ms 防抖；并发保存通过 `queuedSave` 排队，`saving` 互斥。
- 乐观锁与版本：`lockVersion` 随每次加载与保存响应更新；409 `VERSION_CONFLICT` 打开 `ConflictModal`（`diffLines` 文本对比），可选择「载入服务端版本」或「用本地覆盖保存」；设置抽屉列出历史版本，点击后弹窗对比 diff 并支持回滚（回滚前尝试保存当前未保存内容）。
- 未保存保护：切换列表条目先 `flushSave()`；路由离开通过 `onBeforeRouteLeave` 尝试保存，失败时弹确认；浏览器刷新/关闭标签页通过 `beforeunload` 提示。
- 设置抽屉以绝对定位覆盖在编辑器右侧上方（而非挤压画布宽度），桌面端编辑宽度稳定，支持移动端窄屏。

## 6. 样式作用域机制

- 公共站样式在 `assets/css/main.css` 中无层叠层（unlayered）定义。若直接在公共应用开启 Tailwind preflight 或让 `.icon-btn`、`.btn-primary` 等类全局生效，会破坏公共页设计。
- 方案：`assets/css/admin.css` 只导入 `tailwindcss/theme.css` 和 `tailwindcss/utilities.css`（不含 preflight），自定义基础类以 `.admin-scope .btn-primary` 等单作用域类书写，主题重映射类以 `.admin-scope.admin-scope .bg-white` 等双类选择器提升优先级写在工具类之后。
- 自定义 PostCSS 插件（`apps/web/build/admin-css-scope.mjs`）**仅对文件名为 `admin.css` 的样式表生效**：先解包 `@layer`，再将每个非 `.admin-scope` 选择器加 `.admin-scope.admin-scope ` 前缀。这样：
  - 公共页面样式选择器完全不被改动；
  - 所有后台工具类要求祖先存在 `.admin-scope`，且优先级高于自定义组件基础类（符合 Tailwind「工具类覆盖组件类」惯例）；
  - 背景、文字、边框颜色统一重映射到 `--a-*` 变量（由 `main.css` 浅/深变量驱动），CodeMirror 也直接用 CSS 变量配色，主题切换无需重建编辑器实例。

## 7. 数据一致性与缓存失效

- 后端在内容新增/更新/删除、标签重命名/删除、站点设置保存后，清理对应的公开缓存 key（如 `site:settings` 等），下次公共读取自动回源数据库并回填 Redis。
- 本地未启动 Redis 时后端捕获连接异常并降级为直读数据库；本地 `npm run dev` 启动的隔离 Redis 实例使用项目目录 `backend/data/redis-dev` 并禁用 RDB/AOF 落盘，不会触碰用户系统原有 Redis 配置文件或数据文件。

## 8. 隐私与 Git 边界

- `.env`、`.env.*`（显式白名单豁免 `.env.example` 与 `.env.docker.example`）不入库；本机工具路径写在本地 `.env`，代码只读取环境变量或 `PATH`。
- 迁移私密草稿的本地备份写入 `local-backup/`（gitignore）；测试或验收创建的临时条目在 E2E 结束时通过回收站与彻底删除接口清理干净。
- 开发日志、构建产物、QA 截图、原型目录 `prototype/`、个人参考文档均通过 `.gitignore` 排除。
