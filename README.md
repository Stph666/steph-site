# Steph · 个人网站

个人博客、项目作品与生活随笔站点，基于 **Astro 6 + TypeScript + GSAP + Sveltia CMS** 构建。

仓库地址：https://github.com/Stph666/steph-site

## 快速开始

环境要求：Node.js `>= 22.12.0`

```bash
npm install
npm run dev          # 开发服务器（默认 http://localhost:4321）
npm test            # 领域规则、架构分层与隐私边界测试
npm run build       # 公开生产构建 + 私密内容指纹扫描（输出到 dist/）
npm run build:owner # 站长本地构建（包含私密条目，输出到 dist-owner/）
npm run test:visual # 浏览器视觉与交互回归测试（需先运行 npm run build）
npm run preview:public # 预览公开构建产物
```

## 目录与文件作用

| 路径 | 作用 |
| --- | --- |
| `astro.config.mjs` / `tsconfig.json` | Astro 与 TypeScript 配置 |
| `package.json` | 依赖与 npm 脚本 |
| `src/content.config.ts` | `blog`、`projects`、`fragments` 三个内容集合的 Zod Schema |
| `src/domain/` | 纯 TypeScript 领域规则：可见性、日期、排序、阅读时长、模块语义 |
| `src/modules/` | 各内容模块的模型、元数据与纯函数；`registry.ts` 是导航与模块唯一注册表 |
| `src/application/` | `ContentRepository` 端口与只读目录用例 |
| `src/adapters/astro/` | Astro 内容集合适配层；`content-repository.ts` 是全站唯一 `getCollection()` 入口 |
| `src/ui/layout/` | 全局基础布局、主题切换、页头与渐现逻辑 |
| `src/ui/pages/` / `src/ui/views/` | 首页与各模块页面组合、列表与详情视图 |
| `src/ui/components/` | 时间线、模块导航、首页 Motion Studio 等组件 |
| `src/ui/motion/` | 首屏 GSAP 时间轴、Motion Studio 状态机与降级逻辑 |
| `src/styles/` | 全局设计 token 与字体子集 `@font-face` |
| `src/pages/` | 路由薄绑定与旧链接重定向 |
| `src/content/` | Markdown 内容（`blog/`、`projects/`、`fragments/`） |
| `public/admin/` | Sveltia CMS 入口与集合配置（GitHub 后端） |
| `public/fonts/` | Inter / Inter Tight 的 OFL 字体许可证 |
| `scripts/check-privacy.mjs` | 公开构建后的隐私指纹扫描 |
| `scripts/verify-home.mjs` | 8 个套件的浏览器视觉与交互回归测试 |
| `tests/architecture.test.ts` | 架构依赖方向与领域规则测试 |
| `docs/ARCHITECTURE.md` / `docs/design-spec.md` | 分层架构说明与首页设计规格 |

## 内容可见性与隐私边界

- 内容 frontmatter 中的 `visibility: public | private` 控制构建产物是否包含该条目。
- **公开构建产物不包含私密条目**，但 Git 仓库本身的可见性取决于 GitHub 仓库设置。
- 本仓库设为公开，因此本地私密草稿 `2026-12-22-private-draft.md` 与 `src/content/**/private-*.md` 已通过 `.gitignore` 排除，不会提交或推送。本地新增的私密条目请使用 `private-` 文件名前缀，或直接在该草稿文件中续写。
- `dist-owner/` 包含私密内容，只能本地使用，**切勿部署到公开站点**。

## Sveltia CMS

后台入口位于 `/admin/`，GitHub 仓库已绑定为 `Stph666/steph-site`。若需更换仓库或配置 OAuth 登录，请修改 `public/admin/config.yml`。

## 未纳入 Git 的本地文件

构建产物、依赖与缓存、截图/GIF 验收产物、浏览器调研配置目录、一次性原型、Agent 交接文档以及各 AI 编程工具的配置目录均已在 `.gitignore` 中排除。
