<template>
  <div class="flex h-full w-full overflow-hidden relative">
    <section
      class="w-[264px] xl:w-[286px] shrink-0 border-r border-[#eceaf2] bg-[#fbfbfc] flex flex-col h-full"
      :class="{ 'max-sm:hidden': selectedId && !mobileListOpen }"
    >
      <div class="px-4 pt-4 pb-3 border-b border-[#f0eef5] bg-white space-y-3">
        <div class="flex items-center justify-between">
          <div class="min-w-0">
            <h1 class="m-0 text-[15px] font-bold text-[#181622] truncate">{{ scopeTitle }}</h1>
            <p class="m-0 text-[11.5px] text-[#9690a4]">{{ total }} 条内容</p>
          </div>
          <div class="relative">
            <button
              type="button"
              class="btn-primary py-1.5 px-3 text-[12px]"
              @click="newMenuOpen = !newMenuOpen"
            >
              + 新建
            </button>
            <div v-if="newMenuOpen" class="fixed inset-0 z-10" @click="newMenuOpen = false" />
            <div
              v-if="newMenuOpen"
              class="absolute right-0 top-10 w-44 rounded-xl bg-white border border-[#e8e6f0] shadow-xl py-1.5 z-20 overflow-hidden"
            >
              <button
                v-for="t in newTypes"
                :key="t.type"
                type="button"
                class="w-full text-left px-3.5 py-2 text-[12.5px] text-[#24212f] hover:bg-[#f6f3ff] cursor-pointer bg-transparent border-0 flex justify-between items-center"
                :disabled="creating"
                @click="createEntry(t.type)"
              >
                <span>{{ t.label }}</span>
                <span class="text-[10.5px] text-[#a19bb0] font-mono">{{ t.type }}</span>
              </button>
            </div>
          </div>
        </div>

        <input
          v-model="searchInput"
          type="search"
          class="input text-[12.5px]"
          placeholder="搜索标题、摘要、正文…"
          aria-label="搜索内容"
        />

        <div class="grid grid-cols-4 gap-1 rounded-lg bg-[#f4f3f7] p-0.5">
          <button
            v-for="tab in statusTabs"
            :key="tab.label"
            type="button"
            class="py-1 text-[11.5px] rounded-md font-semibold border-0 cursor-pointer transition"
            :class="isTabActive(tab) ? 'status-tab-active' : 'bg-transparent text-[#6f6a7d]'"
            @click="selectTab(tab)"
          >
            {{ tab.label }}
          </button>
        </div>

        <div v-if="route.query.tag" class="flex items-center gap-1.5 text-[11.5px]">
          <span class="rounded-full bg-brand-soft text-brand-ink px-2.5 py-0.5"
            >#{{ route.query.tag }}</span
          >
          <button
            type="button"
            class="text-[#8a8498] bg-transparent border-0 cursor-pointer underline"
            @click="clearTagFilter"
          >
            清除
          </button>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto p-2 space-y-1">
        <p v-if="listLoading" class="text-center text-[12px] text-[#a19bb0] py-8">加载列表中…</p>
        <template v-else-if="items.length">
          <button
            v-for="item in items"
            :key="item.id"
            type="button"
            class="entry-item w-full text-left rounded-xl px-3 py-2.5 border transition cursor-pointer"
            :class="
              selectedId === item.id
                ? 'entry-item-selected border-[#d8c8ff]'
                : 'bg-transparent border-transparent'
            "
            @click="selectItem(item.id)"
          >
            <div class="flex items-center gap-1.5 mb-1">
              <span
                class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#efedf5] text-[#6b657d]"
                >{{ typeShort(item.type) }}</span
              >
              <span
                class="text-[10px] px-1.5 py-0.5 rounded"
                :class="
                  item.status === 'PUBLISHED'
                    ? 'bg-[#e6f6ec] text-[#1d7a4f]'
                    : 'bg-[#fff4e0] text-[#a15c07]'
                "
              >
                {{ item.status === 'PUBLISHED' ? '已发布' : '草稿' }}
              </span>
              <span
                v-if="item.visibility === 'PRIVATE'"
                class="text-[10px] px-1.5 py-0.5 rounded bg-[#f3e8ff] text-[#7a2fe0]"
                >私密</span
              >
              <span class="ml-auto text-[10.5px] text-[#a19bb0]">{{
                relativeTime(item.updatedAt)
              }}</span>
            </div>
            <p class="m-0 text-[13px] font-semibold text-[#181622] leading-snug line-clamp-2">
              {{ item.title || '未命名内容' }}
            </p>
            <p v-if="primaryTagName(item)" class="m-0 mt-1 text-[11px] text-[#8a8498] truncate">
              #{{ primaryTagName(item) }}
            </p>
          </button>
        </template>
        <p v-else class="text-center text-[12.5px] text-[#a19bb0] py-10">没有符合条件的内容</p>
      </div>

      <div
        v-if="totalPages > 1"
        class="flex items-center justify-between px-4 py-2.5 border-t border-[#f0eef5] text-[11.5px] text-[#7c768c] bg-white"
      >
        <button
          type="button"
          class="cursor-pointer bg-transparent border-0 text-brand-ink disabled:text-[#c7c3d1]"
          :disabled="page <= 1"
          @click="loadPage(page - 1)"
        >
          ← 上一页
        </button>
        <span>{{ page }} / {{ totalPages }}</span>
        <button
          type="button"
          class="cursor-pointer bg-transparent border-0 text-brand-ink disabled:text-[#c7c3d1]"
          :disabled="page >= totalPages"
          @click="loadPage(page + 1)"
        >
          下一页 →
        </button>
      </div>
    </section>

    <section class="flex-1 min-w-0 h-full overflow-hidden bg-white flex flex-col">
      <div
        v-if="selectedId"
        class="sm:hidden flex items-center px-3 py-1.5 border-b border-[#f0eef5] bg-white"
      >
        <button
          type="button"
          class="text-[12px] text-brand-ink bg-transparent border-0 cursor-pointer"
          @click="mobileListOpen = true"
        >
          ← 返回列表
        </button>
      </div>
      <div class="flex-1 min-h-0 overflow-hidden">
        <EditorPane
          v-if="selectedId"
          :key="selectedId"
          ref="editorRef"
          :entry-id="selectedId"
          @saved="onSaved"
          @deleted="onDeleted"
        />
        <div v-else class="h-full flex flex-col items-center justify-center text-center px-6">
          <span
            class="w-14 h-14 rounded-2xl bg-[#f1ebff] flex items-center justify-center text-[#7a40ed] mb-4"
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
            >
              <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
            </svg>
          </span>
          <h2 class="m-0 text-[18px] font-bold text-[#181622]">准备开始写作</h2>
          <p class="mt-2 mb-5 text-[13px] text-[#8a8498] max-w-[300px] leading-relaxed">
            在左侧选择一篇内容继续编辑，或者点击右上角「+ 新建」创建草稿。内容会自动保存。
          </p>
          <button
            type="button"
            class="btn-primary"
            :disabled="creating"
            @click="createEntry(defaultCreateType)"
          >
            新建{{ defaultTypeLabel }}
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { apiGet, apiPost, ApiClientError } from '~/admin/api/client';
import type { EntryDetail, EntrySummary, EntryType, PageResult } from '~/admin/types';
import EditorPane from '~/admin/components/EditorPane.vue';
import { relativeTime } from '~/admin/utils/format';
import { useStats } from '~/admin/stores/session';
import { useToast } from '~/admin/stores/toast';

