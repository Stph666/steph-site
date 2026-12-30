<template>
  <div class="h-full overflow-y-auto p-5 sm:p-8 max-w-[960px]">
    <header class="mb-6">
      <h1 class="m-0 text-[22px] font-extrabold tracking-tight">回收站</h1>
      <p class="mt-1.5 mb-0 text-[13px] text-[#8a8498]">
        共 {{ total }} 条。恢复时若原 slug 被占用会自动追加后缀；只有回收站里的内容才能彻底删除。
      </p>
    </header>

    <div class="bg-white border border-[#eceaf2] rounded-2xl overflow-hidden">
      <p v-if="loading" class="p-10 text-center text-[13px] text-[#a19bb0] m-0">加载中…</p>
      <p v-else-if="!items.length" class="p-10 text-center text-[13px] text-[#a19bb0] m-0">
        回收站是空的
      </p>
      <div v-else class="divide-y divide-[#f3f1f7]">
        <div
          v-for="item in items"
          :key="item.id"
          class="px-5 py-3.5 flex flex-wrap items-center gap-3"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span
                class="text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-[#efedf5] text-[#6b657d]"
                >{{ entryTypeLabel(item.type) }}</span
              >
              <p class="m-0 text-[14px] font-semibold truncate">{{ item.title || '未命名内容' }}</p>
            </div>
            <p class="m-0 mt-1 text-[11.5px] text-[#9690a4] font-mono">{{ item.slug }}</p>
          </div>
          <button
            type="button"
            class="btn-secondary py-1.5 px-3.5 text-[12px]"
            @click="restore(item)"
          >
            恢复
          </button>
          <button
            type="button"
            class="btn-danger py-1.5 px-3.5 text-[12px]"
            @click="hardDelete(item)"
          >
            彻底删除
          </button>
        </div>
      </div>
    </div>

    <div v-if="total > 20" class="flex justify-center gap-3 mt-5">
      <button type="button" class="btn-secondary" :disabled="page <= 1" @click="load(page - 1)">
        上一页
      </button>
      <button
        type="button"
        class="btn-secondary"
        :disabled="page * 20 >= total"
        @click="load(page + 1)"
      >
        下一页
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { apiDelete, apiGet, apiPost } from '~/admin/api/client';
import type { EntrySummary, PageResult } from '~/admin/types';
import { entryTypeLabel } from '~/admin/utils/format';
import { useToast } from '~/admin/stores/toast';
import { useStats } from '~/admin/stores/session';

const { show } = useToast();
const { refreshStats } = useStats();
const items = ref<EntrySummary[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);

async function load(p = 1) {
  loading.value = true;
  try {
    const res = await apiGet<PageResult<EntrySummary>>('/admin/trash', { page: p, size: 20 });
    items.value = res.list;
    total.value = res.total;
    page.value = res.page;
  } catch (e) {
    show((e as Error).message, 'error');
  } finally {
    loading.value = false;
  }
}

async function restore(item: EntrySummary) {
  try {
    const r = await apiPost<EntrySummary>(`/admin/trash/${item.id}/restore`);
    show(r.slug !== item.slug ? `已恢复（slug 调整为 ${r.slug}）` : '已从回收站恢复');
    await load(page.value);
    refreshStats();
  } catch (e) {
    show((e as Error).message, 'error');
  }
}

async function hardDelete(item: EntrySummary) {
  if (
    !window.confirm(
      `彻底删除「${item.title || item.slug}」？文章、标签关联和全部历史快照都会永久删除，不可恢复！`,
    )
  )
    return;
  try {
    await apiDelete(`/admin/trash/${item.id}`);
    show('已永久删除', 'info');
    await load(page.value);
    refreshStats();
  } catch (e) {
    show((e as Error).message, 'error');
  }
}

onMounted(() => load(1));
</script>
