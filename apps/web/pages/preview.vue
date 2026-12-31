<template>
  <div class="preview-shell">
    <div class="preview-banner" role="status">
      <strong>预览模式</strong>
      <span>此内容可能尚未发布或设为私密，仅持有签名链接的人可见，请勿外传链接。</span>
    </div>

    <div v-if="errorMessage" class="preview-error" role="alert">
      <h1>无法打开预览</h1>
      <p>{{ errorMessage }}</p>
      <NuxtLink to="/" class="btn-secondary"><span class="btn-inner">回到公开首页</span></NuxtLink>
    </div>

    <template v-else-if="entry">
      <article class="article-shell">
        <header class="article-head">
          <h1>{{ entry.title }}</h1>
          <div class="meta-row">
            <span>状态：{{ entry.status === 'PUBLISHED' ? '已发布' : '草稿' }}</span>
            <span>·</span>
            <span>可见性：{{ entry.visibility === 'PRIVATE' ? '私密' : '公开' }}</span>
            <span>·</span>
            <span>{{ entry.readingTimeMinutes }} 分钟阅读</span>
          </div>
        </header>
        <div class="prose" v-html="renderedHtml" />
      </article>
    </template>
  </div>
</template>

<script setup lang="ts">
import { renderMarkdownSync } from '@steph/markdown';
import { renderMarkdown } from '@steph/markdown/server';
import { setHeader, setResponseStatus } from 'h3';

const route = useRoute();
const token = String(route.query.token || '');

const { data, error } = await useAsyncData(
  `preview-${token}`,
  () => fetchPublic<EntryDetail>('/preview', { token }),
  { watch: [() => route.query.token] },
);

const entry = computed(() => data.value ?? null);
const errorMessage = computed(() => {
  if (!token) return '缺少预览 token 参数，请从后台点击「预览 ↗」打开。';
  if (error.value || !data.value) {
    return (
      (error.value as { data?: { message?: string } } | null)?.data?.message ||
      (error.value as { message?: string } | null)?.message ||
      '预览链接无效或已过期，请在后台重新生成预览链接。'
    );
  }
  return '';
});

const renderedHtml = ref('');
async function updateHtml(md: string) {
  if (!md) {
    renderedHtml.value = '';
    return;
  }
  try {
    renderedHtml.value = (await renderMarkdown(md)).html;
  } catch {
    renderedHtml.value = renderMarkdownSync(md).html;
  }
}
if (data.value) await updateHtml(data.value.contentMd || '');
watch(
  () => data.value?.contentMd,
  (md) => {
    if (md) void updateHtml(md);
  },
);

if (import.meta.server) {
  const event = useRequestEvent();
  if (event) {
    setHeader(event, 'Cache-Control', 'no-store');
    setHeader(event, 'X-Robots-Tag', 'noindex, nofollow');
    if (errorMessage.value) setResponseStatus(event, 403);
  }
}

useSiteSeo(
  computed(() => ({
    title: data.value?.title || '内容预览',
    path: '/preview',
    noindex: true,
  })),
);
</script>

<style scoped>
.preview-shell {
  max-width: 820px;
  margin: 0 auto;
  padding: 126px 24px 40px;
}
.preview-banner {
  background: var(--accent-soft);
  border: 1px solid rgba(181, 147, 255, 0.5);
  color: var(--ink);
  border-radius: 14px;
  padding: 12px 18px;
  font-size: 13px;
  line-height: 1.6;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 28px;
}
.preview-banner strong {
  color: var(--accent-deep);
}
.preview-error {
  padding: 40px 0;
  text-align: center;
}
.preview-error h1 {
  font-family: 'Inter Tight Variable', 'PingFang SC', sans-serif;
  font-size: 32px;
  margin: 0 0 12px;
}
.preview-error p {
  color: var(--muted);
  margin: 0 0 26px;
}
.article-head h1 {
  font-family: 'Inter Tight Variable', 'Inter Variable', 'PingFang SC', sans-serif;
  font-size: clamp(28px, 4.2vw, 40px);
  letter-spacing: -0.03em;
  margin: 0 0 14px;
  line-height: 1.25;
}
.meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--soft);
  font-size: 13px;
  margin-bottom: 28px;
}
</style>
