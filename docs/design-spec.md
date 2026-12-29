# Steph：Jitter 高保真首页设计规格（第 3 版 · 方向 B）

> 状态：第 3 版（方向 B），已实施并完成验收（2026-12-24）。本文件替换第 2 版的「首屏环绕运动编辑器面板」方案。
>
> 方向演进：第 1 版为内容型首页 → 第 2 版在首屏放白底动画 Hero + 周围环绕的 Layers / Easing / 时间轴面板与几何贴纸 → 审计对照线上 `jitter.video` 后，最终采用 **方向 B**：首屏只做「白底大留白 + 两行字本身精细入场 + 句号紫方块演员闭环」，把可交互的工具动画演示独立成首屏下方的 **Motion Studio** 模块。
>
> 核心原则不变：复刻 Jitter 当前的排版尺度、色彩关系、动效节奏和控件比例；品牌、文案、字体资产与动画实现归属于 Steph，不搬运 Jitter 的 Logo、商业字体文件、Lottie JSON 或官方文案。

## 1. 设计目标与边界

本站服务两类人：

- **Steph 自己**：能快速进入技术博客、项目作品、个人随笔。
- **其他访客**：第一眼感受到克制、精准的动感与个人风格，能亲手试玩动效曲线，并进入真实内容。

不做账户体系，因此没有登录、注册、用户仪表盘或权限入口。两类用户看到同一个首页，三个真实模块都放在顶部导航。

### 当前必须有

1. 透明 → 滚动后浮动白底卡片的 Header（Steph 品牌 + 三个模块链接，无右侧假账户按钮）。
2. 首屏垂直居中栈：灰色 eyebrow pill → 两行英文巨型标题 `Ideas,` / `in motion.` → 中文辅助说明 → 紫色主 CTA `Read the blog`。
3. 首屏文字动画：遮罩裁切的两行错峰升起 + 紫方块作为「句号演员」从上方落入句号槽位、触底挤压、回弹、收缩退场并交还真句号，最后留下干净的纯文字终态；结束后出现 Replay 圆钮。
4. 首屏下方的 **Motion Studio**（独立工具动效演示模块）：图层选择、Easing 曲线与预设、时长预设、选中框联动、播放头与关键帧轨道、Move Y / Rotate / Progress 实时读数、入视口自动演示与离屏自动暂停。
5. 模块入口区（`Explore` + 三张模块卡，来自 `SITE_MODULES` 注册表）与极简 Footer。
6. 全首页严格白底（`color-scheme: light`）、桌面高保真、手机可读可用且触控目标达标。

### 当前明确不做

- 首屏围绕文字摆放的悬浮工具面板、散落贴纸、网格背景板或夸张轨迹线。
- 首屏文案区残留彩色方块：方向 B 终态 H1 为纯 `#19171C` 文字（含真句号），无任何残留色块。
- 登录、注册、用户菜单、主题切换按钮（首页 light-only，不改内页暗色能力）、Newsletter、客户 Logo、假统计数字（如「Over 20,000…」）。
- 自动无限循环的首屏主动画、滚动锁定、pin、长段 scrub 营销叙事。
- 假案例、假文章、占位媒体、Jitter 官方文案或设计师作品、搬运 Jitter Lottie/商业字体。

## 2. 固定参考快照与线上实测基准

研究基准日期：2026-12-23 至 2026-12-24，以线上版本 `https://jitter.video/?ref=landing.love` 实测为准。

- 页面：`https://jitter.video/?ref=landing.love`（研究时 bundle 标记 `v2026-12-22-5f49b8b`）
- 参考 CSS / 数据（仅用于测量，不复制资产）：`style-D6eyW7nn.css`、`heroData-BWsAGhAS.js`、`hero-animation-2026-desktop@1x-Dxglezf3.js`

### 1440×900 线上实测值

| 项目 | Jitter 线上实测 | 本项目实测（1440×900 终态） |
|---|---|---|
| Hero 内容起始 `y` | `heroInner.y = 190` | pill `y = 190.00`（差 0px） |
| Eyebrow pill | 灰底 `rgb(242,241,243)`（`#F2F1F3`），`y=190..224`（h≈35），宽 ≈426px（文案 `Superagents… Learn more`） | 宽 `178.89`（文案更短），`y=190.00`、`h=35.59`、背景 `rgb(242, 241, 243)`，中心 `cx=719.99` |
| H1 文案 | `Design in motion.` / `Now with AI.`（17 / 11 字符） | `Ideas,` / `in motion.`（6 / 10 字符，Steph 自有文案） |
| H1 字体 / 字号 / 字重 / 字距 / 颜色 | `TWK Lausanne`（商业字体）/ `80px` / `800` / `-2.4px` / `rgb(25,23,28)` | `Inter Tight Variable`（OFL 自托管）/ `80px` / `800` / `-2.4px` / `rgb(25, 23, 28)`（除字体外逐项一致） |
| H1 行高与盒模型 | `line-height: 72px`（0.9），盒 `x=290, y=255, w=860, h=144`，`cx=720` | `line-height: 76px`（0.95），盒 `x=544.19, y=253.59, w=351.61, h=152`，`cx=720.00`（顶边仅差 `-1.41px`） |
| H1 墨迹范围（像素级） | 行 1 `y259..332`（w629, cx=720），行 2 `y338..396`（w460, cx=721.5） | 行 1 `y263..332`（w208, cx=718.5），行 2 `y333..397`（含句点，w345, cx=719）；行 2 墨迹底边差 1px |
| H1 → 下一元素间距 | H1 底 `396` → CTA 顶 `429`（间距 33px，无副标题段） | H1 盒底 `405.59` → 中文说明 `y=427.59..453.18` → CTA 顶 `479.19`（多了中文说明行） |
| 主 CTA | `Try Jitter for free`：`x=598, y=429, w=245, h=60`，`#B593FF`（`rgb(181,147,255)`），圆角 `50px`，中心 `cx=720` | `Read the blog →`：`x=596.02, y=479.19, w=247.95, h=60`，`rgb(181, 147, 255)`，圆角 `50px`，中心 `cx=720` |
| CTA 下方元素 | 社会证明文字（`Over 20,000…`） | Replay 圆钮 `44×44`（`x=698, y=557.19, w=44, h=44`，`cx=720`，白底 `#E5E4E7` 描边） |

