<template>
  <BaseModal
    :open="open"
    title="从媒体库选择封面 / 图片"
    width="760px"
    @update:open="emit('update:open', $event)"
  >
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <p class="m-0 text-[12.5px] text-[#7c768c]">
        支持 JPG / PNG / GIF / WebP，最大 10MB，重复文件自动秒传去重
      </p>
      <label
        class="btn-secondary cursor-pointer"
        :class="{ 'opacity-50 pointer-events-none': uploading }"
      >
        {{ uploading ? '上传中…' : '上传新图片' }}
        <input
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          class="hidden"
          multiple
          @change="onFiles"
        />
      </label>
    </div>

    <div v-if="items.length" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      <button
        v-for="m in items"
        :key="m.id"
        type="button"
        class="group relative aspect-square rounded-xl overflow-hidden border border-[#eceaf2] bg-[#f6f5f9] hover:border-brand hover:ring-2 hover:ring-brand/20 cursor-pointer p-0"
        @click="choose(m.url)"
      >
        <img
          :src="m.thumbUrl || m.url"
          :alt="m.fileName"
          class="w-full h-full object-cover"
          loading="lazy"
        />
        <span
          class="absolute inset-x-0 bottom-0 bg-black/55 text-white text-[10.5px] px-1.5 py-1 truncate"
          >{{ m.fileName }}</span
        >
      </button>
    </div>
    <p v-else class="text-center text-[13px] text-[#8a8498] py-12">
      {{ loading ? '正在加载…' : '媒体库还没有图片，上传一张试试' }}
    </p>

    <div
      v-if="total > size"
      class="flex items-center justify-between mt-4 text-[12px] text-[#7c768c]"
    >
      <span>共 {{ total }} 张</span>
      <div class="flex gap-2">
        <button
          type="button"
          class="btn-secondary py-1 px-3"
          :disabled="page <= 1"
          @click="load(page - 1)"
        >
          上一页
        </button>
        <button
          type="button"
          class="btn-secondary py-1 px-3"
          :disabled="page * size >= total"
          @click="load(page + 1)"
        >
          下一页
        </button>
      </div>
    </div>
  </BaseModal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import BaseModal from './BaseModal.vue';
import { apiGet, apiPost } from '~/admin/api/client';
import type { MediaView, PageResult } from '~/admin/types';
import { useToast } from '~/admin/stores/toast';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ 'update:open': [boolean]; select: [string] }>();
const { show } = useToast();

const items = ref<MediaView[]>([]);
const total = ref(0);
const page = ref(1);
const size = 24;
const loading = ref(false);
const uploading = ref(false);

watch(
  () => props.open,
  (v) => {
    if (v) load(1);
  },
);

async function load(p: number) {
  loading.value = true;
  try {
    const res = await apiGet<PageResult<MediaView>>('/admin/media', { page: p, size });
    items.value = res.list;
    total.value = res.total;
    page.value = res.page;
  } catch (e) {
    show((e as Error).message, 'error');
  } finally {
    loading.value = false;
  }
}

async function onFiles(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  input.value = '';
  if (!files.length) return;
  uploading.value = true;
  try {
    for (const f of files) {
      const fd = new FormData();
      fd.append('file', f);
      await apiPost<MediaView>('/admin/media/upload', fd);
    }
    show(`已上传 ${files.length} 张图片`);
    await load(1);
  } catch (e) {
    show((e as Error).message, 'error');
  } finally {
    uploading.value = false;
  }
}

function choose(url: string) {
  emit('select', url);
  emit('update:open', false);
}
</script>
