---
title: '把 getCollection 关进单入口：个人站点的编译期隐私边界'
summary: '私密草稿和公开文章放在同一个内容目录里，靠什么保证公开产物一个字节都不漏？答案是单入口读取 + 构建期过滤 + 产物指纹扫描三道闸。'
publishedAt: '2026-12-28'
category: '工程实践'
tags: ['Astro', '架构', '隐私']
---

这个站点有一个看似矛盾的需求：私密草稿和公开文章混放在同一套内容集合里，本地写作时都能看见，但公开构建的产物里不能出现私密内容的任何痕迹——标题、正文、slug、甚至正文里一个独特的标记串都不行。

运行时过滤是不够的。只要私密条目进过构建管线，它就有可能出现在某个 JSON island、某条重定向或某个 sitemap 里。所以边界必须前移到编译期。

## 第一道闸：唯一读取入口

整个 `src/` 里只允许一个文件调用 `getCollection()`：`src/adapters/astro/content-repository.ts`。页面、视图、组件一律拿仓库返回的领域对象，不碰 Astro 集合 API。

这条规则不靠自觉靠检查：`scripts/check-privacy.mjs` 会遍历所有 `.astro/.ts/.mjs/.js` 源文件，正则匹配 `getCollection(`，命中非入口文件直接判失败；`tests/architecture.test.ts` 里也有同方向的依赖检查。

## 第二道闸：构建模式决定可见性

可见性规则是纯 TypeScript，不感知 Astro：

```ts
export function buildIncludesPrivate(env: {
  mode: string;
  dev: boolean;
}): boolean {
  return env.dev || env.mode === 'owner';
}
```

公开生产构建恒为 `false`，仓库在返回领域对象**之前**就过滤掉私密条目——私密详情页根本不会被生成。`owner` 构建包含私密内容用于本地归档，dev 包含用于站长预览。

容易误解的是 dev 下的 `?view=visitor`：它只是对同一份已生成内容的前端隐藏（`html[data-view="visitor"] [data-visibility="private"] { display: none }`），**不是安全边界**。真正的边界是公开构建在编译期排除。

## 第三道闸：产物指纹扫描

过滤逻辑写对了还不够，还得证明产物干净。构建脚本第二步扫描 `dist/`：从私密 Markdown 的 frontmatter 取 slug 与标题，从正文提取长度 ≥14 的独特字母数字串作为指纹，然后逐文件比对文件名与 html/css/js/json/xml/txt/svg 内容。任何命中即失败，并明确提示「do not deploy dist/」。

私密测试标记就放在一篇私密草稿的 HTML 注释里——它不会进入渲染正文，但会进入源文件指纹集合，用来验证扫描器真的在工作。

## 收益

三道闸加起来不到两百行代码，没有数据库、没有权限系统、没有运行时鉴权。对个人站点来说，「编译期排除 + 产物自证」比任何登录框都可靠：公开产物里不存在的东西，不需要保护。