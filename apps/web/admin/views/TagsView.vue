<template>
  <div class="h-full overflow-y-auto p-5 sm:p-8 max-w-[860px]">
    <header class="mb-6">
      <h1 class="m-0 text-[22px] font-extrabold tracking-tight">标签管理</h1>
      <p class="mt-1.5 mb-0 text-[13px] text-[#8a8498]">
        共 {{ tags.length }} 个标签；删除标签只会解除它与文章的关联，不会删除文章内容。
      </p>
    </header>

    <div class="flex flex-wrap items-center gap-2.5 mb-5">
      <button
        v-for="s in suggestions"
        :key="s"
        type="button"
        class="tag-chip hover:border-brand/40 cursor-pointer"
        @click="filterText = s"
      >
        {{ s }}
      </button>
      <span class="text-[11.5px] text-[#a19bb0]">按名称搜索：</span>
      <input v-model="filterText" class="input max-w-[220px]" placeholder="筛选标签名或 slug" />
    </div>

    <div class="bg-white border border-[#eceaf2] rounded-2xl overflow-hidden">
      <div v-if="loading" class="p-10 text-center text-[13px] text-[#a19bb0]">正在加载标签…</div>
      <div v-else-if="filtered.length" class="divide-y divide-[#f3f1f7]">
        <div v-for="t in filtered" :key="t.id" class="px-5 py-3 flex flex-wrap items-center gap-3">
          <template v-if="editingId === t.id">
            <input
              v-model="editingName"
              class="input max-w-[220px]"
              maxlength="32"
              @keydown.enter="saveRename(t)"
            />
            <button
              type="button"
              class="btn-primary py-1.5 px-3 text-[12px]"
              :disabled="saving"
              @click="saveRename(t)"
            >
              保存
            </button>
            <button
              type="button"
              class="btn-ghost py-1.5 px-3 text-[12px]"
              @click="editingId = null"
            >
              取消
            </button>
          </template>
          <template v-else>
            <span class="w-2 h-2 rounded-full bg-[#b593ff]" />
            <button
              type="button"
              class="font-semibold text-[13.5px] bg-transparent border-0 p-0 cursor-pointer text-brand-ink hover:underline"
              title="查看带此标签的内容"
              @click="goEntries(t.name)"
            >
              {{ t.name }}
            </button>
            <span class="text-[12px] text-[#a19bb0] font-mono">{{ t.slug }}</span>
            <span class="ml-auto text-[12px] text-[#7c768c]">{{ t.entryCount }} 篇文章</span>
            <button type="button" class="btn-secondary py-1 px-3 text-[12px]" @click="startEdit(t)">
              重命名
            </button>
            <button type="button" class="btn-ghost py-1 px-3 text-[12px]" @click="removeTag(t)">
              删除
            </button>
          </template>
        </div>
      </div>
      <p v-else class="p-10 text-center text-[13px] text-[#a19bb0] m-0">没有匹配的标签</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { apiDelete, apiGet, apiPut } from '~/admin/api/client';
import type { AdminTagView } from '~/admin/types';
import { useToast } from '~/admin/stores/toast';

const router = useRouter();
const { show } = useToast();
const tags = ref<AdminTagView[]>([]);
const loading = ref(true);
const filterText = ref('');
const editingId = ref<number | null>(null);
const editingName = ref('');
const saving = ref(false);

const suggestions = computed(() => tags.value.slice(0, 6).map((t) => t.name));
const filtered = computed(() => {
  const q = filterText.value.trim().toLowerCase();
  if (!q) return tags.value;
  return tags.value.filter(
    (t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q),
  );
});

async function load() {
  loading.value = true;
  try {
    tags.value = await apiGet<AdminTagView[]>('/admin/tags');
  } catch (e) {
    show((e as Error).message, 'error');
  } finally {
    loading.value = false;
  }
}

function startEdit(t: AdminTagView) {
  editingId.value = t.id;
  editingName.value = t.name;
}

async function saveRename(t: AdminTagView) {
  const name = editingName.value.trim();
  if (!name || name === t.name) {
    editingId.value = null;
    return;
  }
  saving.value = true;
  try {
    await apiPut(`/admin/tags/${t.id}`, { name });
    editingId.value = null;
    show('标签已重命名（关联文章会自动使用新名称）');
    await load();
  } catch (e) {
    show((e as Error).message, 'error');
  } finally {
    saving.value = false;
  }
}

async function removeTag(t: AdminTagView) {
  if (!window.confirm(`删除标签「${t.name}」？它会从 ${t.entryCount} 篇文章上移除。`)) return;
  try {
    await apiDelete(`/admin/tags/${t.id}`);
    show('标签已删除', 'info');
    await load();
  } catch (e) {
    show((e as Error).message, 'error');
  }
}

function goEntries(name: string) {
  router.push({ path: '/admin', query: { tag: name } });
}

onMounted(load);
</script>

<style scoped>
.tag-chip {
  border: 1px solid var(--a-border-strong);
  background: var(--a-panel);
  color: var(--a-sub);
  border-radius: 999px;
  padding: 4px 11px;
  font-size: 12px;
  transition: border-color 0.15s ease;
}
</style>
