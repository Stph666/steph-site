<template>
  <div>
    <header class="page-head">
      <span class="eyebrow">WRITING</span>
      <h1>技术博客</h1>
      <p>工程实践里的真实问题、设计取舍和踩坑记录。支持标签筛选和全文搜索。</p>
    </header>

    <section class="page-shell list-area" aria-label="文章列表">
      <div class="filter-bar">
        <div class="filter-tags" aria-label="标签筛选">
          <button
            type="button"
            class="tag-pill tag-btn"
            :class="{ 'is-active': !activeTag }"
            @click="setTag('')"
          >
            全部
          </button>
          <button
            v-for="t in publicTags"
            :key="t.id"
            type="button"
            class="tag-pill tag-btn"
            :class="{ 'is-active': activeTag === t.slug }"
            @click="setTag(activeTag === t.slug ? '' : t.slug)"
          >
            #{{ t.name }} <span class="tag-count">{{ t.entryCount }}</span>
          </button>
        </div>
        <input
          :value="searchInput"
          type="search"
          class="search-input"
          placeholder="搜索标题、摘要或正文…"
          aria-label="搜索文章"
          @input="onSearchInput"
        />
      </div>

      <div v-if="result.list.length" class="posts-list">
        <PostRow v-for="post in result.list" :key="post.id" :post="post" />
      </div>
      <div v-else class="empty-state">
        {{ hasFilter ? '没有找到匹配的文章，换个关键词或标签试试。' : '这里还没有公开的文章。' }}
      </div>

      <nav v-if="totalPages > 1" class="pagination" aria-label="分页">
        <button
          type="button"
          class="btn-secondary btn-sm"
          :disabled="page <= 1"
          @click="goPage(page - 1)"
        >
          <span class="btn-inner">← 上一页</span>
        </button>
        <span>第 {{ page }} / {{ totalPages }} 页（共 {{ result.total }} 篇）</span>
        <button
          type="button"
          class="btn-secondary btn-sm"
          :disabled="page >= totalPages"
          @click="goPage(page + 1)"
        >
          <span class="btn-inner">下一页 →</span>
        </button>
      </nav>
    </section>
  </div>
</template>

<script setup lang="ts">
const route = useRoute();
const router = useRouter();

const activeTag = computed(() => String(route.query.tag || ''));
const page = computed(() => Math.max(1, Number(route.query.page) || 1));
const queryQ = computed(() => String(route.query.q || ''));
const searchInput = ref(queryQ.value);
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

const tagsPromise = useAsyncData('public-tags', () =>
  fetchPublic<PublicTag[]>('/tags').catch(() => []),
);
const { data: tagData } = tagsPromise;
const publicTags = computed(() => (tagData.value || []).filter((t) => t.entryCount > 0));

const { data: pageData } = await useAsyncData(
  'blog-list',
  () =>
    fetchPublic<PageResult<EntrySummary>>('/entries', {
      type: 'BLOG',
      tag: activeTag.value || undefined,
      q: queryQ.value || undefined,
      page: page.value,
      size: 10,
    }).catch(() => ({ list: [], total: 0, page: 1, size: 10 }) satisfies PageResult<EntrySummary>),
  { watch: [activeTag, queryQ, page] },
);

const result = computed<PageResult<EntrySummary>>(
  () => pageData.value || { list: [], total: 0, page: 1, size: 10 },
);
const totalPages = computed(() => Math.max(1, Math.ceil(result.value.total / 10)));
const hasFilter = computed(() => Boolean(activeTag.value || queryQ.value));

function pushQuery(next: Record<string, string | number | undefined>) {
  const q: import('vue-router').LocationQueryRaw = { ...route.query, ...next };
  Object.keys(q).forEach((k) => {
    if (q[k] === undefined || q[k] === '' || q[k] === 1) delete q[k];
  });
  router.push({ path: '/blog', query: q });
}

function setTag(tag: string) {
  pushQuery({ tag: tag || undefined, page: undefined });
}

function goPage(p: number) {
  pushQuery({ page: p <= 1 ? undefined : p });
}

function onSearchInput(e: Event) {
  searchInput.value = (e.target as HTMLInputElement).value;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    pushQuery({ q: searchInput.value.trim() || undefined, page: undefined });
  }, 320);
}

watch(queryQ, (v) => {
  if (v !== searchInput.value) searchInput.value = v;
});

useSiteSeo({
  title: '技术博客',
  path: '/blog',
  description: '技术博客：工程实践、计算机基础、全栈与 AI 学习中的具体问题和解法。',
});
</script>

<style scoped>
.list-area {
  padding-bottom: 30px;
}
.tag-btn {
  cursor: pointer;
  font-family: inherit;
}
.tag-count {
  opacity: 0.7;
  margin-left: 4px;
  font-size: 11px;
}
.posts-list {
  border-top: 1px solid var(--border);
}
</style>
