<template>
  <BaseModal
    :open="open"
    title="历史版本对比"
    width="820px"
    @update:open="emit('update:open', $event)"
  >
    <p v-if="loading" class="text-[13px] text-[#8a8498]">正在加载版本内容…</p>
    <template v-else-if="detail">
      <div class="rounded-lg bg-[#f8f8fa] px-3 py-2.5 text-[12px] text-[#575266] mb-3 space-y-1">
        <div>
          快照时间：<strong>{{ formatDateTime(detail.createdAt) }}</strong> · 状态：{{
            detail.status
          }}
          · 可见性：{{ detail.visibility }}
        </div>
        <div>
          快照标题：<strong>{{ detail.title || '未命名内容' }}</strong>
        </div>
      </div>
      <div
        class="border border-[#eceaf2] rounded-xl overflow-auto max-h-[45vh] font-mono text-[12px] leading-relaxed"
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
          {{ part.added ? '+ ' : part.removed ? '- ' : '  ' }}{{ part.value }}
        </div>
      </div>
      <p class="text-[11.5px] text-[#8a8498] mt-2 mb-0">
        对比方向：历史版本（基准） → 当前编辑器内容（绿色为当前多出的内容，红色为历史版本内容）。
      </p>
    </template>

    <template #footer>
      <button type="button" class="btn-secondary" @click="emit('update:open', false)">取消</button>
      <button
        type="button"
        class="btn-primary"
        :disabled="!detail || restoring"
        @click="emit('restore', detail!.id)"
      >
        {{ restoring ? '正在回滚…' : '恢复到此版本' }}
      </button>
    </template>
  </BaseModal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { diffLines, type Change } from 'diff';
import BaseModal from './BaseModal.vue';
import { apiGet } from '~/admin/api/client';
import type { RevisionDetail, RevisionSummary } from '~/admin/types';
import { formatDateTime } from '~/admin/utils/format';

const props = defineProps<{
  open: boolean;
  entryId: number;
  revision: RevisionSummary | null;
  currentContent: string;
  restoring?: boolean;
}>();
const emit = defineEmits<{ 'update:open': [boolean]; restore: [number] }>();

const loading = ref(false);
const detail = ref<RevisionDetail | null>(null);
const diffParts = ref<Change[]>([]);

watch(
  () => props.open,
  async (v) => {
    if (!v || !props.revision) return;
    loading.value = true;
    try {
      detail.value = await apiGet<RevisionDetail>(
        `/admin/entries/${props.entryId}/revisions/${props.revision.id}`,
      );
      diffParts.value = diffLines(detail.value.contentMd || '', props.currentContent || '');
    } finally {
      loading.value = false;
    }
  },
);
</script>

<style scoped>
.diff-plain {
  color: var(--muted);
}
</style>
