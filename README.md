# Steph 个人网站

一个前后端一体、**同源单入口**的个人站点：访客浏览公共门户，作者在同一域名下登录后即可直接写作和管理内容，无需单独的后台站点或额外端口。

- 代码仓库：`https://github.com/Stph666/steph-site.git`
- 早期纯静态版本保留在 Git tag `astro-static-v1`（`git checkout astro-static-v1` 可查看）。
- 更细的模块边界见 `docs/ARCHITECTURE.md`，视觉与动效约束见 `docs/design-spec.md`。

---

## 1. 技术栈与目录结构

| 层 | 目录 | 技术栈 |
|---|---|---|
| 公共门户 + 写作台（同一 Nuxt 应用） | `apps/web` | Nuxt 3（Vue 3、TypeScript、SSR）；公共页使用手写语义 CSS 变量（`assets/css/main.css`），工作台使用 Tailwind CSS v4 并严格限定在 `.admin-scope` 内 |
| 工作台功能模块（作为同站路由组件使用） | `apps/web/admin` | CodeMirror 6、`@steph/markdown`（客户端同步预览）、Axios、diff、`useState` 响应式状态 |
| 后端 API | `backend` | Java 21、Spring Boot 3.3.5、Spring Security（Session + CSRF）、MyBatis-Plus、Flyway、HikariCP |
| 共享 Markdown 渲染 | `packages/markdown` | MarkdownIt + Shiki（服务端异步高亮入口）+ sanitize-html 白名单清洗 + 客户端同步预览入口 |
| 数据库与缓存 | MySQL / Redis | MySQL 持久化内容与快照；Redis 缓存公开站点配置/列表（写后失效）与登录限流 |

公共页面路由：

- `/` 首页（Lottie 首屏动效 + 精选项目 + 最新文章）
- `/blog`、`/blog/[slug]` 技术博客列表与详情
- `/projects`、`/projects/[slug]` 项目作品列表与详情
- `/fragments`、`/fragments/[slug]` 个人随笔
- `/about` 关于页
- `/preview?token=...` 草稿/私密内容的签名预览（`noindex` + `no-store`）

写作台与管理路由（均在同一个 Nuxt 应用内）：

- `/admin` 三栏写作工作台（支持 `?entry=<id>` 深链、`?type=`、`?status=`、`?visibility=`、`?tag=` 筛选）
- `/admin/tags` 标签管理
- `/admin/media` 媒体库（上传、去重、缩略图、复制 URL / Markdown）
- `/admin/trash` 回收站（恢复、彻底删除）
- `/admin/settings` 站点设置
- `/admin/account` 修改密码（修改后注销当前会话）
- `/login` 独立极简登录页

---

## 2. 访客与作者的界面差异

1. **访客视角**：打开 `/` 看到的是干净的公共门户，顶栏导航只有公共栏目；页脚版权行末尾有一个小圆点，点击可进入 `/login`。
2. **登录方式**：点击页脚小圆点，或直接访问 `/login`、`/admin`。未登录时 `/admin` 渲染居中的极简登录卡（同字体、同圆角、同底色，保留公共页脚）。
3. **登录后的变化**：
   - 顶栏胶囊导航末尾多出一项「写作台」，样式与其他导航项一致；登录态由 Nuxt SSR 透传 Cookie 获取，刷新页面直接渲染「写作台」，不会先闪一下访客导航。
   - 文章详情标题旁、博客/随笔列表行尾、项目卡片链接区会出现低调的「编辑」链接，点击直达 `/admin?entry=<id>` 打开对应条目编辑器。
   - 在 `/admin` 下隐藏公共页脚，工作台撑满剩余视口高度；离开工作台访问公共页面时页脚正常显示。
4. **主题一致**：工作台（含编辑器、设置抽屉、弹窗、登录卡、预览正文）跟随公共站浅色/深色主题切换，主色沿用站点紫 `#b593ff` / `#6d35d6` 与语义背景变量。主题偏好存于 `localStorage` 的 `steph-theme`。

---

## 3. 环境要求

- JDK 21（`JAVA21_HOME` 或 `JAVA_HOME` 指向 JDK 21，或将 `java` 放入 `PATH`）
- Maven 3.9+（在 `PATH` 中，或通过 `MAVEN_HOME` 指定安装目录）
- Node.js ≥ 22.18（推荐 22.18+）与 npm 10+
- 本地 MySQL 服务（默认连接 `127.0.0.1:3306`）
- Redis（若 `PATH` 中没有 `redis-server`，可通过 `REDIS_SERVER_PATH` 指定可执行文件路径；未找到时后端会降级为本地内存缓存/限流）

`java`、Maven 与 Redis 的可执行文件路径通过 `JAVA21_HOME`、`MAVEN_HOME`、`REDIS_SERVER_PATH` 或 `PATH` 配置。

---

## 4. 本地一键启动

1. 复制环境变量模板并填写本地密码：

   ```bash
   cp .env.example .env
   ```

   在 `.env` 中填写 `MYSQL_PASSWORD`、`REDIS_PASSWORD`、`ADMIN_INITIAL_PASSWORD`（至少 10 位）和 `APP_PREVIEW_SECRET`（随机长字符串）。本机 `java`、`mvn`、`redis-server` 不在 `PATH` 时，补充 `JAVA21_HOME`、`MAVEN_HOME`、`REDIS_SERVER_PATH`。

2. 安装依赖并启动本地开发环境：

   ```bash
   npm install
   npm run dev
   ```

   `npm run dev` 会启动隔离配置的本地 Redis（使用独立数据目录、不加载外部 `redis.conf`、不落盘），随后启动 Spring Boot 与 Nuxt 开发服务器：

   - 公共门户：`http://localhost:3000/`
   - 写作台：`http://localhost:3000/admin`（未登录直接在该页显示登录卡）
   - 登录页：`http://localhost:3000/login`
   - 后端 API：`http://127.0.0.1:8080/api/v1/public/site`

