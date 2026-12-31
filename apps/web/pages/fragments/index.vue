<template>
  <div>
    <header class="page-head">
      <span class="eyebrow">FRAGMENTS</span>
      <h1>个人随笔</h1>
      <p>没有完整篇幅限制的想法片段、长一点的随感和日常片段。</p>
    </header>

    <section class="page-shell list-area" aria-label="随笔列表">
      <div class="filter-bar">
        <div class="filter-tags">
          <button
            type="button"
            class="tag-pill kind-btn"
            :class="{ 'is-active': kind === '' }"
            @click="setKind('')"
          >
            全部
          </button>
          <button
            type="button"
            class="tag-pill kind-btn"
            :class="{ 'is-active': kind === 'essay' }"
            @click="setKind('essay')"
          >
            长文随感
          </button>
          <button
            type="button"
            class="tag-pill kind-btn"
            :class="{ 'is-active': kind === 'note' }"
            @click="setKind('note')"
          >
            短记
          </button>
        </div>
        <input
          :value="tagInput"
          type="search"
          class="search-input"
          placeholder="按标签筛选（如 Java）"
          aria-label="按标签筛选随笔"
          @input="onTagInput"
        />
      </div>

      <div v-if="result.list.length" class="frag-list">
        <PostRow v-for="item in result.list" :key="item.id" :post="item" />
      </div>
      <div v-else class="empty-state">这里还没有公开的随笔。</div>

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

const kind = computed(() => {
  const k = String(route.query.kind || '');
  return k === 'essay' || k === 'note' ? k : '';
});
const activeTag = computed(() => String(route.query.tag || ''));
const page = computed(() => Math.max(1, Number(route.query.page) || 1));
const tagInput = ref(activeTag.value);
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

const { data } = await useAsyncData(
  'fragments-list',
  () =>
    fetchPublic<PageResult<EntrySummary>>('/entries', {
      type: 'FRAGMENT',
      kind: kind.value || undefined,
      tag: activeTag.value || undefined,
      page: page.value,
      size: 12,
    }).catch(() => ({ list: [], total: 0, page: 1, size: 12 }) satisfies PageResult<EntrySummary>),
  { watch: [kind, activeTag, page] },
);
const result = computed<PageResult<EntrySummary>>(
  () => data.value || { list: [], total: 0, page: 1, size: 12 },
);
const totalPages = computed(() => Math.max(1, Math.ceil(result.value.total / 12)));

function pushQuery(next: Record<string, string | number | undefined>) {
  const q: import('vue-router').LocationQueryRaw = { ...route.query, ...next };
  Object.keys(q).forEach((k) => {
    if (q[k] === undefined || q[k] === '' || q[k] === 1) delete q[k];
  });
  router.push({ path: '/fragments', query: q });
}

function setKind(k: string) {
  pushQuery({ kind: k || undefined, page: undefined });
}

function goPage(p: number) {
  pushQuery({ page: p <= 1 ? undefined : p });
}

function onTagInput(e: Event) {
  tagInput.value = (e.target as HTMLInputElement).value;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    pushQuery({ tag: tagInput.value.trim() || undefined, page: undefined });
  }, 320);
}

watch(activeTag, (v) => {
  if (v !== tagInput.value) tagInput.value = v;
});

useSiteSeo({
  title: '个人随笔',
  path: '/fragments',
  description: '技术之外的片段、随感和日常记录。',
});
</script>

<style scoped>
.list-area {
  padding-bottom: 30px;
}
.kind-btn {
  cursor: pointer;
}
.frag-list {
  border-top: 1px solid var(--border);
}
</style>
