<template>
  <div>
    <header class="page-head">
      <span class="eyebrow">PROJECTS</span>
      <h1>项目作品</h1>
      <p>从 AI 工程、视觉与自动驾驶仿真到全栈工具——做过的项目，把背景、架构和结果写清楚。</p>
    </header>

    <section class="page-shell list-area" aria-label="项目列表">
      <div v-if="result.list.length" class="projects-grid">
        <ProjectCard v-for="p in result.list" :key="p.id" :project="p" />
      </div>
      <div v-else class="empty-state">项目还在整理中，稍后再来看看。</div>

      <nav v-if="totalPages > 1" class="pagination" aria-label="分页">
        <NuxtLink v-if="page > 1" :to="`/projects?page=${page - 1}`" class="btn-secondary btn-sm"><span class="btn-inner">← 上一页</span></NuxtLink>
        <span>第 {{ page }} / {{ totalPages }} 页</span>
        <NuxtLink v-if="page < totalPages" :to="`/projects?page=${page + 1}`" class="btn-secondary btn-sm"><span class="btn-inner">下一页 →</span></NuxtLink>
      </nav>
    </section>
  </div>
</template>

<script setup lang="ts">
const route = useRoute();
const page = computed(() => Math.max(1, Number(route.query.page) || 1));

const { data } = await useAsyncData(
  'projects-list',
  () => fetchPublic<PageResult<EntrySummary>>('/entries', { type: 'PROJECT', page: page.value, size: 9 }),
  { watch: [page] },
);
const result = computed<PageResult<EntrySummary>>(
  () => data.value || { list: [], total: 0, page: 1, size: 9 },
);
const totalPages = computed(() => Math.max(1, Math.ceil(result.value.total / 9)));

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
.projects-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 22px;
}
@media (max-width: 980px) {
  .projects-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 640px) {
  .projects-grid {
    grid-template-columns: 1fr;
  }
}
</style>