### Jitter 首屏动效 DNA（逐帧像素测量）

- 标题与周围图形由 Lottie `<canvas>`（约 `1024×405.3`）叠加真实 DOM H1 呈现；终态 DOM H1 始终是可读真实文字。
- 逐帧抓取的 34 帧显示：标题内部/周围会出现两个强调方块演员——**天空蓝 `#6FC6FF`**（约 `t=1202ms` 出现，在第一行词间跳动）与**柠檬黄 `#F5FF63`**（约 `t=1293ms` 出现，在第二行右侧词间跳动），随后分别在 **`t≈2251–2358ms`** 与 **`t≈2460–2560ms`** 之间收缩/移出消失。
- **终态只有纯黑两行文字、灰色 pill 和紫色 CTA，标题上不留任何彩色方块。** 这正是方向 B 的核心依据：把「色块演员与文字的交互」留在文字与句号上，而不是在首屏外围堆三块面板。为保持 Steph 的单色克制与紫色品牌识别，方向 B 使用**一个 `#B593FF` 句号演员**完成落点、挤压、回弹、退场与句号交接。

## 3. 页面结构

```text
Header（初始透明，滚动后浮动白底卡片）
└─ Steph  |  技术博客 · 项目作品 · 个人随笔（来自模块注册表）

main（[data-home-page]，承载 data-hero-state / data-hero-progress）
├─ Hero（[data-home-hero]，min-height: calc(100svh - 16px)，白底大留白）
│  ├─ 灰色 pill：● Design, code & motion
│  ├─ H1：Ideas, / in motion.（真实 DOM 文本，遮罩裁切）
│  │   ├─ 句号 span（.，默认由动画交接点亮）+ 0 宽定位锚点 marker
│  │   └─ 紫方块演员 span（position: absolute，opacity 0 默认隐藏）
│  ├─ 中文说明：设计、代码，以及一些正在发生的想法。
│  ├─ 紫色主 CTA：Read the blog → /blog/
│  └─ Replay 槽位：结束后出现的 44×44 重播圆钮
│
├─ Motion Studio（[data-studio-section]，下方独立动效实验模块）
│  ├─ 标题行：Motion Lab / Play with the motion. + 中文说明 + 播放/暂停钮 + Replay 钮
│  └─ 编辑器窗口：Layers 左栏 | Stage 舞台中栏（含选中框） | Inspector 右栏（曲线/时长/读数） + 底部 Timeline
│
├─ Modules 入口区（.home-modules）
│  └─ Explore / 继续看看这里的内容 + 3 张模块卡（blog / projects / fragments）
│
Footer
├─ © 2026 Steph
├─ 技术博客 / 项目作品 / 个人随笔
└─ Back to top ↑
```

### 文档绝对垂直栈（实测）

| 视口 | Hero | Motion Studio section | 编辑器窗口 | Modules 入口区 | Footer | 页面总高 `scrollHeight` |
|---|---|---|---|---|---|---|
| 1440×900 | `0..884`（h884） | `884..1773.69`（h889.69） | `y1100.3`，`x136 w1168 h605.39` | `1773.69..2094.91`（h321.22） | `2094.91..2174.91`（h80，x290 w860） | `2175` |
| 1728×900 | `0..884` | `884..1773.69` | `y1100.3`，`x280 w1168 h605.39` | `1773.69..2094.91` | `x274 w1180` | `2175` |
| 390×844 | `0..546.69` | `546.69..1877.92` | `y791.86`，`x24 w342 h1050.06`（纵向堆叠） | `1877.92..2515.14`（单列三卡） | `2515.14..2613.14`（h98） | `2613` |

约束：

- 全页只有一个 `h1`（`#home-title`，`aria-label="Ideas, in motion."`），H1 始终是真实 DOM 文本，不画进 canvas 或图片。
- 三档宽度 `scrollWidth === innerWidth`，零横向溢出；不锁滚动、不 pin、无人工 spacer。
- Header、模块卡与 Footer 的模块名称均来自 `SITE_MODULES` 注册表。
- 内层容器宽度档位与 Header 对齐：`max-width: 400px`（基础）/ `680px`（≥641px）/ `860px`（≥1025px）/ `1180px`（≥1441px）/ `1320px`（Hero 内容 ≥1729px）；Motion Studio 外层面板 `max-width: 1240px`（编辑器内宽 1168px），Footer 宽度与 Header 相同（860px @1440）。

## 4. 品牌与文案定稿

| 元素 | 定稿 |
|---|---|
| 品牌 | `Steph`（左上角仅一次，不重复写 `STEPH steph`） |
| Hero eyebrow | `Design, code & motion` |
| H1 第一行 / 第二行 | `Ideas,` / `in motion.`（第二行末尾为真句号 `.`） |
| 中文说明 | `设计、代码，以及一些正在发生的想法。` |
| 主 CTA | `Read the blog`（链接 `/blog/`，右侧 20px 箭头 SVG） |
| Replay accessible name | `Replay hero animation` |
| Motion Studio | eyebrow `Motion Lab`；H2 `Play with the motion.`；中文副标题 `选一个图层，换一条曲线或时长——舞台、选中框、曲线和播放头都在同步运行。` |
| Motion Studio 图层 | `Pill card`（Component / tag `Card`）、`Badge`（Shape / tag `Badge`）、`Move.`（Type / tag `Move.`） |
| Motion Studio 传输按钮 | `播放演示` / `暂停演示`（`[data-studio-toggle-label]`），Replay `aria-label="Replay studio animation"` |
| 模块区标题 | eyebrow `Explore`，H2 `继续看看这里的内容` |
| 页脚版权 | `© 当前年份 Steph` |

