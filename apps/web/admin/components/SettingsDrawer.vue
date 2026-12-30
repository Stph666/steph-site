<template>
  <aside
    class="w-[296px] shrink-0 h-full border-l border-[#eceaf2] bg-[#fbfbfc] flex flex-col settings-panel"
  >
    <div class="flex items-center justify-between px-5 py-3.5 border-b border-[#f0eef5] bg-white">
      <p class="m-0 text-[13px] font-bold">文章设置</p>
      <button type="button" class="icon-btn w-7 h-7" aria-label="收起设置" @click="emit('close')">
        ×
      </button>
    </div>

    <div class="flex-1 overflow-y-auto p-5 space-y-6">
      <section class="space-y-3.5">
        <div>
          <label class="label" for="set-status">发布状态</label>
          <select id="set-status" v-model="form.status" class="input">
            <option value="DRAFT">草稿</option>
            <option value="PUBLISHED">已发布</option>
          </select>
        </div>
        <div>
          <label class="label" for="set-vis">可见性</label>
          <select id="set-vis" v-model="form.visibility" class="input">
            <option value="PUBLIC">公开（出现在首页、列表与 RSS）</option>
            <option value="PRIVATE">私密（仅签名预览链接可见）</option>
          </select>
          <p v-if="form.visibility === 'PRIVATE'" class="text-[11.5px] text-brand-ink mt-1.5 mb-0">
            设为私密后即使已发布，前台列表、详情与 sitemap 也不会暴露它。
          </p>
        </div>
        <div>
          <label class="label" for="set-slug">URL Slug</label>
          <input
            id="set-slug"
            v-model="form.slug"
            class="input font-mono text-[12px]"
            placeholder="留空时按标题自动生成"
          />
          <p class="text-[11px] text-[#9a95a6] font-mono mt-1 mb-0 break-all">
            {{ publicUrlPreview }}
          </p>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-[12.5px] font-semibold text-[#575266]">推荐到首页精选</span>
          <button
            type="button"
            role="switch"
            :aria-checked="form.featured"
            class="w-10 h-[22px] rounded-full relative transition-colors cursor-pointer border-0"
            :class="form.featured ? 'bg-brand' : 'bg-[#d9d5e3]'"
            @click="form.featured = !form.featured"
          >
            <span
              class="toggle-knob absolute top-[2px] w-[18px] h-[18px] rounded-full bg-white shadow transition-all"
              :class="form.featured ? 'left-[20px]' : 'left-[2px]'"
            />
          </button>
        </div>
        <p class="text-[11.5px] text-[#9a95a6] m-0">
          发布时间：{{ formatDateTime(form.publishedAt) }}
        </p>
      </section>

      <hr class="border-0 border-t border-[#f0eef5] m-0" />

      <section>
        <label class="label" for="tag-input">标签（回车添加，点 ★ 设为主标签）</label>
        <div class="flex flex-wrap gap-1.5 mb-2.5">
          <span
            v-for="t in tagsModel"
            :key="t"
            class="inline-flex items-center gap-1 rounded-full pl-2.5 pr-2 py-1 text-[12px] border"
            :class="
              primaryModel === t
                ? 'bg-brand-soft border-brand/30 text-brand-ink font-semibold'
                : 'bg-white border-[#e4e1ec] text-[#4e495c]'
            "
          >
            <button
              type="button"
              class="cursor-pointer bg-transparent border-0 p-0 text-[12px]"
              :title="primaryModel === t ? '主标签' : '设为主标签'"
              @click="primaryModel = primaryModel === t ? null : t"
            >
              {{ primaryModel === t ? '★' : '☆' }}
            </button>
            <span>{{ t }}</span>
            <button
              type="button"
              class="cursor-pointer bg-transparent border-0 p-0 text-[#a19bb0] hover:text-[#b42318] ml-0.5"
              :aria-label="`删除标签 ${t}`"
              @click="removeTag(t)"
            >
              ×
            </button>
          </span>
          <span v-if="!tagsModel.length" class="text-[12px] text-[#a19bb0]">暂无标签</span>
        </div>
        <input
          id="tag-input"
          v-model="tagInput"
          class="input"
          type="text"
          placeholder="如 Java、Spring Boot、随感"
          maxlength="32"
          @keydown.enter.prevent="addTagFromInput"
          @blur="addTagFromInput"
        />
      </section>

      <section>
        <div class="flex justify-between">
          <label class="label" for="set-summary">摘要</label>
          <span class="text-[11px] text-[#a19bb0]">{{ form.summary.length }} / 600</span>
        </div>
        <textarea
          id="set-summary"
          v-model="form.summary"
          class="input resize-y"
          rows="4"
          maxlength="600"
          placeholder="用于卡片列表与 SEO description 的简短介绍"
        />
      </section>

      <section class="space-y-2.5">
        <label class="label" for="set-cover">封面图片 URL</label>
        <div class="flex gap-2">
          <input
            id="set-cover"
            v-model="form.coverUrl"
            class="input font-mono text-[12px]"
            placeholder="/uploads/... 或 https://..."
          />
          <button
            type="button"
            class="btn-secondary shrink-0 py-1.5 px-3 text-[12px]"
            @click="mediaPickerOpen = true"
          >
            媒体库
          </button>
        </div>
        <div
          v-if="form.coverUrl"
          class="relative rounded-xl overflow-hidden border border-[#eceaf2] bg-white"
        >
          <img :src="form.coverUrl" alt="封面预览" class="w-full h-28 object-cover" />
          <button
            type="button"
            class="absolute top-2 right-2 rounded-md bg-black/55 text-white text-[11px] px-2 py-0.5 cursor-pointer border-0"
            @click="form.coverUrl = ''"
          >
            移除
          </button>
        </div>
      </section>

      <section v-if="form.type === 'PROJECT'" class="space-y-3">
        <div>
          <label class="label" for="set-purl">项目演示 / 线上地址</label>
          <input
            id="set-purl"
            v-model="form.projectUrl"
            class="input font-mono text-[12px]"
            placeholder="https://..."
          />
        </div>
        <div>
          <label class="label" for="set-rurl">GitHub 仓库地址</label>
          <input
            id="set-rurl"
            v-model="form.repoUrl"
            class="input font-mono text-[12px]"
            placeholder="https://github.com/..."
          />
        </div>
      </section>

      <section v-if="form.type === 'FRAGMENT'">
        <label class="label" for="set-kind">随笔形式</label>
        <select id="set-kind" v-model="form.fragmentKind" class="input">
          <option value="note">短记（note）</option>
          <option value="essay">长文随感（essay）</option>
        </select>
      </section>

      <section>
        <div class="flex items-center justify-between mb-2.5">
          <p class="m-0 text-[12.5px] font-bold">历史版本</p>
          <span class="text-[11px] text-[#9a95a6]">最多保留 10 条</span>
        </div>
        <button
          type="button"
          class="text-[12px] text-brand-ink cursor-pointer bg-transparent border-0 p-0 mb-2 font-semibold"
          :disabled="revisionsLoading"
          @click="emit('refresh-revisions')"
        >
          {{ revisionsLoading ? '刷新中…' : '刷新版本列表' }}
        </button>
        <div v-if="revisions.length" class="space-y-1.5">
          <button
            v-for="r in revisions"
            :key="r.id"
            type="button"
            class="revision-card w-full text-left rounded-lg border border-[#eceaf2] px-3 py-2 cursor-pointer transition"
            @click="emit('view-revision', r)"
          >
            <p class="m-0 text-[12px] font-semibold truncate">{{ r.title || '未命名内容' }}</p>
            <p class="m-0 text-[11px] text-[#8a8498] mt-0.5">
              {{ formatDateTime(r.createdAt) }} ·
              {{ r.status === 'PUBLISHED' ? '已发布' : '草稿' }} ·
              {{ r.visibility === 'PRIVATE' ? '私密' : '公开' }}
            </p>
          </button>
        </div>
        <p v-else class="text-[12px] text-[#a19bb0]">暂无历史快照（首次保存草稿会自动创建一条）</p>
      </section>
    </div>

    <MediaPickerModal v-model:open="mediaPickerOpen" @select="onPickMedia" />
  </aside>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { formatDateTime, publicEntryUrl } from '~/admin/utils/format';
import type { EntryStatus, Visibility, RevisionSummary, EntryType } from '~/admin/types';
import MediaPickerModal from './MediaPickerModal.vue';

export interface EditorFormState {
  type: EntryType;
  title: string;
  slug: string;
  summary: string;
  contentMd: string;
  status: EntryStatus;
  visibility: Visibility;
  featured: boolean;
  coverUrl: string;
  projectUrl: string;
  repoUrl: string;
  fragmentKind: string;
  publishedAt: string | null;
}

const form = defineModel<EditorFormState>('form', { required: true });
const tagsModel = defineModel<string[]>('tags', { required: true });
const primaryModel = defineModel<string | null>('primaryTag', { required: true });

defineProps<{
  revisions: RevisionSummary[];
  revisionsLoading?: boolean;
}>();
const emit = defineEmits<{
  close: [];
  'refresh-revisions': [];
  'view-revision': [RevisionSummary];
}>();

const tagInput = ref('');
const mediaPickerOpen = ref(false);

const publicUrlPreview = computed(() => {
  const slug = form.value.slug || 'auto-slug';
  return publicEntryUrl({ type: form.value.type, slug });
});

function addTagFromInput() {
  const val = tagInput.value.trim().replace(/^#+/, '');
  tagInput.value = '';
  if (!val || val.length > 32) return;
  const existing = tagsModel.value.find((t) => t.toLowerCase() === val.toLowerCase());
  if (!existing) tagsModel.value = [...tagsModel.value, val];
  if (!primaryModel.value) primaryModel.value = existing || val;
}

function removeTag(name: string) {
  tagsModel.value = tagsModel.value.filter((t) => t !== name);
  if (primaryModel.value === name) primaryModel.value = tagsModel.value[0] || null;
}

function onPickMedia(url: string) {
  form.value.coverUrl = url;
}
</script>

<style scoped>
.settings-panel {
  box-shadow: -12px 0 32px rgba(24, 18, 44, 0.08);
}
.revision-card {
  background: var(--a-panel);
  color: var(--a-ink);
}
.revision-card:hover {
  border-color: rgba(181, 147, 255, 0.5);
}
</style>
