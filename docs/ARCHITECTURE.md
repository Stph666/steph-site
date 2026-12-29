# 架构说明 · Steph

> 目标：内容和业务规则不依赖 Astro、页面布局、CSS 或设计稿；前端可以重画甚至替换，而领域规则、模块语义和读取用例保持不变。
> 原则：**先分层，再克制抽象**。只有一层真正需要的规则才建模，不引入框架、数据库或空插件系统。

## 1. 总览

依赖方向严格单向：

```text
src/content/*.md
      │
      ▼
src/adapters/astro/content-repository.ts   （唯一 getCollection 入口，负责读取、转换、隐私过滤）
      │
      ▼
src/application/catalog.ts                 （只读用例：排序、分组、按 slug 读取）
      │
      ▼
src/adapters/astro/site.ts                 （组合根：绑定仓库 + 当前构建模式）
      │
      ▼
src/pages/**                               （路由薄绑定：只取数据 + 选视图）
      │
      ▼
src/ui/** + src/styles/global.css          （纯表现层：视图、布局、设计 token）
```

纯 TypeScript 内核：

```text
src/domain/        规则：可见性、日期、阅读时长、排序、模块语义
      ▲
src/modules/       三个模块的条目类型、语义描述、纯函数（如按年分组）
      ▲
src/application/   端口（ports.ts）+ 用例（catalog.ts）
```

`domain`、`modules`、`application` 都不导入 `astro:*`、Astro 组件、样式或页面代码；测试里的依赖方向检查会拦住回退。

## 2. 每一层负责什么

| 层 | 目录 | 负责 | 明确不负责 |
|---|---|---|---|
| 领域 | `src/domain/` | 可见性判断、构建模式到隐私策略的映射、日期格式化、阅读时长估算、稳定排序、模块语义类型 | 文件读取、页面路由、颜色布局 |
| 模块 | `src/modules/` | 各内容模型的字段；模块的 `id/path/label/summary/order`；时间线按年分组等模块规则 | 展示顺序以外的 UI、图标、样式 |
| 应用 | `src/application/` | `ContentRepository` 端口；`createCatalog` 绑定仓库与可见性选项，向表现层提供排序后的列表、按 slug 获取、按年时间线 | 直接读取 Markdown、生成 HTML 路由、调用前端框架 |
| Astro 适配器 | `src/adapters/astro/` | 把 Astro 集合转成领域对象；环境变量翻译；正文渲染句柄；组合根 | 业务规则、HTML 结构、CSS |
| 界面 | `src/ui/` | Astro 布局、组件、视图；调用适配器渲染正文；只消费模块语义描述 | 直接调用 `getCollection`、判断隐私、复制业务规则 |
| 路由 | `src/pages/` | `getStaticPaths`、取 props、选页面视图 | 复杂逻辑、重复的样式与渲染实现 |
| 样式 | `src/styles/global.css` | 全站共享的 CSS token 与界面样式 | 内容规则、模块定义 |

### 模块注册表

`src/modules/registry.ts` 是唯一登记处，当前按 `order` 排列：技术博客 → 项目作品 → 个人随笔。每个模块的语义定义写在各自的 `src/modules/*.ts`，导航直接从 `SITE_MODULES` 生成，新增标签不需要改界面里的硬编码列表。

### 唯一隐私入口

- 只有 `src/adapters/astro/content-repository.ts` 可以调用 `getCollection()`；`scripts/check-privacy.mjs` 和 `tests/architecture.test.ts` 都会检查这一点。
- `domain/visibility.ts` 的 `buildIncludesPrivate({ mode, dev })` 决定一次构建是否包含私密条目：公开生产构建永远 `false`，`owner` 构建为 `true`，dev 为 `true` 以便本地预览。
- 过滤发生在仓库返回领域对象之前；公开构建不会生成私密详情页，私密正文/标题/标记不会进入产物。
- dev 下的 `?view=visitor` 只是同一份已生成本地内容的**前端预览**，不是安全边界；真正的边界是公开构建在编译期排除。

## 3. 内容模型

定义集中在 `src/content.config.ts`，实际文件按集合放在对应文件夹：

| 集合 | 目录 | 用途 | 字段 |
|---|---|---|---|
| `fragments` | `src/content/fragments/` | 个人记录；`kind: essay` 为长文，`kind: note` 为短记 | 公共字段 + `kind`，可选 `title/summary/cover/image` |
| `blog` | `src/content/blog/` | 技术博客文章 | 公共字段 + 必填 `title`，可选 `summary/cover/category`，`tags[]` |
| `projects` | `src/content/projects/` | 项目作品 | 公共字段 + 必填 `title`，可选 `summary/cover/url/repo`，`tags[]` |

公共字段：`publishedAt`（`YYYY-MM-DD`，引号更稳）、可选 `updatedAt`、`visibility: public | private`（默认 public）；`body` 与 `readingMinutes` 由适配器从正文生成，不写在 frontmatter。