「个人记录」可见名固定为「个人随笔」：`src/modules/fragments.ts` 的 `label` 为 `个人随笔`；内部 id 仍为 `fragments`，路由仍为 `/fragments/`，旧 `/essays/:slug`、`/notes/:slug` 静态 301 重定向与 `essay | note` 内容模型不变。

## 5. 视觉 Token 与色彩纪律

### 页面 UI Token

| Token | 值 | 用途 |
|---|---|---|
| `--home-bg` | `#FFFFFF` | 唯一首页背景 |
| `--home-ink` | `#19171C` | 标题、正文、深色控件 |
| `--home-muted` | `#6E6E73` | 次要文字 |
| `--home-surface` | `#F2F1F3` | pill、Motion Studio 外层面板、hover 浅灰表面 |
| `--home-line` / `--home-surface-strong` | `#E5E4E7` | 分隔线、描边、媒体槽 |
| `--home-accent` | `#B593FF` | 主 CTA 背景、首屏句号演员方块 |
| `--home-accent-strong` | `#7A40ED` | 圆点、链接/focus、Motion Studio 选中框、曲线、曲线圆点、手柄 |

### 彩色使用边界（实测像素核验）

- **首屏 Hero**：只有白底、近黑字、浅灰 pill（内含 `#7A40ED` 小圆点 + 22% 紫半透明光晕）、`#B593FF` 主 CTA 与短暂出现的 `#B593FF` 句号方块。黄 `#F5FF63`、橙 `#FF7300` 在首屏视口实测为 **0 像素**。
- **Motion Studio 舞台**：黄 `#F5FF63` 只用于 `Badge` 图层本体底色（72×72 圆角方块，内嵌 `#19171C` 四角星形）及其图层缩略图缩微；橙 `#FF7300` 只用于 `Move.` 字标下方的 5px 圆角下划线（同样只出现在舞台与缩微缩略图内）。舞台实测黄色块 bbox 约 `68×68`（缩放姿态下），橙色下划线约 `112×5`。
- **Motion Studio UI 控件（Inspector / 曲线 / 按钮 / Header / CTA / Footer）**：实测黄、橙像素均为 **0**；交互强调色只用紫系（`#7A40ED` 曲线与选中框、`#B593FF` 主按钮底）。禁止紫渐变背景、霓虹、多层玻璃拟态。

### 白底策略

- `HomePage.astro` 设 `:root[data-page='home']` 与 `[data-theme='dark']` 下首页均为 `color-scheme: light; background: #fff; scroll-padding-top: 112px`。
- 首页不渲染 `ThemeToggle`，不修改内页保存的主题偏好；系统深色偏好下首页依旧纯白浅色（已由视觉测试验证）。
- 内页 `/blog`、`/projects`、`/fragments` 保留原有主题切换与暗色能力，互不污染。

## 6. 字体与排版

### 字体资产

- 英文展示与按钮：`Inter Tight`（Variable，`800` 标题 / `600` 按钮与 pill），通过 `@fontsource-variable/inter-tight` 本地打包。
- 正文：`Inter`（Variable，`400`），通过 `@fontsource-variable/inter` 本地打包；中文回退 `PingFang SC / Microsoft YaHei / system-ui`。
- 字体为 OFL 许可，license 存放于 `public/fonts/`；**不请求** Google Fonts、Jitter CDN 或商业字体 TWK Lausanne。

### 响应式字号与行高（与 Jitter 同档关系）

| 视口断点 | H1 字号 / line-height | 行高 px | 字距 | Hero 内容容器 max-width | Hero 上边距 padding-top |
|---|---|---|---|---|---|
| 基础（<641px） | `64px / 0.84` | 53.76px | `-1.9px` | `400px` | `116px` |
| `≥641px` | `64px / 0.84` | 53.76px | `-1.9px` | `680px` | `140px` |
| `≥1025px`（1440 在此档） | `80px / 0.95` | 76px | `-2.4px` | `860px` | `190px`（`min-height: calc(100svh - 16px)`） |
| `≥1441px`（1728 在此档） | `115px / 0.95` | 109.25px | `-3.6px` | `1180px` | `210px` |
| `≥1729px`（1920 在此档） | `140px / 0.95` | 133px | `-4.5px` | `1320px` | `210px` |

注意：`1728px` 仍属 115px 档，`1920px` 才进入 140px 档。Jitter 在 1440 的行高是 `0.9`（72px），本地取 `0.95`（76px）是为了配合遮罩盒留出更舒展的字行间距；两行整体墨迹底边与 Jitter 仅差约 1px（`397` vs `396`）。

遮罩裁切盒 `.home-title__mask`：

- `overflow: hidden`，`padding: 0.12em 0.08em 0.22em`，`margin: -0.12em -0.08em -0.22em`。
- 外扩 padding 让字母下伸部（如 `,`）和负字距边缘不被裁掉，负 margin 抵消占位，使布局盒仍为精确的两行 `2 × line-height`；line2 内部 `position: relative` 供句号锚点与方块演员定位。

其他文字规格：

