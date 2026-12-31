<template>
  <article v-if="currentEntry" class="article-shell">
    <header class="article-head">
      <NuxtLink :to="backTo" class="back-link"
        ><span class="back-arrow" aria-hidden="true">←</span> {{ backLabel }}</NuxtLink
      >
      <div class="article-title-line">
        <h1>{{ currentEntry.title }}</h1>
        <NuxtLink
          v-if="session.user.value"
          :to="`/admin?entry=${currentEntry.id}`"
          class="article-edit-link"
          >编辑</NuxtLink
        >
      </div>
      <div class="meta-row">
        <span>{{ formatDate(currentEntry.publishedAt || currentEntry.createdAt) }}</span>
        <span v-if="currentEntry.type === 'PROJECT' && currentEntry.updatedAt"
          >· 最近更新 {{ formatDate(currentEntry.updatedAt) }}</span
        >
        <template v-if="readingMinutes > 0">
          <span aria-hidden="true">·</span>
          <span>{{ readingMinutes }} 分钟阅读</span>
        </template>
        <span v-if="kindLabel" class="kind-badge">{{ kindLabel }}</span>
        <span v-if="currentEntry.visibility === 'PRIVATE'" class="kind-badge">私密</span>
      </div>
      <div
        v-if="currentEntry.type === 'PROJECT' && (currentEntry.projectUrl || currentEntry.repoUrl)"
        class="project-actions"
      >
        <a
          v-if="currentEntry.projectUrl"
          :href="currentEntry.projectUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-primary btn-sm-link"
          ><span class="btn-inner">在线预览 ↗</span></a
        >
        <a
          v-if="currentEntry.repoUrl"
          :href="currentEntry.repoUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-secondary"
          ><span class="btn-inner">GitHub 源码 ↗</span></a
        >
      </div>
      <div v-if="currentEntry.tags.length" class="tag-row">
        <NuxtLink
          v-for="t in currentEntry.tags"
          :key="t.id"
          :to="`${backTo}?tag=${encodeURIComponent(t.slug)}`"
          class="tag-pill"
          >#{{ t.name }}</NuxtLink
        >
      </div>
      <img
        v-if="currentEntry.coverUrl"
        :src="currentEntry.coverUrl"
        :alt="currentEntry.title"
        class="cover-img"
        decoding="async"
      />
    </header>

    <div class="article-body-grid" :class="{ 'no-toc': toc.length <= 1 }">
      <aside v-if="toc.length > 1" class="toc-aside" aria-label="文章目录">
        <div class="toc-box">
          <p class="toc-title">目录</p>
          <a
            v-for="item in toc"
            :key="item.id"
            :href="`#${item.id}`"
            :class="{ sub: item.level === 3 }"
            class="toc-link"
            >{{ item.text }}</a
          >
        </div>
      </aside>

      <div class="prose prose-area" v-html="renderedHtml" />

      <section v-if="showGiscus" ref="giscusMount" class="giscus-area" aria-label="评论区" />
    </div>

    <footer class="article-foot">
      <NuxtLink :to="backTo" class="btn-secondary"
        ><span class="btn-inner">← {{ backLabel }}</span></NuxtLink
      >
    </footer>
  </article>
</template>

<script setup lang="ts">
import { renderMarkdownSync, type TocItem } from '@steph/markdown';
import { renderMarkdown } from '@steph/markdown/server';

const props = defineProps<{ typeSegment: string }>();

const route = useRoute();
const session = useSession();
const slug = computed(() => String(route.params.slug || ''));

const { data: entry, error } = await useAsyncData(
  `entry-${props.typeSegment}-${route.params.slug}`,
  () => fetchPublic<EntryDetail>(`/entries/${props.typeSegment}/${encodeURIComponent(slug.value)}`),
  { watch: [slug] },
);

if (error.value || !entry.value) {
  const code =
    (error.value as { statusCode?: number; status?: number } | null | undefined)?.statusCode ||
    (error.value as { status?: number } | null | undefined)?.status ||
    404;
  throw createError({
    statusCode: code === 404 ? 404 : 500,
    statusMessage: '内容不存在或未公开',
    fatal: true,
  });
}

const currentEntry = computed<EntryDetail>(() => entry.value!);
const backTo = computed(() =>
  props.typeSegment === 'project'
    ? '/projects'
    : props.typeSegment === 'fragment'
      ? '/fragments'
      : '/blog',
);
const backLabel = computed(() =>
  props.typeSegment === 'project'
    ? '返回项目作品'
    : props.typeSegment === 'fragment'
      ? '返回个人随笔'
      : '返回技术博客',
);
const kindLabel = computed(() => {
  if (currentEntry.value.type !== 'FRAGMENT') return '';
  return currentEntry.value.fragmentKind === 'essay' ? '长文' : '短记';
});

const initialRendered = await renderMarkdown(currentEntry.value.contentMd || '').catch(() =>
  renderMarkdownSync(currentEntry.value.contentMd || ''),
);
const rendered = ref<{ html: string; toc: TocItem[]; readingTimeMinutes: number }>(initialRendered);

watch(
  () => entry.value?.contentMd,
  async (md) => {
    if (md === undefined) return;
    try {
      rendered.value = await renderMarkdown(md);
    } catch {
      rendered.value = renderMarkdownSync(md);
    }
  },
);

const renderedHtml = computed(() => rendered.value.html);
const toc = computed(() => rendered.value.toc);
const readingMinutes = computed(
  () => rendered.value.readingTimeMinutes || currentEntry.value.readingTimeMinutes || 0,
);

