# 设计规格 · Steph 公共门户与写作台

> 设计目标：小而美、以排版与内容质感为主体的个人门户；首屏使用矢量 Lottie 逐字入场动画，全站动效围绕统一弹簧曲线、双层胶囊按钮、滚动入场与卡片/列表微交互展开。

## 1. 设计原则

1. **叙事焦点与全站微交互并存**：首屏 `Make ideas` / `in motion.` 逐字弹性入场后定格；其余组件提供一致手感的反馈（按钮内层弹性缩放与回缩、卡片浮起与详情遮罩弹出、文章行滑移与圆钮箭头、顶栏导航胶囊与下拉面板），不使用工具演示面板（Motion Studio / Motion Lab）或重播按钮。
2. **原创视觉与排版**：文案与配色属于本站自身内容，参考外部作品的仅是运动曲线、错峰节奏与交互机制。
3. **统一主题不打折动效**：浅色与深色主题共享同一套版式、Lottie 动画实例逻辑与交互曲线，只切换语义色变量。默认浅色，手动切换写入 `localStorage`（`steph-theme`）。
4. **零静态闪屏与渐进增强**：`<head>` 内联脚本在首帧绘制前给 `<html>` 打上 `motion-ok`（非减弱动效）和 `hero-boot`（首页非减弱动效）；`main.css` 在 `html.hero-boot` 期间预隐藏顶栏、首屏标题区、副标题与 CTA（仅 `opacity: 0`，预留布局尺寸不产生 CLS）。`HeroJitter.vue` 在 Lottie `DOMLoaded` 后同一事件循环内启动播放并派发 `hero:intro-start` 撤掉 `hero-boot`，顶栏同步执行下滑入场，不存在“先显示完整静态页再重播”。禁用 JS 时内联脚本不执行、SSR 完整可读；`prefers-reduced-motion: reduce` 直接呈现终态且不播放首屏与滚动入场。

## 1.1 动效令牌与参数体系

- **缓动令牌（`assets/css/main.css` `:root`）**：
  - `--ease-overshoot`：原生 `linear(...)` 弹簧曲线（峰值约 1.52 后回落，用于按钮内层缩放）；
  - `--ease-spring`：`cubic-bezier(0.33, 1.42, 0.05, 0.96)`（用于胶囊悬停、图标与弹性位移）；
  - `--ease-elastic`：`cubic-bezier(0.22, 0.73, 0.3, 1.39)`（用于媒体与卡片过渡）；
  - `--ease-out`：`cubic-bezier(0.25, 0.46, 0.45, 0.94)`（透明度平滑淡入）；
  - `--ease-expo`：`cubic-bezier(0.19, 1, 0.22, 1)`。
- **JS 缓动与渲染（`plugins/motion.client.ts`）**：在客户端插件中向 GSAP 注册 `CustomEase`、`ScrollTrigger`，并提供同名 `linear(...)` 插值曲线（`jitterOvershoot` / `jitterSpring` / `jitterBackOut`）与 `lottie-web` SVG 渲染器实例。
- **按钮双层胶囊结构**：公开页主按钮为外层 `<a class="btn-primary|btn-secondary">` + 内层 `<span class="btn-inner">`；hover 时外层不动、内层 `scale(1.05)`，`:active` 内层 `scale(0.9)`。写作台按钮不使用 `.btn-inner`，不受该规则影响。
- **项目卡片悬停**：卡片整体上移 `-6px`（弹簧曲线）+ 柔阴影加深 + 封面媒体缩放 + 暗色毛玻璃遮罩淡入 + 居中「查看详情 ↗」胶囊弹出。
- **文章列表行悬停**：`::before` 柔色圆角衬底淡入、标题右移并转强调色、右侧圆钮箭头缩放高亮。
- **顶栏与导航（`AppHeader.vue` + `assets/css/header.css`）**：
  - 悬浮胶囊顶栏，左品牌标识、中公共栏目链接、右主题切换 / GitHub / 登录态「写作台」入口；
  - 激活指示器 `.nav-indicator` 平滑滑动至当前栏目；
  - 博客/项目支持悬停下拉面板（mega menu），面板内分类卡片错峰弹入，主容器 grid `0fr → 1fr` 高度展开；按 `Escape` 或移出导航触发收起；
  - 向下滚动后顶栏切换为紧凑悬浮胶囊形态，回到顶部恢复完整顶栏。