| 元素 | 规格 |
|---|---|
| Header 品牌 | `21px`，Inter Tight `800`，`#19171C` |
| Header 导航链接 | `15px / 600`，`#6E6E73`（active/hover 文字 `#19171C`、底 `#F2F1F3`）；移动端 `12.5px` |
| Hero pill | `14px / 600` Inter Tight，容器 `min-height: 34px`、`padding: 7px 12px`、圆角 `999px` |
| 中文说明 | 桌面 `16px`（移动 `15px`）`#6E6E73` Inter + 中文字体，`margin: 22px 0 0`，不压缩中文字距 |
| 主 CTA | `20px / 600` Inter Tight（移动 `18px`），`letter-spacing: -0.4px` |
| Footer | `14px` Inter |

## 7. 桌面布局规格

### Header

- 固定于顶部：`position: fixed; top: 16px; padding-inline: 20px`（移动端 `top: 8px`）。
- 内层 `.home-header-inner`：`height: 64px`（移动端 `58px`），`border-radius: 20px`，grid `minmax(0,1fr) auto minmax(0,1fr)`，宽度 `860px @1440`（`x=290..1150`，与 Jitter `860px` 容器左右边界完全一致）。
- 初始 `background: transparent`、无边框、无阴影；`.is-scrolled` 时切换为 `rgba(255,255,255,0.94)` 背景 + `1px #E5E4E7` 边框 + `box-shadow: 0 24px 64px rgb(25 23 28 / 10%)` + `backdrop-filter: blur(18px)`。
- 用 1px `.home-header-sentinel` + `IntersectionObserver` 双向切换 `.is-scrolled`（不依赖持续 scroll 计算）。
- 品牌左置，三个模块链接居中（实测 `nav` `cx=720.00`）；**不放**右侧 `Log in` 或假账户按钮（与 Jitter 有右侧登录/CTA 的多区导航是有意差异，遵循本站无账户体系决策）。与 Jitter 在 `y≈72` 导航基线不同，本地浮动胶囊内容位于 `y=16..80`。

### CTA 与 Replay

- 主 CTA 复刻 Jitter 控件比例：`height: 60px`（移动 `56px`）、`padding: 8px 50px`、`border-radius: 50px`、`background: #B593FF`、`color: #19171C`、`margin-top: 26px`。
- 交互：`hover` 时 `scale(1.05)`，`active` 时 `scale(0.9)`，`focus-visible` 使用紫色高亮描边；`from page load` 起即为真实 `<a href="/blog/">` 链接，不等动画结束才注册点击。
- 因中文说明行的存在，本地 CTA 顶部 `y=479.19` 比 Jitter 的 `429` 低约 50px（属已定稿文案结构的有意差异）；按钮本身高度、圆角、底色、宽度（`247.95` vs `245`）和居中轴（`cx=720`）完全对齐。
- Replay 放在固定预留槽 `.home-replay-slot`（`min-height: 44px; margin-top: 18px`）内，`44×44` 白底圆钮，默认 `hidden` 不占视觉焦点，动画完成后去掉 `hidden` 并加 `.is-visible` 淡入；因此 Replay 出现/消失不会引起页面布局跳动。

### Footer

- 高度 `80px`（移动 `98px`），顶部 `1px #E5E4E7` 分隔线；容器 `860px @1440` 与 Header 对齐。
- 左侧版权，右侧模块链接 + `Back to top` 锚点（`#top`）；不加社交图标、RSS 或 Newsletter。

## 8. 首屏文字与句号演员动画

实现文件：`src/ui/motion/hero-timeline.ts`（导出 `mountHomeMotion(root)`，内部 `mountHeroAnimation`；作为动态 chunk 仅在非 reduced-motion 分支加载）、`src/ui/motion/floating-header.ts`（Header 哨兵，不依赖 GSAP）、`src/ui/motion/static-home.ts`（reduced-motion 静态分支与 Studio 静态切换）。HomePage 脚本先挂 Header，再按 `prefers-reduced-motion` 分流：reduce 走静态分支（零 GSAP 下载），否则 `import()` 动效 chunk；`html.hero-will-animate` 首帧初始态类在挂载或 2500ms 兜底后移除。
总时长 **`HERO_DURATION = 1.95s`**，`repeat: 0` 单次播放，`paused: true` 构建后在下一帧 `play(0)`（桌面 >1024px 且 `no-preference`）。

### 8.1 测量与初始状态

- 定位与字号解耦：`measureActorHome()` 读取 `period.offsetLeft + period.offsetWidth * 0.5 - actorSize * 0.5` 与 `marker.offsetTop - actorSize`（均为未受 GSAP transform 影响的本地布局偏移，因此 line2 升起过程中方块落点始终精确对准句号槽）。`actorSize` 为 `0.205em`（80px 下实测 `16.39px`），`drop = fontSize * 1.05`，`bounce = fontSize * 0.28`（80px 下 `22.4px`）。`document.fonts.ready` 后若仍在播放会重新测量一次。
- 同步 `gsap.set` 初始状态（防 FOUC）：line1 `yPercent: 116, rotation: 5`，line2 `yPercent: 116, rotation: 4`（`transformOrigin: '0% 100%'`）；`period` `autoAlpha: 0, scale: 0.4`；`actor` 位于句号正上方 `drop` 高度、`rotation: -75`、`scaleX/Y: 0.6`、`autoAlpha: 0`；`pill` `y: 10, scale: 0.94, autoAlpha: 0`；`intro` `y: 12, autoAlpha: 0`；`cta` `scale: 0.45, autoAlpha: 0`。

### 8.2 精确时间轴（秒）