3. 浏览器通过 Nuxt 的 `/api/**` 代理同源访问后端，共享 `STEPH_SESSION`（HttpOnly）与 `XSRF-TOKEN` Cookie，不存在跨端口 Cookie 或 CORS 问题。

按 `Ctrl+C` 可一并停止开发进程。日志写入 `.cache/dev-logs/`。

---

## 5. 导入 Markdown 内容

后端首次启动时会自动执行 Flyway 迁移建表，并在 `users` 表为空时创建 `.env` 配置的初始管理员。若要批量导入已有的 Markdown 内容：

1. 先通过 `npm run dev` 确保后端已启动（脚本通过后端 HTTP API 调用，不会直连数据库）。
2. 准备一个源目录，按内容类型放入子文件夹：`blog/`、`projects/`、`fragments/`（每个子文件夹内为 `.md` 文件，支持 YAML front matter）。
3. 执行导入命令：

   ```bash
   npm run migrate -- --src ./legacy-content
   ```

- 脚本使用 `.env` 中的管理员用户名与密码登录后端，按文件名作为 slug，已存在的 slug 自动跳过（可重复执行）。
- front matter 中 `visibility: private` 的文章会以 `PUBLISHED` + `PRIVATE` 写入 MySQL（不出现在公开列表和 sitemap，仅签名预览可见），其余默认公开。导入完成后不将源 `.md` 文件提交进 Git。

---

## 6. 常用命令与测试

```bash
npm run dev              # 启动隔离 Redis + Spring Boot + Nuxt SSR（单前端端口 3000）
npm run build            # 类型检查共享 Markdown 包并构建 Nuxt 生产产物（.output）
npm run typecheck        # packages/markdown 与 apps/web 的 TypeScript 检查
npm run lint             # ESLint
npm run format:check     # Prettier 格式检查（npm run format 自动修复）
npm test                 # packages/markdown 单元测试
npm run test:backend     # 后端单元与数据库集成测试（连接独立测试库 steph_site_test）

# 以下脚本需后端（8080）与 Nuxt（3000）已启动：
npm run test:e2e           # 同源登录、SSR 写作台、私密隔离、SEO/301/404、键盘导航与标签筛选测试
npm run test:motion        # 首屏 Lottie 动效、首屏无闪屏、浅/深主题、减弱动效、无 JS 与移动端测试
npm run test:interactions  # 滚动入场、悬停微交互、下拉面板与悬浮胶囊导航测试
```

浏览器测试默认使用本机 Edge（Windows）或 Playwright Chromium（macOS/Linux），可通过环境变量 `PLAYWRIGHT_CHANNEL`（如 `chrome`）或 `CHROME_PATH`（可执行文件路径）指定浏览器。

---

## 7. 关键工程行为

- **会话与 CSRF**：登录/退出/CSRF 由后端 Spring Security 处理。Axios 拦截器在 `CSRF_OR_FORBIDDEN`（403）时自动强制刷新 CSRF token 并重试原请求一次。
- **会话过期不丢稿**：保存接口返回 `401` 时不跳转页面、不卸载 `EditorPane`、不清空编辑器内容，而是在工作台上方弹出极简「重新登录」卡片；重新登录成功后自动继续保存未落库的修改。只有主动「退出登录」才清空会话并返回公共首页。
- **自动保存与冲突保护**：停止输入约 1.6 秒自动保存；`Ctrl/Cmd + S` 手动保存并写入版本快照（每篇最多保留最近 10 条版本快照，可在抽屉中对比 diff 并回滚）。并发修改由 `lockVersion` 乐观锁拦截（409），弹出本地/服务端 diff 供选择覆盖或载入服务端版本。路由离开和关闭标签页有未保存确认保护。
- **公开数据隔离**：公开列表、详情、sitemap、RSS 只返回 `PUBLISHED` 且 `PUBLIC` 的内容。`DRAFT` 或 `PRIVATE` 内容仅能通过有时效的 HMAC 签名预览链接查看，预览页返回 `X-Robots-Tag: noindex, nofollow` 和 `Cache-Control: no-store`。
- **登录态页面防串缓存**：SSR 检测到 `STEPH_SESSION` Cookie 时自动下发 `Cache-Control: private, no-store`，防止浏览器或代理缓存把带管理按钮的 HTML 发给其他访客。`/admin`、`/login` 同时配置 `X-Robots-Tag: noindex, nofollow`。

---

## 8. Docker Compose 部署

1. 复制并编辑 `.env.docker.example` 为 `.env`（所有密码与密钥均使用随机强值）。
2. 构建并启动：

   ```bash
   docker compose build
   docker compose up -d
   ```

Compose 包含 `mysql`、`redis`、`backend`、`web`（Nuxt SSR）和 `gateway`（Nginx 反向代理）五个服务：

- 公网流量进入 `gateway`（默认映射宿主机 `8088` 端口，`DOCKER_GATEWAY_PORT` 可改）。
- Nginx 将 `/api/` 代理到 Spring Boot，将 `/uploads/` 直接指向共享媒体卷，其余所有路径（包括 `/`、`/admin`、`/login`、`/preview`）统一代理给 Nuxt `web` 服务。
- 生产环境请配置反向代理 HTTPS，并将 `COOKIE_SECURE=true`、`ALLOWED_ORIGINS`、`PUBLIC_WEB_URL` 与 `NUXT_PUBLIC_SITE_URL` 设置为正式站点域名（`NUXT_PUBLIC_SITE_URL` 决定页面 canonical、Open Graph URL、`sitemap.xml` 与 `robots.txt` 中的绝对地址）。
