<template>
  <div class="error-page page-shell">
    <p class="error-code">{{ props.error?.statusCode || 404 }}</p>
    <h1>{{ props.error?.statusCode === 404 ? '这一页走丢了。' : '页面暂时出了点状况。' }}</h1>
    <p class="error-desc">
      {{
        props.error?.statusCode === 404
          ? '内容可能已被移入回收站、设为私密，或者链接写错了。'
          : '请稍后重试，或者先回到首页继续浏览。'
      }}
    </p>
    <div class="error-actions">
      <NuxtLink to="/" class="btn-primary"><span class="btn-inner">回到首页</span></NuxtLink>
      <NuxtLink to="/blog" class="btn-secondary"
        ><span class="btn-inner">去技术博客看看</span></NuxtLink
      >
    </div>
  </div>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app';

const props = defineProps<{ error: NuxtError }>();
useSiteSeo({ title: '页面不存在', path: '/404', noindex: true });
</script>

<style scoped>
.error-page {
  min-height: 52vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  padding-top: 64px;
  padding-bottom: 64px;
}
.error-code {
  font-family: 'Inter Tight Variable', sans-serif;
  font-size: 84px;
  font-weight: 800;
  letter-spacing: -0.05em;
  line-height: 1;
  color: var(--accent);
  margin: 0 0 18px;
}
h1 {
  font-family: 'Inter Tight Variable', 'PingFang SC', sans-serif;
  font-size: 32px;
  letter-spacing: -0.03em;
  margin: 0 0 12px;
}
.error-desc {
  color: var(--muted);
  font-size: 15px;
  margin: 0 0 28px;
}
.error-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
</style>