| 起始 t | 目标 | 动作参数 | 时长 / 缓动 | 说明 |
|---|---|---|---|---|
| `0.00` | line1 | `yPercent: 0, rotation: 0` | `0.9s` / `power3.out` | 第一行在遮罩内升起归位 |
| `0.13` | line2 | `yPercent: 0, rotation: 0` | `0.9s` / `power3.out` | 第二行错峰 0.13s 跟随升起 |
| `0.45` | actor | `autoAlpha: 1` | `0.1s` / `none` | 紫方块淡入 |
| `0.45` | actor | `y: actorHome.y, rotation: 0, scaleX/Y: 1` | `0.36s` / `power2.in` | 重力加速下落，`t=0.81s` 抵达句号槽 |
| `0.81` | actor | `scaleX: 1.32, scaleY: 0.7` | `0.09s` / `power2.out` | 触底横向挤压（squash） |
| `0.90` | actor | `y: home - bounce, scaleX: 0.86, scaleY: 1.14, rotation: 12` | `0.2s` / `power1.out` | 拉伸起跳（stretch & bounce） |
| `1.10` | actor | `y: home, scaleX: 1.12, scaleY: 0.88, rotation: 0` | `0.18s` / `power1.in` | 再次回落、轻触地面 |
| `1.28` | actor | `scaleX: 1, scaleY: 1` | `0.12s` / `power2.out` | 形变回稳 |
| `1.48` | actor | `scale: 0, autoAlpha: 0, rotation: 40` | `0.26s` / `back.in(1.5)` | 方块演员向后预缩并退场 |
| `1.52` | period（真句号） | `autoAlpha: 1, scale: 1` | `0.3s` / `back.out(2)` | 紫方块交还给真实排版句号 `.` |
| `0.38` / `0.68` / `0.82` | pill / intro / cta | 归位 + 不透明 | `0.55s` / `0.5s` / `0.72s`（`power2.out` / `power2.out` / `back.out(1.7)`） | 周围 UI 克制错峰进入，非整页统一淡入 |
| `1.94` | 空 tween | `{ duration: 0.01 }` | 收尾至 `1.95s` | 对齐 `HERO_DURATION` |

`onComplete` 执行 `setStaticFinal('complete')`：先暂停元素 CSS transition → `gsap.set(..., { clearProps: 'transform,opacity,visibility' })` → 强制 reflow 后恢复 transition → `actor` 设 `autoAlpha: 0` → 根节点写 `data-hero-progress="1"`、`data-hero-state="complete"` → 显示 Replay。这样 hover 过渡从干净的身份矩阵起步，终态 CSS 与无 JS 完全一致。

### 8.3 实测运动轨迹（1440×900 真实浏览器 CDP 逐帧核验）

- 紫方块水平中心 `cx ≈ 883.5`，句号 `.` 水平中心 `883.91`（水平对准误差 <0.5px）。
- 点击后 `relMs ≈ 648ms` 首次在字间入画 → `765.41ms` 下落途中截得 `14×14` 实心紫块（`x877..890, y331..344`）→ `relMs ≈ 887.5ms` 触底（含首帧采集偏移 ~77ms，对应标称 `0.81s`）→ 弹起最高点相对触底回弹约 `22.5px`（与理论 `22.4px` 一致）→ `relMs ≈ 1687–1765ms` 收缩消失 → 之后至终态句号槽内深色墨迹像素 `221`、紫色像素 `0`。
- 终态全屏 ≥50px² 的 `#B593FF` 实心连通域**只有 1 个**，即主 CTA（`x596..843, y479..538, w248 h60`），H1 区无任何残留紫块（仅文字在紫底上的抗锯齿碎像素 <12px²）。

### 8.4 Replay、暂停与降级

- Replay：点击后若 `prefers-reduced-motion` 未开启，重建并从头播放时间轴；播放期间 `hideReplay()`（`disabled = true`），防止重复触发，结束后恢复。
- 页面隐藏：`visibilitychange` 在 `document.hidden` 时暂停时间轴，回到前台若之前在播则恢复。
- 静态分支：`gsap.matchMedia()` 对 `(max-width: 1024px), (prefers-reduced-motion: reduce)` 直接 `setStaticFinal('static')`（真句号在位、方块隐藏、无 Replay），不播放首屏运动。
- 无 JavaScript：HTML/CSS 默认状态即为完整终态（句号可见、紫方块 `opacity: 0`、Replay 带 `hidden`），整页完整可读可用。

## 9. Motion Studio 模块（下方独立工具演示）

实现文件：

- `src/ui/components/home/MotionStudio.astro`：标记与 scoped 样式（`1171` 行含完整响应式样式）
- `src/ui/motion/studio-config.ts`：图层、Easing、时长预设与曲线几何纯函数配置
- `src/ui/motion/studio-timeline.ts`：时间轴、自动演示状态机、渲染同步与生命周期挂载（由 `hero-timeline.ts` 的 `mountHomeMotion` 统一挂载与清理；reduced-motion 下由 `static-home.ts` 接管静态切换）

### 9.1 结构与视觉

> 2026-12-29 对齐记录：实现已与本节一致（播放/暂停主按钮紫底 `#B593FF`、Badge 为 72×72 圆角方块、card 为白色胶囊卡内含 `#7A40ED` 圆点，缩微缩略图与选中框同步）。此前的黑底按钮、圆形 Badge、紫底方块 card 属实现漂移，已修正。

