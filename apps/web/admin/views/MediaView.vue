<template>
  <div class="h-full overflow-y-auto p-5 sm:p-8">
    <header class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <h1 class="m-0 text-[22px] font-extrabold tracking-tight">媒体库</h1>
        <p class="mt-1.5 mb-0 text-[13px] text-[#8a8498]">
          共 {{ total }} 个文件。支持 JPG / PNG / GIF / WebP（≤10MB），按内容哈希去重，非 GIF
          自动生成缩略图。
        </p>
      </div>
      <div class="flex items-center gap-2">
        <label
          class="btn-primary cursor-pointer"
          :class="{ 'opacity-50 pointer-events-none': uploading }"
        >
          {{ uploading ? `上传中 (${uploadDone}/${uploadTotal})…` : '上传图片' }}
          <input
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            class="hidden"
            multiple
            :disabled="uploading"
            @change="onFiles"
          />
        </label>
      </div>
    </header>

    <div
      class="rounded-2xl border-2 border-dashed p-6 mb-6 text-center transition"
      :class="dragOver ? 'border-brand bg-brand-soft/50' : 'border-[#e6e3ee] bg-[#fbfbfc]'"
      @dragover.prevent="dragOver = true"
      @dragleave.prevent="dragOver = false"
      @drop.prevent="onDrop"
    >
      <p class="m-0 text-[13.5px] font-semibold text-[#575266]">
        把图片拖到这里上传，或插入正文 Markdown 图片语法
      </p>
      <p class="m-0 mt-1 text-[12px] text-[#9a95a6]">
        提示：编辑器内正文图片请填写 <code class="font-mono">![描述](图片URL)</code>
      </p>
    </div>

    <div v-if="items.length" class="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-4">
      <div
        v-for="m in items"
        :key="m.id"
        class="bg-white rounded-2xl border border-[#eceaf2] overflow-hidden flex flex-col"
      >
        <a
          :href="m.url"
          target="_blank"
          rel="noopener noreferrer"
          class="block aspect-[4/3] bg-[#f5f4f8] overflow-hidden"
        >
          <img
            :src="m.thumbUrl || m.url"
            :alt="m.fileName"
            class="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-200"
            loading="lazy"
          />
        </a>
        <div class="p-3.5 flex-1 flex flex-col">
          <p class="m-0 text-[12.5px] font-semibold truncate" :title="m.fileName">
            {{ m.fileName }}
          </p>
          <p class="m-0 mt-1 text-[11px] text-[#9690a4]">
            {{ m.width ? `${m.width}×${m.height} · ` : '' }}{{ formatBytes(m.sizeBytes) }}
          </p>
          <p class="m-0 mt-1 text-[11px] text-[#b0abbd] font-mono truncate">{{ m.url }}</p>
          <div class="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-[#f4f2f8]">
            <button
              type="button"
              class="btn-secondary py-1 px-2.5 text-[11.5px] flex-1"
              @click="copyText(m.url, '已复制图片 URL')"
            >
              复制 URL
            </button>
            <button
              type="button"
              class="btn-secondary py-1 px-2.5 text-[11.5px] flex-1"
              @click="copyText(`![${escapeAlt(m.fileName)}](${m.url})`, '已复制 Markdown 图片代码')"
            >
              MD
            </button>
            <button
              type="button"
              class="icon-btn w-7 h-7"
              title="删除文件"
              aria-label="删除文件"
              @click="removeMedia(m)"
            >
              ×
            </button>
          </div>
        </div>
      </div>
    </div>
    <p v-else class="text-center py-12 text-[13px] text-[#a19bb0]">
      {{ loading ? '加载中…' : '媒体库还是空的' }}
    </p>

    <div
      v-if="total > size"
      class="flex items-center justify-center gap-4 mt-6 text-[12.5px] text-[#7c768c]"
    >
      <button
        type="button"
        class="btn-secondary py-1.5 px-4"
        :disabled="page <= 1"
        @click="load(page - 1)"
      >
        上一页
      </button>
      <span>第 {{ page }} / {{ Math.ceil(total / size) }} 页</span>
      <button
        type="button"
        class="btn-secondary py-1.5 px-4"
        :disabled="page * size >= total"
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
import type { MediaView, PageResult } from '~/admin/types';
import { formatBytes } from '~/admin/utils/format';
import { useToast } from '~/admin/stores/toast';

const { show } = useToast();
const items = ref<MediaView[]>([]);
const total = ref(0);
const page = ref(1);
const size = 24;
const loading = ref(false);
const uploading = ref(false);
const uploadDone = ref(0);
const uploadTotal = ref(0);
const dragOver = ref(false);

async function load(p = 1) {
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

function onFiles(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  input.value = '';
  if (files.length) uploadBatch(files);
}

function onDrop(ev: DragEvent) {
  dragOver.value = false;
  const files = Array.from(ev.dataTransfer?.files || []).filter((f) => f.type.startsWith('image/'));
  if (!files.length) {
    show('请拖入图片文件', 'error');
    return;
  }
  uploadBatch(files);
}

async function uploadBatch(files: File[]) {
  uploading.value = true;
  uploadDone.value = 0;
  uploadTotal.value = files.length;
  try {
    for (const f of files) {
      const fd = new FormData();
      fd.append('file', f);
      try {
        await apiPost<MediaView>('/admin/media/upload', fd);
      } catch (e) {
        show(`${f.name}: ${(e as Error).message}`, 'error');
      }
      uploadDone.value++;
    }
    show('上传处理完成');
    await load(1);
  } finally {
    uploading.value = false;
  }
}

async function copyText(text: string, okMsg: string) {
  try {
    await navigator.clipboard.writeText(text);
    show(okMsg);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    show(okMsg);
  }
}

function escapeAlt(s: string): string {
  return s.replaceAll('[', '').replaceAll(']', '');
}

async function removeMedia(m: MediaView) {
  if (!window.confirm(`删除文件 ${m.fileName}？如果文章正文或封面仍引用此 URL，图片会失效。`))
    return;
  try {
    await apiDelete(`/admin/media/${m.id}`);
    show('媒体文件已删除', 'info');
    await load(page.value);
  } catch (e) {
    show((e as Error).message, 'error');
  }
}

onMounted(() => load(1));
</script>