字段上的 `cover` 指文章/项目头图；`fragments` 的 `image` 保留原短记配图位置。两者都在 UI 中作为文章媒体渲染。

### 旧内容兼容

- 原 `essays/*` 与 `notes/*` 均迁移到 `src/content/fragments/`，分别补上 `kind: essay` / `kind: note`。
- 旧路由 `/essays/:slug`、`/notes/:slug` 仍生成静态重定向（301）到 `/fragments/:slug`；真实文章 slug 不变。
- 新模块统一详情路径：`/fragments/:slug`、`/blog/:slug`、`/projects/:slug`；索引路径来自注册表的 `path`。

## 4. 表现层与前端独立性

- 领域/应用/模块只用 TypeScript，不感知 Astro、DOM、CSS；换成 React、Vue、纯静态模板时，理论上只需替换适配器与界面。
- `src/adapters/astro/site.ts` 是组合根：仓库实现和 `includePrivate` 在这里绑定；换框架时提供同一 `Catalog` 形状即可。
- `src/adapters/astro/content-repository.ts` 内部用 `WeakMap` 把领域条目和 Astro 原始条目关联，供 `render.ts` 渲染正文；这个 Astro 细节不会泄漏到领域对象上。
- 模块定义只描述语义（名称、路径、简介、顺序），颜色、字体、圆角、动效全在 `src/styles/global.css` 的 token 和组件类中。改视觉不需要碰规则层。
- 首页由独立 `HomePage` / `HomeView` / `MotionStudio`（`src/ui/components/home/MotionStudio.astro`）组成，不读取内容集合；动效逻辑纯 TS 集中在 `src/ui/motion/`：`floating-header.ts`（Header 哨兵，不依赖 GSAP）与 `static-home.ts`（reduced-motion 静态分支 + Studio 静态切换控制器）随首页小 bundle 加载；`hero-timeline.ts`（首屏 1.95s 文字与句号演员编排、挂载 Studio，导出 `mountHomeMotion`）作为动态 chunk 仅在非 reduce 分支加载；`studio-config.ts` 为纯 TS 缓动/预设/曲线几何（不 import GSAP），`studio-timeline.ts` 负责时间轴状态机。`FragmentsIndexView` 用于 `/fragments/` 模块，既有 `variant` API 保留以兼容调用。
- 博客/项目先给内容模型、列表与详情骨架；语法高亮增强、图注、TOC、搜索等能力后续在独立适配器/视图里加，正文仍是静态 HTML。

## 5. 如何新增一个模块（按需，不提前抽象）

1. 在 `src/modules/` 新建模块文件：声明条目接口和 `defineModule({ id, path, label, summary, order })`，把纯规则放在同文件或领域层。
2. 在 `src/modules/registry.ts` 登记模块定义。
3. 在 `src/content.config.ts` 增加集合 schema（若模块需要独立内容文件）；在 `application/ports.ts` 的 `ModuleEntryMap` 增加条目类型。
4. 在 `adapters/astro/content-repository.ts` 增加转换与列表映射；正文需要渲染时扩展到 `render.ts`。
5. 在 `ui/views/` 写视图，`pages/` 写薄路由；样式追加到共享 token 体系。

只要不改公共规则，已有模块无需改动。

## 6. 验证命令

```bash
npm test          # 领域规则、用例、依赖方向、隐私单入口（Node 原生跑 TS，无额外测试依赖）
npm run build     # 公开构建 + 隐私指纹扫描
npm run build:owner  # 站长构建（包含私密条目，输出到 dist-owner/）
```

> 注意：当某集合暂时没有 Markdown 文件时，Astro glob loader 会提示集合为空，这是预期提示，不是错误；放入 Markdown 后消失。
> 若把某集合删到一篇不剩，Astro 6 可能沿用 `node_modules/.astro/data-store.json` 中的旧条目；删除 `node_modules/.astro` 与 `.astro` 生成缓存后重建即可。

## 7. 当前边界与后续事项

- 技术博客已具备模型、列表与详情框架；代码高亮增强与复制、图注、分类筛选、TOC、搜索按需迭代。
- 项目作品已支持列表、详情、`url`/`repo` 外链与标签。
- `astro.config.mjs` 暂未固定 `site`；绑定正式域名时添加 `site` 配置，以保证 canonical/重定向的绝对地址准确。
- 首页视觉已按 `docs/design-spec.md` 第 3 版（方向 B，对照 `jitter.video` 线上实测复刻）实施：桌面白底大留白文字 Hero（两行遮罩升起 + 句号紫方块演员闭环）+ 下方独立 Motion Studio 动效实验模块 + 三张模块入口卡 + 极简 Footer；GSAP 与字体只进入表现层依赖，领域/应用/模块依赖方向未变。fragments 的可见名为「个人随笔」，内部 id/path 不变。