- 外层 `.studio-section` 白底 `padding: 12px 20px 32px`；内层 `.studio-section__inner` 为 `#F2F1F3` 圆角 `32px` 大面板（`max-width: 1240px`）。
- 标题区：左 `Motion Lab` eyebrow（`#7A40ED` 圆点）+ `Play with the motion.` H2（Inter Tight 800，`clamp(32px, 3.6vw, 46px)`）+ 中文说明；右侧主按钮「播放演示/暂停演示」（紫底 `#B593FF`）+ 描边 Replay 图标圆钮。
- 编辑器窗口 `.studio-editor`（`[data-studio]`）：白底、`border-radius: 22px`、`1px #E5E4E7` 描边与柔和投影。顶栏 windowbar 含三圆点、标题 `Steph Studio — Untitled` 和右侧状态文本 `[data-studio-status]`（如 `0.42s / 1s`、`Settled`、`Paused`）。
- 三栏工作区（桌面实测宽 `192 + 738 + 236`）：
  - 左 `.studio-layers`（`192px`）：`图层 Layers` 标签 + 3 个 `button[data-studio-layer-btn]`，各含缩略图（`data-studio-thumb`）、名称、`kind`；`aria-pressed` 反映选中态。
  - 中 `.studio-stage`（`738px`，底 `#F8F8FA`）：3 个绝对定位槽位 `data-stage-slot`，归宿水平偏移 `--hx`（`homeX`），每个槽内有选中框 `data-studio-ring`（`1.5px #7A40ED` 边框 + 四角手柄 + tag 标签，仅选中层显示）与物件本体 `data-stage-item`：
    - `card`：白色胶囊卡内含 `#7A40ED` 圆点（带同元素缩微）。
    - `badge`：`72×72` `#F5FF63` 黄底方块 + 内部 `#19171C` 四角星形。
    - `type`：`Move.`（Inter Tight 44px `800`）+ 底部 5px `#FF7300` 橙色下划线。
  - 右 `.studio-inspector`（`236px`，底 `#FDFDFD`）：`属性 Inspector` 标签；Easing 曲线 SVG（`viewBox="0 0 204 116"`，`CURVE_VIEW={x0:14, x1:190, yTop:18, yBottom:78}`）+ 路径 `[data-studio-curve]`（`#7A40ED` 2.5px 描边，`buildCurvePath` 按 48 个采样点生成 `d`）+ 圆点 `[data-studio-curve-dot]`（`r=5.5`，白描边）；Easing 预设胶囊按钮 `[data-studio-ease-btn]`；Duration 预设按钮 `[data-studio-duration-btn]`；实时读数 `Move Y`（px）、`Rotate`（°）、`Progress`（%）。
- 底部 `.studio-timeline`：图层轨道标签 `[data-studio-track-label]`（如 `Card · Position & Scale`）、时间标尺（`0s` / 中点 `[data-studio-mid-label]` / 终点 `[data-studio-end-label]`）、轨道填充 `[data-studio-track-fill]`、首尾关键帧点 `[data-studio-kf]`、播放头 `[data-studio-playhead]`。

### 9.2 配置数据（`studio-config.ts`）

| 图层 id | 名称 / kind | `homeX` | 默认 ease | 默认时长 | `from` 姿态 `{x, y, rotation, scale}` |
|---|---|---|---|---|---|
| `card` | `Pill card` / `Component` | `0` | `spring` | `1`（1s） | `{ x: -18, y: -64, rotation: -14, scale: 0.68 }` |
| `badge` | `Badge` / `Shape` | `-142` | `inOut` | `1.4`（1.4s） | `{ x: -36, y: -42, rotation: -120, scale: 0.35 }` |
| `type` | `Move.` / `Type` | `146` | `out` | `0.6`（0.6s） | `{ x: 28, y: 38, rotation: 6, scale: 0.86 }` |

- Easing 预设 `STUDIO_EASE_PRESETS`：`out` → `Ease out`（`power2.out`）、`inOut` → `In & out`（`power2.inOut`）、`spring` → `Spring`（`back.out(1.7)`）。
- 时长预设 `STUDIO_DURATION_PRESETS`：`0.6`（`0.6s`）、`1`（`1s`）、`1.4`（`1.4s`）。
- 默认值：`DEFAULT_STUDIO_LAYER = 'card'`、`DEFAULT_STUDIO_EASE = 'spring'`、`DEFAULT_STUDIO_DURATION = '1'`。
- 响应式缩放：`homeScaleForStage(w)` 在 `w<380` 取 `0.62`、`w<520` 取 `0.8`、其余取 `1`；`travelScaleForStage(w) = min(1, max(0.6, w / 560))` 缩放位移幅度，保证窄屏不撞边。

### 9.3 渲染同步机制

- `clock.p` 由一条 GSAP 补间以 `ease: 'none'` 在 `durationSec` 内从 `0` 线性推进到 `1`（真实时间进度），`render()` 再取 `e = getEaseFn(preset.gsapEase)(p)`（缓动后进度）与 `factor = 1 - e`。
- 同一帧内同步更新：
  - 选中舞台物件的 GSAP transform：`x = from.x * travelScale * factor`、`y = from.y * travelScale * factor`、旋转与缩放同理（spring 过冲时 `factor < 0`，物件会越过终点再回落，而选中框 `ring` 同步跟随物件矩阵，保证选中框始终包住物件）；
  - 选中层缩略图 `[data-studio-thumb]`（缩微幅度：`rotation * 0.5`、`1 + (scale - 1) * 0.4`）；
  - 曲线圆点位置 `(curveX(p), curveY(e))`；
  - 播放头位置（`p` 的百分比）、轨道填充宽度、关键帧点亮态、`data-studio-progress`、`data-studio-pose-y` / `-rotation` / `-scale` 数据属性、`Move Y / Rotate / Progress` 文本读数与 windowbar 状态文本。
- 非选中图层由 `resetIdlePoses` 归位静止，舞台任何时刻只有当前选中图层在运动；点击其他图层立即切换选中并以其默认 ease/时长重播（自动模式下切入下一演示步骤，手动模式下按当前所选参数重播）。

### 9.4 自动演示与交互状态机