const { settings } = useSiteSettings();
const showGiscus = computed(
  () =>
    settings.value.giscusEnabled === 'true' &&
    Boolean(
      settings.value.giscusRepo &&
      settings.value.giscusRepoId &&
      settings.value.giscusCategory &&
      settings.value.giscusCategoryId,
    ),
);
const giscusMount = ref<HTMLElement | null>(null);

function mountGiscus() {
  if (!showGiscus.value || !giscusMount.value || !import.meta.client) return;
  giscusMount.value.innerHTML = '';
  const script = document.createElement('script');
  script.src = 'https://giscus.app/client.js';
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.dataset.repo = settings.value.giscusRepo;
  script.dataset.repoId = settings.value.giscusRepoId;
  script.dataset.category = settings.value.giscusCategory;
  script.dataset.categoryId = settings.value.giscusCategoryId;
  script.dataset.mapping = 'pathname';
  script.dataset.strict = '1';
  script.dataset.reactionsEnabled = '1';
  script.dataset.emitMetadata = '0';
  script.dataset.inputPosition = 'bottom';
  script.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  script.dataset.lang = 'zh-CN';
  giscusMount.value.appendChild(script);
}

onMounted(mountGiscus);
watch(showGiscus, mountGiscus);

const siteUrl = String(useRuntimeConfig().public.siteUrl || 'http://localhost:3000').replace(
  /\/+$/,
  '',
);
useSiteSeo(
  computed(() => ({
    title: currentEntry.value.title,
    description: currentEntry.value.summary || undefined,
    path: route.path,
    image: currentEntry.value.coverUrl,
    type: props.typeSegment === 'blog' || props.typeSegment === 'project' ? 'article' : 'website',
    jsonLd:
      props.typeSegment === 'blog'
        ? {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: currentEntry.value.title,
            description: currentEntry.value.summary,
            datePublished: currentEntry.value.publishedAt || currentEntry.value.createdAt,
            dateModified: currentEntry.value.updatedAt,
            mainEntityOfPage: `${siteUrl}${route.path}`,
            image: currentEntry.value.coverUrl
              ? currentEntry.value.coverUrl.startsWith('http')
                ? currentEntry.value.coverUrl
                : `${siteUrl}${currentEntry.value.coverUrl}`
              : undefined,
            author: { '@type': 'Person', name: 'Steph' },
          }
        : undefined,
  })),
);
</script>

<style scoped>
.article-shell {
  max-width: 1040px;
  margin: 0 auto;
  padding: 140px 24px 40px;
}
.article-head {
  max-width: 760px;
  margin: 0 auto 34px;
}
.back-link {
  font-size: 13px;
  color: var(--soft);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 20px;
  transition:
    color 0.2s var(--ease-out),
    transform 0.45s var(--ease-spring);
}
.back-arrow {
  display: inline-block;
  transition: transform 0.45s var(--ease-spring);
}
.back-link:hover {
  color: var(--ink);
  transform: translateX(-2px);
}
.back-link:hover .back-arrow {
  transform: translateX(-4px);
}
.article-title-line {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}
.article-title-line h1 {
  flex: 1;
  min-width: 0;
}
.article-edit-link {
  margin-top: 10px;
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 650;
  color: var(--soft);
  border: 1px solid var(--border);
  background: var(--card-bg);
  padding: 4px 11px;
  border-radius: 999px;
}
.article-edit-link {
  transition:
    transform 0.5s var(--ease-overshoot),
    color 0.2s var(--ease-out),
    border-color 0.2s var(--ease-out),
    background-color 0.2s var(--ease-out);
}
.article-edit-link:hover {
  color: var(--accent-deep);
  border-color: var(--accent);
  background: var(--accent-soft);
  transform: scale(1.06);
}
h1 {
  font-family: 'Inter Tight Variable', 'Inter Variable', 'PingFang SC', sans-serif;
  font-size: clamp(30px, 4.5vw, 44px);
  line-height: 1.22;
  letter-spacing: -0.035em;
  font-weight: 800;
  margin: 0 0 16px;
}
.meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  color: var(--soft);
  font-size: 13px;
}
.kind-badge {
  background: var(--accent-soft);
  color: var(--accent-deep);
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 650;
}
.project-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 20px;
}
.btn-sm-link {
  font-size: 13.5px;
}
.btn-sm-link > .btn-inner {
  padding: 10px 20px;
  font-size: 13.5px;
}
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}
.cover-img {
  margin-top: 26px;
  width: 100%;
  border-radius: 16px;
}
.article-body-grid {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 44px;
  align-items: start;
}
.article-body-grid.no-toc {
  display: block;
}
.article-body-grid.no-toc .prose-area {
  margin: 0 auto;
}
.prose-area {
  max-width: 760px;
  width: 100%;
}
.toc-box {
  position: sticky;
  top: 104px;
  border-left: 2px solid var(--border);
  padding-left: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.toc-title {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: 700;
  color: var(--soft);
  letter-spacing: 0.08em;
}
.toc-link {
  font-size: 12.5px;
  color: var(--muted);
  line-height: 1.45;
  transition:
    transform 0.45s var(--ease-spring),
    color 0.2s var(--ease-out);
}
.toc-link.sub {
  padding-left: 12px;
  font-size: 12px;
  color: var(--soft);
}
.toc-link:hover {
  color: var(--accent-deep);
  transform: translateX(4px);
}
.giscus-area {
  max-width: 760px;
  margin: 40px auto 0;
}
.article-foot {
  max-width: 760px;
  margin: 44px auto 0;
  padding-top: 24px;
  border-top: 1px solid var(--border);
}
@media (max-width: 900px) {
  .article-body-grid {
    grid-template-columns: 1fr;
    gap: 24px;
  }
  .toc-aside {
    display: none;
  }
}
</style>