## 2. 视觉令牌（Theme Tokens）

| 令牌 | 浅色主题（默认） | 深色主题 | 用途 |
| --- | --- | --- | --- |
| `--bg` | `#ffffff` | `#121116` | 页面底色 |
| `--surface` / `--card-bg` | `#f8f7fa` / `#ffffff` | `#1a1920` | 分区与卡片底色 |
| `--ink` | `#19171c` | `#edecef` | 标题与正文主色 |
| `--muted` | `#5f5c66` | `#b6b2c0` | 摘要与元信息（浅/深均满足 ≥4.5:1） |
| `--soft` | `#6e6876` | `#9a95a8` | 次级说明、日期、返回链接（浅/深各常用底色对比度均 ≥4.6:1） |
| `--accent` | `#b593ff` | `#b593ff` | 品牌主色 |
| `--accent-deep` / `--accent-soft` | `#6d35d6` / `#f1ebff` | `#c8adff` / `#29223d` | 徽章、标签与交互强调色（配对对比度浅 ≈5.8:1、深 ≈7.8:1） |
| `--border` | `#ebe9f0` | `#2c2a37` | 分隔线与边框 |

- **字体**：正文与 UI 使用 Inter Variable，大标题使用 Inter Tight Variable，中文回退系统无衬线字体栈。字体许可证见 `licenses/`。
- **无障碍**：全站提供「跳到主要内容」跳转链接（`.skip-link`，键盘 Tab 首个聚焦，回车后焦点落在 `<main id="main-content" tabindex="-1">`）；主题按钮 `aria-label` 随当前主题动态切换（「切换到深色模式 / 切换到浅色模式」）；交互元素 `:focus-visible` 有明确描边。
- **响应式**：窄屏（≤900px 及 390px 手机宽度）降为单栏，标题字号使用 `clamp()` 缩放，顶栏收纳为菜单按钮，所有页面横向无溢出。

## 3. 首页结构与首屏动画

1. **顶部导航**：见 1.1 顶栏结构，深浅主题与内页完全一致。
2. **首屏 Hero（`HeroJitter.vue`）**：
   - 文案两行 `Make ideas` / `in motion.`，采用 Lottie 矢量动画（资源位于 `assets/animations/heroIntro.json`，派生封装于 `heroIntroAsset.ts`），包含逐字母缩放/位移入场与弹簧回弹；
   - 使用 GSAP timeline 驱动 playhead 至末帧后定格；监听 `document.documentElement.dataset.theme` 切换浅/深配色版本时，在独立 wrapper 中完成新实例首帧渲染（`goToAndStop(末帧)`）后再替换并销毁旧实例，避免销毁回调清空共享容器导致文字消失，切换主题不重新播放动画；
   - Lottie 素材保留原工具导出的署名层。
   - 下方依次是胶囊灰副标题与主 CTA「Explore my work」（指向 `/projects`）及次级入口。
3. **精选项目区（`#home-featured`）**：项目卡网格，滚动进入视口时由 `useScrollReveal` 触发错峰弹性入场。
4. **最新文章区**：最新公开博客列表行（`PostRow`），滚动入场与悬停滑移微交互。

## 4. 滚动入场与内容预览