- 自动演示：进入视口后（IntersectionObserver 判定可见）自动以 `mode='auto'`、`wantsPlay=true` 开始演示，按 `card → badge → type → card` 顺序循环，每个图层采用自己的默认 ease 与时长，每段结束后停顿 `AUTO_HOLD_SECONDS = 0.55s` 再切下一段（一轮约 `4.65s`）。
- 自动暂停条件：滚出视口、`document.hidden` 或 `prefers-reduced-motion: reduce` 时 `canPlayNow()` 为 `false` 自动暂停；回到视口/前台后恢复（reduced-motion 下始终不播放）。
- 手动交互：用户点击任一图层、Easing 或时长按钮即切到 `mode='manual'`，更新对应 `data-studio-layer` / `data-studio-easing` / `data-studio-duration` 属性与 `aria-pressed`，把 `clock.p` 归零并立即重播该片段；「播放演示/暂停演示」切换 `wantsPlay` 并在播放完成态再次点击时重新播放；`Replay` 重播当前片段。
- `prefers-reduced-motion` 下：Studio 保持静态终帧，点击图层/曲线只静态切换选择与曲线形状、不触发位移动画（已由视觉测试验证）。无 JS 时保留静态终帧并显示 `<noscript>` 提示文案。

## 10. 模块入口区

- `section.home-modules`：`padding` 克制（实测整段高 `321.22px` @1440），顶部 eyebrow `Explore` 与 H2 `继续看看这里的内容`。
- 三张卡 `.home-module-card` 由 `SITE_MODULES` 渲染：`01 / 02 / 03` 序号、紫色 `↗` 箭头、`label`（技术博客 / 项目作品 / 个人随笔）与一句话说明（`设计工程、动效实现与开发笔记。` / `正在构建的工具、实验与作品。` / `短句、观察与尚未展开的念头。`）。
- 尺寸：桌面三列等宽 `277.33×152`（间隙约 14px，`860px` 容器内 `x=290 / 581.33 / 872.66`），≥641px 三列（`680px`），≤640px 单列，无横向溢出；整张卡为真实链接。

## 11. 移动端与降级边界

- `<=1024px`：首屏直接静态终帧（不播文字升起与紫方块动画），H1 字号按第 6 节断点缩放，仍严格保持两行（`Ideas,` / `in motion.`）且不溢出。
- `390×844` 实测：H1 `w281`（64px 档）、pill `y152`、中文说明 `y345`、CTA `56px` 高（`y399..455`），Hero 总高 `546.69px`；Header 单行 `58px` 高、无主题切换按钮、nav 不折行不溢出。
- 触控目标：Motion Studio 在 `390px` 下图层、曲线/时长胶囊、播放控制的可点击区域均 `≥44px`（由视觉测试第 5 套件验证）。
- `prefers-reduced-motion: reduce`：首屏与 Studio 全部静止在终态；无 JavaScript：1440px 与 390px 均完整静态可读、句号在位、紫方块与 Replay 隐藏。

## 12. 文件地图

以下文件为当前第 3 版（方向 B）的实际实现：

| 文件 | 职责 |
|---|---|
| `src/pages/index.astro` | HomePage 薄绑定，不读取内容集合 |
| `src/ui/pages/HomePage.astro` | 白底首页壳、Base、Inter Tight/Inter 字体导入、light-only 全局与 Header/`.home-body` token、页脚样式 |
| `src/ui/views/HomeView.astro` | Hero（pill、两行遮罩 H1、句号锚点与方块演员、中文说明、CTA、Replay 槽）、MotionStudio 挂载、模块入口区、客户端脚本入口 |
| `src/ui/components/home/MotionStudio.astro` | Motion Studio 完整标记、预设按钮映射与 scoped 响应式样式 |
| `src/ui/motion/hero-timeline.ts` | 首屏 1.95s GSAP 编排、句号锚点测量、Replay、降级与清理；导出 `mountHomeMotion`，动态 chunk |
| `src/ui/motion/floating-header.ts` | Header 哨兵浮动切换，不依赖 GSAP |
| `src/ui/motion/static-home.ts` | reduced-motion 静态分支：hero 静态终态数据 + Studio 静态选择/曲线切换，零 GSAP |
| `src/styles/fonts.css` | Inter Tight / Inter latin 子集 @font-face；首页 head preload 两个 latin woff2 |
| `src/ui/motion/studio-config.ts` | Studio 图层 / Easing / 时长预设、曲线 SVG 几何与 `buildCurvePath`、舞台缩放函数 |
| `src/ui/motion/studio-timeline.ts` | Studio 单时间轴同步渲染、自动/手动模式状态机、离屏与隐藏暂停、reduced-motion 静态分支 |
| `src/ui/layout/Base.astro` | 支持 `home` 模式（light-only、隐藏主题切换与多余 header-actions、浮动 Header 容器、极简 Footer） |
| `src/ui/components/ModuleNav.astro` | 注册表驱动的三个模块链接 |
| `src/modules/fragments.ts` | 可见 label `个人随笔`（id/path/model 不变） |
| `src/styles/global.css` | 共享基础 token；首页坐标只放各组件 scoped 样式内 |
| `public/fonts/` | Inter Tight、Inter 的 OFL license（WOFF2 由 Fontsource 打包） |
| `scripts/verify-home.mjs` | `npm run test:visual` 的 8 套件视觉验收 |

不修改 `domain` / `application` / `modules` 的依赖方向，UI 不直接调用 `getCollection`，隐私 chokepoint 保持不变。

## 13. 未来扩展规则

扩展遵循两条总原则：

1. **内容达到条件也不自动上首页，必须由 Steph 明确开启。**
2. **首页仍保持短；新增一个展示区前，先确认它替代什么，而不是无限向下累加。** 当前首屏下方已有 Motion Studio 与三张模块入口卡，不再随意增加第二个工具演示区。

