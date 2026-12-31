<template>
  <div>
    <header class="page-head">
      <span class="eyebrow">PROJECTS</span>
      <h1>项目作品</h1>
      <p>从 AI 工程、视觉与自动驾驶仿真到全栈工具——做过的项目，把背景、架构和结果写清楚。</p>
    </header>

    <section class="page-shell list-area" aria-label="项目列表">
      <div v-if="activeTag" class="active-tag-bar">
        <span class="tag-pill">#{{ activeTag }}</span>
        <NuxtLink to="/projects" class="clear-tag-link">清除筛选</NuxtLink>
      </div>

      <div
        v-if="result.list.length"
        class="projects-grid"
        :class="{ 'count-3': result.list.length === 3 }"
      >
        <ProjectCard v-for="p in result.list" :key="p.id" :project="p" />
      </div>
      <div v-else class="empty-state">
        <template v-if="activeTag">没有找到标签为「#{{ activeTag }}」的公开项目。</template>
        <template v-else>项目还在整理中，稍后再来看看。</template>
      </div>

      <nav v-if="totalPages > 1" class="pagination" aria-label="分页">
        <NuxtLink v-if="page > 1" :to="pageLink(page - 1)" class="btn-secondary btn-sm"
          ><span class="btn-inner">← 上一页</span></NuxtLink
        >
        <span>第 {{ page }} / {{ totalPages }} 页</span>
        <NuxtLink v-if="page < totalPages" :to="pageLink(page + 1)" class="btn-secondary btn-sm"
          ><span class="btn-inner">下一页 →</span></NuxtLink
        >
      </nav>
    </section>
  </div>
</template>

<script setup lang="ts">
const route = useRoute();
const page = computed(() => Math.max(1, Number(route.query.page) || 1));
const activeTag = computed(() => String(route.query.tag || '').trim());

const PAGE_SIZE = 10;

const { data } = await useAsyncData(
  'projects-list',
  () =>
    fetchPublic<PageResult<EntrySummary>>('/entries', {
      type: 'PROJECT',
      tag: activeTag.value || undefined,
      page: page.value,
      size: PAGE_SIZE,
    }),
  { watch: [page, activeTag] },
);
const result = computed<PageResult<EntrySummary>>(
  () => data.value || { list: [], total: 0, page: 1, size: PAGE_SIZE },
);
const totalPages = computed(() => Math.max(1, Math.ceil(result.value.total / PAGE_SIZE)));

function pageLink(targetPage: number) {
  const q: Record<string, string> = { page: String(targetPage) };
  if (activeTag.value) q.tag = activeTag.value;
  return { path: '/projects', query: q };
}

useSiteSeo({
  title: '项目作品',
  path: '/projects',
  description: '个人项目作品集：AI 视觉、RAG 检索增强、Carla 自动驾驶仿真与全栈应用。',
});
</script>

<style scoped>
.list-area {
  padding-bottom: 30px;
}
.active-tag-bar {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 22px;
}
.clear-tag-link {
  font-size: 13px;
  color: var(--muted);
  text-decoration: underline;
  text-underline-offset: 4px;
}
.clear-tag-link:hover {
  color: var(--accent-deep);
}
.projects-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 28px;
}
@media (min-width: 1025px) {
  .projects-grid.count-3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 860px) {
  .projects-grid,
  .projects-grid.count-3 {
    grid-template-columns: 1fr;
    gap: 22px;
  }
}
</style>