const route = useRoute();
const router = useRouter();
const { refreshStats } = useStats();
const { show } = useToast();

const items = ref<EntrySummary[]>([]);
const total = ref(0);
const page = ref(1);
const size = 20;
const listLoading = ref(false);
const selectedId = ref<number | null>(null);
const editorRef = ref<InstanceType<typeof EditorPane> | null>(null);
const newMenuOpen = ref(false);
const creating = ref(false);
const searchInput = ref('');
const mobileListOpen = ref(false);
const deepLinkedEntryId = Number(route.query.entry) > 0 ? Number(route.query.entry) : null;
if (deepLinkedEntryId) selectedId.value = deepLinkedEntryId;

const scopeType = computed(() => String(route.query.type || ''));
const routeStatus = computed(() => String(route.query.status || ''));
const routeVisibility = computed(() => String(route.query.visibility || ''));
const activeTag = computed(() => String(route.query.tag || ''));

interface StatusTab {
  label: string;
  status: string;
  visibility: string;
}

const statusTabs: StatusTab[] = [
  { label: '全部', status: '', visibility: '' },
  { label: '已发布', status: 'PUBLISHED', visibility: '' },
  { label: '草稿', status: 'DRAFT', visibility: '' },
  { label: '私密', status: '', visibility: 'PRIVATE' },
];

const newTypes: { type: EntryType; label: string }[] = [
  { type: 'BLOG', label: '博客文章' },
  { type: 'PROJECT', label: '项目作品' },
  { type: 'FRAGMENT', label: '随笔片段' },
  { type: 'PAGE', label: '独立单页' },
];

const scopeTitle = computed(() => {
  const map: Record<string, string> = {
    BLOG: '技术博客',
    PROJECT: '项目作品',
    FRAGMENT: '个人随笔',
    PAGE: '独立单页',
  };
  if (routeVisibility.value === 'PRIVATE') return '私密内容';
  if (routeStatus.value === 'DRAFT')
    return map[scopeType.value] ? `${map[scopeType.value]} · 草稿` : '草稿箱';
  return map[scopeType.value] || '全部内容';
});

const defaultCreateType = computed<EntryType>(() => {
  if (scopeType.value === 'PROJECT' || scopeType.value === 'FRAGMENT' || scopeType.value === 'PAGE')
    return scopeType.value;
  return 'BLOG';
});

