<template>
  <BaseModal
    :open="open"
    title="内容版本冲突（409）"
    width="780px"
    @update:open="emit('update:open', $event)"
  >
    <p class="text-[13px] text-[#575266] leading-relaxed mt-0 mb-3">
      服务器上的这篇内容在你编辑期间被其他会话修改过，后端乐观锁阻止了覆盖保存。下面展示服务端最新版本与你本地草稿的差异对比。
    </p>
    <p v-if="loading" class="text-[13px] text-[#8a8498]">正在拉取服务端最新内容…</p>
    <template v-else-if="serverEntry">
      <div
        class="rounded-lg bg-[#f8f8fa] px-3 py-2 text-[12px] text-[#575266] mb-3 flex flex-wrap gap-4"
      >
        <span
          >服务端标题：<strong>{{ serverEntry.title || '未命名内容' }}</strong></span
        >
        <span>版本号：{{ serverEntry.lockVersion }}（你的本地基于旧版本）</span>
      </div>
      <div
        class="border border-[#eceaf2] rounded-xl overflow-auto max-h-[42vh] font-mono text-[12px] leading-relaxed"
      >
        <div
          v-for="(part, i) in diffParts"
          :key="i"
          class="px-3 py-0.5 whitespace-pre-wrap break-all"
          :class="
            part.added
              ? 'bg-[#e6f6ec] text-[#136c3f]'
              : part.removed
                ? 'bg-[#fdecea] text-[#b42318]'
                : 'diff-plain'
          "
        >
          {{ prefixOf(part) }}{{ part.value }}
        </div>
      </div>
      <p class="text-[11.5px] text-[#8a8498] mt-2 mb-0">
        绿色 + 为你的本地新增内容，红色 -
        为服务端与本地不同的地方。标题、标签等其他字段以你当前表单为准。
      </p>
    </template>

    <template #footer>
      <button type="button" class="btn-secondary" @click="emit('update:open', false)">
        关闭稍后处理
      </button>
      <button
        type="button"
        class="btn-secondary"
        :disabled="!serverEntry || busy"
        @click="emit('take-server', serverEntry!)"
      >
        载入服务端版本
      </button>
      <button
        type="button"
        class="btn-primary"
        :disabled="!serverEntry || busy"
        @click="emit('overwrite-local', serverEntry!.lockVersion)"
      >
        用我的内容覆盖保存
      </button>
    </template>
  </BaseModal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { diffLines, type Change } from 'diff';
import BaseModal from './BaseModal.vue';
import { apiGet } from '~/admin/api/client';
import type { EntryDetail } from '~/admin/types';

const props = defineProps<{
  open: boolean;
  entryId: number;
  localContent: string;
  busy?: boolean;
}>();
const emit = defineEmits<{
  'update:open': [boolean];
  'overwrite-local': [number];
  'take-server': [EntryDetail];
}>();

const loading = ref(false);
const serverEntry = ref<EntryDetail | null>(null);
const diffParts = ref<Change[]>([]);

watch(
  () => props.open,
  async (v) => {
    if (!v) return;
    loading.value = true;
    try {
      serverEntry.value = await apiGet<EntryDetail>(`/admin/entries/${props.entryId}`);
      diffParts.value = diffLines(serverEntry.value.contentMd || '', props.localContent || '');
    } finally {
      loading.value = false;
    }
  },
);

function prefixOf(part: Change): string {
  if (part.added) return '+ ';
  if (part.removed) return '- ';
  return '  ';
}
</script>

<style scoped>
.diff-plain {
  color: var(--muted);
}
</style>
