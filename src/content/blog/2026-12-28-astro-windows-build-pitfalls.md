---
title: 'Astro 6 在 Windows 上的几个构建坑：空集合缓存、telemetry 与窄屏截图'
summary: '删光某集合最后一篇文章后旧详情页还在、astro 命令报 EPERM、390px 截图其实布局在 500px——这三个坑都真实踩过，记录解法。'
publishedAt: '2026-12-28'
category: '开发笔记'
tags: ['Astro', 'Windows', '构建']
---

## 坑一：集合删空了，旧详情页还在

把某个集合的最后一篇 Markdown 删掉后重建，日志一边警告「No files found」，一边继续生成旧详情页。原因是 Astro 6 的内容层缓存：`node_modules/.astro/data-store.json` 里还留着旧条目，glob loader 发现零文件时不会主动清存量。

解法：删除 `node_modules/.astro` 与项目根的 `.astro` 缓存目录再重建。清理临时样例文章时实测有效，最终产物零残留。

顺带区分：`blog` / `projects` 为空集合时的 `[glob-loader] No files found` 警告本身是**预期提示**，不是错误；放入第一篇 Markdown 后消失。

## 坑二：telemetry 写配置目录报 EPERM

当用户配置目录权限受限时，Astro 的遥测写入可能报 EPERM。设置 `ASTRO_TELEMETRY_DISABLED=1` 关闭遥测即可绕开，不需要修改目录权限。

同类问题还有 Vite 在 Windows 上的 `net use` 探测：项目无符号链接时设置 `vite.resolve.preserveSymlinks: true` 可避免。

## 坑三：390px 的无头截图其实布局在 500px

Windows 上无头 Chrome 传 `--window-size=390` 时，实际布局视口约 500px（最小窗口宽度限制），截图会被截断或误判成 CSS 溢出。验窄屏要么用 ≥500px 窗口，要么走 Playwright 的设备模拟（viewport + deviceScaleFactor），后者才是真 390px。

本站视觉验收脚本走后者，并额外断言 `scrollWidth === innerWidth` 来兜底横向溢出。

## 附：字体全子集的隐形浪费

Fontsource 变量字体默认 CSS 带全部子集（latin-ext、cyrillic、greek、vietnamese）。浏览器按 unicode-range 只下载 latin，但**产物里会躺着其余全部 woff2**——本站实测约 340KB 死资源。改为自写 latin 子集 `@font-face` 并对首页 preload 后，产物与首屏字体到位时间都干净了。

坑都不大，但每个都会浪费半小时。记下来，下次直接查。