const defaultTypeLabel = computed(
  () =>
    (
      ({ BLOG: '博客文章', PROJECT: '项目作品', FRAGMENT: '随笔片段', PAGE: '独立单页' }) as Record<
        EntryType,
        string
      >
    )[defaultCreateType.value],
);

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / size)));

function isTabActive(tab: StatusTab): boolean {
  return routeStatus.value === tab.status && routeVisibility.value === tab.visibility;
}

function cleanQuery(q: Record<string, unknown>) {
  Object.keys(q).forEach((k) => {
    if (q[k] === undefined || q[k] === '') delete q[k];
  });
  return q as import('vue-router').LocationQueryRaw;
}

function selectTab(tab: StatusTab) {
  router.replace({
    path: '/admin',
    query: cleanQuery({
      ...route.query,
      status: tab.status || undefined,
      visibility: tab.visibility || undefined,
    }),
  });
}

function clearTagFilter() {
  const q = { ...route.query } as Record<string, unknown>;
  delete q.tag;
  router.replace({ path: '/admin', query: cleanQuery(q) });
}

function typeShort(t: EntryType): string {
  return (
    ({ BLOG: '博客', PROJECT: '项目', FRAGMENT: '随笔', PAGE: '单页' } as Record<string, string>)[
      t
    ] || t
  );
}

function primaryTagName(item: EntrySummary): string {
  return item.tags?.find((t) => t.primary)?.name || item.tags?.[0]?.name || '';
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
watch(searchInput, () => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => loadPage(1), 300);
});

watch(
  () => [route.query.type, route.query.status, route.query.visibility, route.query.tag],
  () => loadPage(1),
);

async function loadPage(p: number) {
  listLoading.value = true;
  try {
    const res = await apiGet<PageResult<EntrySummary>>('/admin/entries', {
      type: scopeType.value || undefined,
      status: routeStatus.value || 'ALL',
      visibility: routeVisibility.value || 'ALL',
      tag: activeTag.value || undefined,
      q: searchInput.value.trim() || undefined,
      page: p,
      size,
    });
    items.value = res.list;
    total.value = res.total;
    page.value = res.page;
    if (selectedId.value == null && res.list.length) {
      selectedId.value = res.list[0].id;
    }
  } catch (e) {
    if ((e as ApiClientError).status !== 401) show((e as Error).message, 'error');
  } finally {
    listLoading.value = false;
  }
}

async function selectItem(id: number) {
  if (id === selectedId.value) {
    mobileListOpen.value = false;
    return;
  }
  if (editorRef.value?.isDirty()) {
    const saved = await editorRef.value.flushSave();
    if (
      !saved &&
      !window.confirm('当前内容未能自动保存，切换后将丢失未保存的本地修改。仍要切换吗？')
    ) {
      return;
    }
  }
  selectedId.value = id;
  mobileListOpen.value = false;
}

async function createEntry(type: EntryType) {
  if (creating.value) return;
  newMenuOpen.value = false;
  if (editorRef.value?.isDirty()) await editorRef.value.flushSave();
  creating.value = true;
  try {
    const created = await apiPost<EntryDetail>('/admin/entries', {
      type,
      title: '',
      status: 'DRAFT',
      visibility: 'PUBLIC',
      contentMd: '',
      fragmentKind: type === 'FRAGMENT' ? 'note' : '',
      saveSnapshot: true,
    });
    // Clear restrictive filters so the newly created draft is visible in the list
    if (
      scopeType.value !== type ||
      routeStatus.value === 'PUBLISHED' ||
      routeVisibility.value === 'PRIVATE'
    ) {
      await router.replace({ path: '/admin', query: { type } });
    }
    selectedId.value = created.id;
    mobileListOpen.value = false;
    await loadPage(1);
    selectedId.value = created.id;
    refreshStats();
  } catch (e) {
    if ((e as ApiClientError).status !== 401) show((e as Error).message, 'error');
  } finally {
    creating.value = false;
  }
}

function onSaved(updated: EntryDetail) {
  const idx = items.value.findIndex((i) => i.id === updated.id);
  if (idx >= 0) {
    const { contentMd: _contentMd, readingTimeMinutes: _rt, ...summary } = updated;
    items.value[idx] = summary as EntrySummary;
  }
}

function onDeleted(id: number) {
  if (selectedId.value === id) selectedId.value = null;
  loadPage(page.value).then(() => {
    if (!selectedId.value && items.value.length) selectedId.value = items.value[0].id;
  });
}

onMounted(() => {
  loadPage(1);
  refreshStats();
});
</script>

<style scoped>
.status-tab-active {
  background: var(--card-bg);
  color: var(--ink);
  box-shadow: 0 1px 3px rgba(24, 18, 44, 0.08);
}
.entry-item {
  background-color: transparent;
}
.entry-item:hover {
  background-color: var(--a-hover);
}
.entry-item-selected,
.entry-item-selected:hover {
  background-color: var(--a-selected);
}
</style>