- **滚动入场（`composables/useScrollReveal.ts`）**：在 `app.vue` 调用一次。使用 `IntersectionObserver`（`threshold: 0.06`, `rootMargin: 0px 0px -7% 0px`）监听带 `data-rv` 的元素，进入视口后用 GSAP 同时播放透明度与位移/缩放（完成后移除 `data-rv` 与内联样式，DOM 回到干净终态）；路由切换后重置并重新扫描。写作台 `/admin` 与预览 `/preview` 下跳过入场动画。
- **项目封面（`ProjectCard.vue` + `ProjectPreviewArt.vue`）**：
  - 若条目设置了 `coverUrl`，优先展示真实封面图、GIF 或视频；
  - 未设置封面时展示项目定制的矢量产品界面预览插画（根据项目特征使用不同的排版、代码窗口、指标面板与配色），不使用单个大字或纯标签占位；
  - 未显式提供封面图的 Markdown 正文图片自动带 `loading="lazy"` 与 `decoding="async"`，封面图带与标题一致的 `alt` 文本。

## 5. 内页排版

- **列表页（`/blog`、`/projects`、`/fragments`）**：顶部标题与简短说明；博客支持标签胶囊与关键词筛选，随笔支持形态筛选（`essay` / `note`）与标签筛选，项目支持通过 `?tag=` 筛选并在有激活标签时显示可清除的标签条。分页与筛选状态写入 URL query（`page`、`tag`、`q`、`kind`），刷新与分享链接状态一致。
- **详情页**：标题、日期、最近更新时间与阅读时长（无字数时不显示时长）、正文 Markdown 由共享 `packages/markdown` 渲染（白名单清洗、代码块高亮、h2/h3 自动目录、外链 `rel="noopener noreferrer"`、图片懒加载与 `alt`）。详情页标签链接指向所属模块列表（`/blog`、`/projects` 或 `/fragments` 对应 `?tag=`）。项目详情若填写了 `projectUrl` 或 `repoUrl`，展示「在线预览 ↗」「GitHub 源码 ↗」按钮。无数据或未公开内容返回真实 HTTP 404 与定制错误页。
- **关于页（`/about`）**：优先读取后台设置的绑定页面内容或自定义介绍，后端未配置时回退到默认个人介绍文案。

## 6. 写作台设计（主站同源 `/admin`）

- **入口与导航一致性**：工作台与公共站共用同一个 Nuxt 应用、同一套顶栏胶囊和浅/深主题。登录后顶栏出现「写作台」，工作台区域为圆角边框的三栏工作卡片，工作态隐藏公共页脚。
- **未登录与登录页**：极简居中卡片，保留正常公共页脚与公共顶栏；`/admin`、`/login`、`/preview` 均下发 `X-Robots-Tag: noindex, nofollow` 并输出 `<meta name="robots" content="noindex, nofollow">`，同时在服务端响应上配置 `Cache-Control: no-store` / `private, no-store`。
- **样式隔离**：公共页 CSS 变量驱动 `--a-*` 工作台变量；Tailwind CSS v4 仅提供无 preflight 的工具类，并由自定义 PostCSS 插件限定在 `.admin-scope` 内，避免影响公共页面。
- **三栏工作区**：左栏内容类型与快捷筛选、标签/媒体/回收站/设置/账号管理入口；中间搜索、状态页签、条目卡片列表与「+ 新建」下拉；右侧无边框标题 + CodeMirror 6 Markdown 编辑器，支持源码/分栏/预览切换、签名预览新窗口打开与右侧设置抽屉。
- **设置抽屉**：包含发布状态、可见性（公开/私密）、URL Slug 与公开 URL 预览、首页精选、标签增删与主标签、摘要、封面图上传/选图、项目链接与仓库链接（服务端严格校验仅允许合法的 `http(s)://` 地址）、随笔形式和历史版本对比与回滚。
- **发布校验**：草稿标题留空时暂存为「未命名内容」以便自动保存；状态为「已发布」时必须提供有效标题（后端返回 `TITLE_REQUIRED` 拒绝无标题发布）。标签自动去除首尾空白、合并连续空格并按大小写不敏感去重。
- **反馈与容错**：顶栏区分「已保存 / 未保存更改 / 正在自动保存 / 保存异常 / 版本冲突待处理」，401 会话过期时弹出「重新登录」浮层而不卸载编辑器，重登后自动续存；路由与刷新离开带未保存保护。移动端（≤900px）左栏收纳为抽屉菜单，≤640px 列表与编辑器互切不横向溢出。