- 案例卡轨：需至少 3 个真实公开带视觉媒体的案例，并由 Steph 明确开启 `cases`；3–5 个用静态网格或用户主动横滑，6 个以上才考虑惯性拖拽轨；reduced-motion 与触屏始终原生 `scroll-snap`。
- 模块内容区：每个模块至少 3 个真实公开条目才具备启用资格；只读现有 catalog，不放假数据；首页最多保留一个内容扩展区（当前默认不渲染任何文章/项目列表）。
- Motion Studio 扩展：新增图层或 Easing/时长预设优先只改 `studio-config.ts`（并在 markup 中对应渲染缩略图/按钮），不改时间轴核心同步公式。
- 移动端场景：如需移动端专属动效，复用 label 与时间轴 API，单独配置坐标与缩放，不把桌面整体缩小；默认继续共享静态终帧。
- 暗色版本：只有白底版稳定运行且确有需求后才单独设计调色；不通过简单反相得到暗色首屏，不提前挂 ThemeToggle。

## 14. 验收清单（2026-12-24 实测已通过）

### 范围与内容

- [x] 首屏只有文字 Hero（pill、H1、中文说明、CTA、Replay），无环绕面板、无散落贴纸、无网格底板。
- [x] 品牌只写 `Steph`；H1、中文说明、CTA 文案与第 4 节一致；导航与 Footer 使用「个人随笔」，路径 `/fragments/` 不变。
- [x] 没有登录、注册、主题切换、Newsletter、客户 Logo 或假统计数字。
- [x] Motion Studio 独立位于首屏下方，包含图层、选中框、Easing 曲线、时长、读数与关键帧时间轨，不是随机漂浮装饰。

### 桌面视觉与像素对照（14/14 通过）

- [x] pill 顶边 `y=190.00`（对齐 Jitter `190`），背景 `rgb(242,241,243)` 一致。
- [x] H1 为 `80px / 800 / -2.4px`、颜色 `#19171C`，盒顶 `253.59`（与 Jitter `255` 差 `1.41px`），中心 `cx=720.00`。
- [x] CTA 高 `60px`、圆角 `50px`、背景 `rgb(181,147,255)`（`#B593FF`）、中心 `cx=720`（宽 `247.95` vs `245`）。
- [x] 终态 H1 无残留色块，句号位为纯黑墨迹（`221` 深色像素、`0` 紫像素）；下落途中能截到实心紫方块演员（`14×14` 像素）。
- [x] 首屏黄/橙像素为 `0`；Motion Studio 舞台内有黄/橙物件色，而 Inspector 内黄/橙像素为 `0`。
- [x] 桌面与 390px 移动端零横向溢出；首页 light-only（`data-theme='light'` 与 `body` 白底，系统深色偏好下亦白底）。

### 动画与交互

- [x] 首屏 1.95s 单次播放：两行遮罩错峰升起 → 紫方块落句号位 → 挤压回弹 → 交还真句号 → 干净终态，Replay 确定性重播。
- [x] CTA hover/active 缩放回弹、Header 哨兵双向浮动切换正常。
- [x] Motion Studio：图层/选中环矩阵同步、曲线与时长切换、读数同步、播放头比例误差 ≤3%、Spring 过冲、离屏自动暂停与回视口恢复、暂停/重播均通过。
- [x] 390px 触控目标 ≥44px；`prefers-reduced-motion` 与无 JS 降级正确；`/blog`、`/projects`、`/fragments` 内页零回归（内页主题切换仍可用）。

### 工程与自动化结果

- [x] `npm test`：7 项架构/领域/隐私测试全部通过。
- [x] `npm run build`：公开构建与隐私指纹扫描通过。
- [x] `npm run test:visual`（`scripts/verify-home.mjs`）：8 个套件全部通过（`ALL PASSED (8 suites)`）。

本地像素审计 JSON、对比图与 GIF 证据保存在已被 Git 忽略的 `artifacts/` 目录中，不随仓库分发。

### 与 Jitter 的有意差异（明确保留，不算偏差）

1. **文案与字体文件**：文案为 Steph 自有 `Ideas, / in motion.`（6 / 10 字符）与 `Design, code & motion`，非 Jitter 的 `Design in motion. / Now with AI.` 与 `Superagents…`；因此两行文字宽度比 Jitter 短（行 1 墨迹宽 208 vs 629，行 2 宽 345 vs 460），但居中轴、字号、字重、字距、颜色与行 2 墨迹底边（`397` vs `396`）一致。字体用 OFL `Inter Tight` 替代商业字体 `TWK Lausanne`（字宽更紧凑）。
2. **中文说明行与 Replay**：按设计定稿保留中文说明，CTA 因此位于 `y=479.19`（Jitter 为 `429`），下方为 `44×44` Replay 而非 `Over 20,000` 社会证明。
3. **Header 无右侧账户按钮**：Jitter 导航靠左中偏（有 Log in / CTA 在右侧），本地三链接居中 `cx=720` 且位于 `top:16px` 浮动胶囊内。
4. **方块演员配色与数量**：Jitter 在标题内使用蓝 `#6FC6FF` + 柠檬黄 `#F5FF63` 两个演员跳动；方向 B 采用 Steph 紫 `#B593FF` 单一方块充当「句号演员」，把黄/橙色彩留给下方 Motion Studio 的舞台物件。
5. **动效实现方式**：Jitter 首屏图形层由 Lottie 驱动；本地用纯 DOM + GSAP（SVG 曲线 + CSS 变换），体积更小、文本可选、降级干净，不搬运 Jitter 的 Lottie 资产。
