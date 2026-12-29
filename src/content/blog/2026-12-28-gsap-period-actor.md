---
title: '文字动画的落点测量：为什么用 offsetLeft 而不是 getBoundingClientRect'
summary: '首页让一个紫方块落进标题句号的槽位。方块要落得准，测量就必须避开动画自身的 transform——这是布局偏移与渲染偏移的区别。'
publishedAt: '2026-12-28'
category: '动效实现'
tags: ['GSAP', '动效', '测量']
---

首页编排里有一个「句号演员」：紫方块从上方落入第二行末尾的句号槽位，触底挤压、回弹、收缩退场，再把位置交还给真实排版的句号 `.`。听起来简单，落点却是最容易翻车的地方。

## 翻车写法：读渲染矩形

直觉写法是拿句号的 `getBoundingClientRect()` 算方块目标坐标。但第二行本身正在遮罩里升起（`yPercent: 116 → 0` 带旋转），矩形读数是**布局 + 当前 transform** 的合成结果。动画中途读一次，落点就偏一次；方块会落在句号「当时的样子」上，而不是「最终的位置」上。

## 正确写法：读布局偏移

句号 span 和零宽锚点 marker 都放在 `position: relative` 的第二行内。`offsetLeft / offsetTop / offsetWidth` 是相对 offsetParent 的**布局偏移**，不受 GSAP transform 影响：

```ts
const measureActorHome = () => {
  const fontSize = parseFloat(getComputedStyle(line2).fontSize) || 80;
  const actorSize = actor.offsetWidth || fontSize * 0.205;

  actorHome.x = period.offsetLeft + period.offsetWidth * 0.5 - actorSize * 0.5;
  actorHome.y = marker.offsetTop - actorSize;
  actorHome.drop = fontSize * 1.05;
  actorHome.bounce = fontSize * 0.28;
};
```

行在升起，槽位的布局坐标不动，方块落点因此始终精确。实测水平中心误差 <0.5px。

## 两个配套细节

**字体就绪后重测。** 变量字体 swap 会改变字宽与句号位置。`document.fonts.ready` 后若时间轴仍在播放，重测一次；配合首页对 latin 子集 woff2 的 preload，把重测概率压到最低。

**终态交接要暂停 CSS transition。** `onComplete` 里用 `clearProps` 剥掉 GSAP 内联样式时，元素自身的 hover transition 会把「剥除」变成一段过渡拖尾。顺序必须是：暂停 transition → clearProps → 强制 reflow → 恢复 transition。这样终态与无 JS 的 CSS 默认完全一致，hover 从干净的身份矩阵起步。

## 一般化结论

凡是「动画中的元素去对齐另一个也在动画中的元素」，测量一律走布局偏移（offset*、或临时清 transform 后读矩形），不要读合成矩形。渲染矩形适合做视觉验收，不适合做运动目标。