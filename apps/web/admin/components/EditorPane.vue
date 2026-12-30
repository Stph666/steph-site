<template>
  <div
    class="h-full w-full flex flex-col bg-white min-w-0 relative"
    data-testid="editor-pane"
    :data-entry-id="entryId"
  >
    <div v-if="loading" class="flex-1 flex items-center justify-center text-[13px] text-[#8a8498]">
      正在载入内容…
    </div>
    <div
      v-else-if="loadError"
      class="flex-1 flex flex-col items-center justify-center gap-3 text-[13px] text-[#b42318] px-6 text-center"
    >
      <p class="m-0">{{ loadError }}</p>
      <button type="button" class="btn-secondary" @click="load">重试</button>
    </div>

    <template v-else>
      <header
        class="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2.5 border-b border-[#f0eef5] min-h-[54px]"
      >
        <div class="flex items-center gap-2 min-w-0 text-[12px] text-[#8a8498]">
          <span
            class="w-2 h-2 rounded-full shrink-0"
            :class="statusDotClass"
            aria-hidden="true"
          ></span>
          <span class="truncate">{{ statusText }}</span>
          <span class="hidden sm:inline text-[#d4d0de]">|</span>
          <span class="hidden sm:inline">{{ entryTypeLabel(form.type) }}</span>
        </div>

        <div class="flex items-center gap-1.5 flex-wrap">
          <div
            class="inline-flex rounded-lg bg-[#f4f3f7] p-0.5 mr-1"
            role="tablist"
            aria-label="编辑器模式"
          >
            <button
              v-for="m in modeOptions"
              :key="m.value"
              type="button"
              role="tab"
              :aria-selected="mode === m.value"
              class="mode-tab px-2.5 py-1 rounded-md text-[12px] font-semibold cursor-pointer border-0 transition"
              :class="mode === m.value ? 'mode-tab-active' : ''"
              @click="mode = m.value"
            >
              {{ m.label }}
            </button>
          </div>

          <button
            type="button"
            class="btn-ghost py-1.5 px-2.5 sm:px-3 text-[12.5px]"
            title="在新窗口打开签名预览链接"
            @click="openPreview"
          >
            预览 ↗
          </button>
          <button
            type="button"
            class="btn-ghost py-1.5 px-2.5 sm:px-3 text-[12.5px]"
            :class="{ 'bg-brand-soft text-brand-ink': settingsOpen }"
            @click="toggleSettings"
          >
            设置
          </button>
          <button
            type="button"
            class="icon-btn"
            title="移入回收站"
            aria-label="移入回收站"
            @click="confirmTrash"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
            >
              <path d="M3 6h18M8 6V4h8v2m-9 0l1 14h8l1-14" />
            </svg>
          </button>
          <button
            v-if="form.status === 'DRAFT'"
            type="button"
            class="btn-primary py-1.5 px-4 text-[12.5px]"
            :disabled="saving || conflictOpen"
            @click="publishNow"
          >
            发布
          </button>
          <button
            v-else
            type="button"
            class="btn-primary py-1.5 px-4 text-[12.5px]"
            :disabled="saving || conflictOpen || !dirty"
            title="保存更改并写入一条版本快照"
            @click="manualSave(true)"
          >
            更新
          </button>
        </div>
      </header>

      <div
        v-if="saveError && !authExpired"
        class="bg-[#fef3f2] border-b border-[#fbd5d2] px-5 py-2 text-[12.5px] text-[#b42318] flex items-center justify-between gap-3"
      >
        <span class="min-w-0 truncate">自动保存失败：{{ saveError }}</span>
        <button
          type="button"
          class="underline font-semibold cursor-pointer bg-transparent border-0 text-inherit shrink-0"
          @click="save({ snapshot: false })"
        >
          重试
        </button>
      </div>

      <div class="flex-1 min-h-0 flex overflow-hidden relative">
        <div
          class="flex-1 min-w-0 flex flex-col overflow-hidden"
          :class="mode === 'split' ? 'border-r border-[#f0eef5]' : ''"
        >
          <div
            v-show="mode === 'edit' || mode === 'split'"
            class="flex flex-col flex-1 min-h-0"
            :class="mode === 'split' ? 'w-1/2 shrink-0' : 'w-full'"
          >
            <div class="px-5 sm:px-7 pt-5 pb-2 shrink-0" :class="mode === 'split' ? '!px-5' : ''">
              <input
                v-model="form.title"
                type="text"
                class="title-input w-full border-0 outline-none font-extrabold tracking-tight bg-transparent"
                :class="mode === 'split' ? 'text-[23px]' : 'text-[28px] sm:text-[32px]'"
                placeholder="标题"
                maxlength="255"
              />
            </div>
            <div class="flex-1 min-h-0">
              <ClientOnly>
                <MarkdownEditor
                  :key="editorKey"
                  v-model="form.contentMd"
                  @save-shortcut="manualSave(true)"
                />
                <template #fallback>
                  <div class="px-7 py-5 text-[13px] text-[#9a95a6]">正在加载 Markdown 编辑器…</div>
                </template>
              </ClientOnly>
            </div>
          </div>

          <div
            v-if="mode === 'split'"
            class="hidden md:block w-1/2 flex-1 overflow-y-auto px-6 py-5 prose-preview"
          >
            <div v-if="previewHtml" class="prose-body" v-html="previewHtml" />
            <p v-else class="text-[13px] text-[#b0abbd]">实时预览区域</p>
          </div>
        </div>

        <div v-if="mode === 'preview'" class="flex-1 overflow-y-auto px-6 sm:px-8 py-6">
          <div class="max-w-[740px] mx-auto">
            <h1 class="text-[30px] font-extrabold tracking-tight mb-6 mt-0">
              {{ form.title || '未命名内容' }}
            </h1>
            <div class="prose-body" v-html="previewHtml" />
          </div>
        </div>

        <Transition name="drawer">
          <SettingsDrawer
            v-if="settingsOpen"
            v-model:tags="tags"
            v-model:primary-tag="primaryTag"
            :form="form"
            class="settings-drawer-absolute absolute right-0 top-0 bottom-0 z-20 max-w-[92%]"
            :revisions="revisions"
            :revisions-loading="revisionsLoading"
            @update:form="Object.assign(form, $event)"
            @close="settingsOpen = false"
            @refresh-revisions="loadRevisions"
            @view-revision="openRevision"
          />
        </Transition>
      </div>
    </template>

    <ConflictModal
      v-model:open="conflictOpen"
      :entry-id="entryId"
      :local-content="form.contentMd"
      :busy="saving"
      @overwrite-local="overwriteWithLocal"
      @take-server="takeServerVersion"
    />

    <RevisionModal
      v-model:open="revModalOpen"
      :entry-id="entryId"
      :revision="activeRevision"
      :current-content="form.contentMd"
      :restoring="restoring"
      @restore="restoreRevision"
    />
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { renderMarkdownSync } from '@steph/markdown';
import { apiDelete, apiGet, apiPost, apiPut, ApiClientError } from '~/admin/api/client';
import type {
  EntryDetail,
  EntryStatus,
  PreviewTokenResponse,
  RevisionSummary,
} from '~/admin/types';
import SettingsDrawer, { type EditorFormState } from './SettingsDrawer.vue';
import ConflictModal from './ConflictModal.vue';
import RevisionModal from './RevisionModal.vue';
import { entryTypeLabel } from '~/admin/utils/format';
import { useSession, useStats } from '~/admin/stores/session';
import { useToast } from '~/admin/stores/toast';

// CodeMirror touches DOM globals; load it strictly on the client via async import + ClientOnly.
const MarkdownEditor = defineAsyncComponent(() => import('./MarkdownEditor.vue'));

const props = defineProps<{ entryId: number }>();
const emit = defineEmits<{ saved: [EntryDetail]; deleted: [number] }>();

const { authExpired } = useSession();
const { refreshStats } = useStats();
const { show } = useToast();

const loading = ref(true);
const loadError = ref('');
const saving = ref(false);
const queuedSave = ref(false);
const saveError = ref('');
const autoSavePaused = ref(false);
const conflictOpen = ref(false);
const settingsOpen = ref(false);
const mode = ref<'edit' | 'split' | 'preview'>('edit');
const editorKey = ref(0);
const lockVersion = ref(0);
const lastSavedAt = ref('');
const savedSerialized = ref('');
let initializing = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

const form = reactive<EditorFormState>({
  type: 'BLOG',
  title: '',
  slug: '',
  summary: '',
  contentMd: '',
  status: 'DRAFT',
  visibility: 'PUBLIC',
  featured: false,
  coverUrl: '',
  projectUrl: '',
  repoUrl: '',
  fragmentKind: 'note',
  publishedAt: null,
});
const tags = ref<string[]>([]);
const primaryTag = ref<string | null>(null);

const revisions = ref<RevisionSummary[]>([]);
const revisionsLoading = ref(false);
const revModalOpen = ref(false);
const activeRevision = ref<RevisionSummary | null>(null);
const restoring = ref(false);

const previewHtml = ref('');
let previewSeq = 0;

const modeOptions = [
  { value: 'edit' as const, label: '源码' },
  { value: 'split' as const, label: '分栏' },
  { value: 'preview' as const, label: '预览' },
];

function serializePersisted(): string {
  return JSON.stringify({
    type: form.type,
    title: form.title,
    slug: form.slug.trim(),
    summary: form.summary,
    contentMd: form.contentMd,
    status: form.status,
    visibility: form.visibility,
    featured: form.featured,
    coverUrl: form.coverUrl.trim(),
    projectUrl: form.projectUrl.trim(),
    repoUrl: form.repoUrl.trim(),
    fragmentKind: form.fragmentKind,
    tags: tags.value,
    primaryTag: primaryTag.value,
  });
}

const dirty = computed(() => serializePersisted() !== savedSerialized.value);

const statusText = computed(() => {
  if (authExpired.value) return '登录已过期，重新登录后将继续自动保存';
  if (conflictOpen.value) return '版本冲突待处理（自动保存已暂停）';
  if (saving.value) return '正在自动保存…';
  if (saveError.value) return '保存异常，请检查错误提示';
  if (dirty.value) return '未保存更改（将在停止输入后自动保存）';
  return lastSavedAt.value ? `已保存 · ${lastSavedAt.value}` : '内容与服务器一致';
});

const statusDotClass = computed(() => {
  if (conflictOpen.value || (saveError.value && !authExpired.value)) return 'bg-[#d92d20]';
  if (saving.value || dirty.value || authExpired.value) return 'bg-[#f59e0b]';
  return 'bg-[#12b76a]';
});

function applyDetail(detail: EntryDetail) {
  initializing = true;
  form.type = detail.type;
  form.title = detail.title || '';
  form.slug = detail.slug || '';
  form.summary = detail.summary || '';
  form.contentMd = detail.contentMd || '';
  form.status = detail.status;
  form.visibility = detail.visibility;
  form.featured = Boolean(detail.featured);
  form.coverUrl = detail.coverUrl || '';
  form.projectUrl = detail.projectUrl || '';
  form.repoUrl = detail.repoUrl || '';
  form.fragmentKind = detail.fragmentKind || (detail.type === 'FRAGMENT' ? 'note' : '');
  form.publishedAt = detail.publishedAt;
  tags.value = (detail.tags || []).map((t) => t.name);
  primaryTag.value = (detail.tags || []).find((t) => t.primary)?.name || tags.value[0] || null;
  lockVersion.value = detail.lockVersion;
  savedSerialized.value = serializePersisted();
  lastSavedAt.value = detail.updatedAt ? detail.updatedAt.slice(11, 19) : '';
  editorKey.value += 1;
  setTimeout(() => {
    initializing = false;
  }, 0);
}

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    const detail = await apiGet<EntryDetail>(`/admin/entries/${props.entryId}`);
    applyDetail(detail);
    autoSavePaused.value = false;
    saveError.value = '';
    await loadRevisions();
    if (form.visibility === 'PRIVATE') settingsOpen.value = true;
  } catch (e) {
    loadError.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}

async function loadRevisions() {
  revisionsLoading.value = true;
  try {
    revisions.value = await apiGet<RevisionSummary[]>(`/admin/entries/${props.entryId}/revisions`);
  } catch {
    // Keep existing list on transient failure
  } finally {
    revisionsLoading.value = false;
  }
}

function scheduleAutoSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (dirty.value && !autoSavePaused.value && !loading.value && !authExpired.value) {
      save({ snapshot: false, silent: true });
    }
  }, 1600);
}

watch(
  [form, tags, primaryTag],
  () => {
    if (initializing || loading.value) return;
    if (dirty.value && !autoSavePaused.value && !authExpired.value) scheduleAutoSave();
  },
  { deep: true },
);

// Resume saving the untouched editor content once re-authentication succeeds.
watch(authExpired, (expired, wasExpired) => {
  if (wasExpired && !expired) {
    saveError.value = '';
    autoSavePaused.value = false;
    if (dirty.value && !conflictOpen.value && !loading.value) {
      void save({ snapshot: false, silent: true });
    }
  }
});

watch(
  () => [form.contentMd, mode.value] as const,
  (_val, _old, onCleanup) => {
    if (mode.value === 'edit') return;
    const seq = ++previewSeq;
    const timer = setTimeout(() => {
      try {
        const rendered = renderMarkdownSync(form.contentMd || '');
        if (seq === previewSeq) previewHtml.value = rendered.html;
      } catch {
        if (seq === previewSeq) previewHtml.value = `<p>${escapeHtml(form.contentMd)}</p>`;
      }
    }, 220);
    onCleanup(() => clearTimeout(timer));
  },
  { immediate: true },
);

function escapeHtml(s: string): string {
  return s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] || c);
}

function buildPayload(snapshot: boolean) {
  return {
    type: form.type,
    title: form.title || '未命名内容',
    slug: form.slug.trim() || undefined,
    summary: form.summary,
    contentMd: form.contentMd,
    status: form.status,
    visibility: form.visibility,
    featured: form.featured,
    coverUrl: form.coverUrl.trim(),
    projectUrl: form.projectUrl.trim(),
    repoUrl: form.repoUrl.trim(),
    fragmentKind: form.fragmentKind || (form.type === 'FRAGMENT' ? 'note' : undefined),
    tags: tags.value,
    primaryTag: primaryTag.value || tags.value[0] || null,
    lockVersion: lockVersion.value,
    saveSnapshot: snapshot,
  };
}

async function save(opts: { snapshot?: boolean; silent?: boolean } = {}): Promise<boolean> {
  if (loading.value || conflictOpen.value || authExpired.value) return false;
  if (saving.value) {
    queuedSave.value = true;
    return false;
  }
  if (saveTimer) clearTimeout(saveTimer);
  const attemptSerialized = serializePersisted();
  if (!opts.snapshot && attemptSerialized === savedSerialized.value) return true;

  saving.value = true;
  saveError.value = '';
  try {
    const updated = await apiPut<EntryDetail>(
      `/admin/entries/${props.entryId}`,
      buildPayload(opts.snapshot === true),
    );
    lockVersion.value = updated.lockVersion;
    form.publishedAt = updated.publishedAt;
    savedSerialized.value = attemptSerialized;
    const now = new Date();
    lastSavedAt.value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    emit('saved', { ...updated, contentMd: form.contentMd });
    refreshStats();
    if (opts.snapshot) await loadRevisions();
    return true;
  } catch (e) {
    const err = e as ApiClientError;
    if (err.code === 'VERSION_CONFLICT') {
      conflictOpen.value = true;
      autoSavePaused.value = true;
    } else if (err.status === 401 || authExpired.value) {
      // Handled by the non-destructive re-login modal; keep local content intact.
      saveError.value = '';
    } else {
      saveError.value = err.message || '保存失败';
      if (!opts.silent) show(saveError.value, 'error');
    }
    return false;
  } finally {
    saving.value = false;
    if (queuedSave.value) {
      queuedSave.value = false;
      if (dirty.value && !conflictOpen.value && !saveError.value && !authExpired.value)
        scheduleAutoSave();
    }
  }
}

async function manualSave(snapshot = true): Promise<boolean> {
  if (authExpired.value) return false;
  const ok = await save({ snapshot, silent: false });
  if (ok) show(snapshot ? '已保存并记录版本快照' : '已保存');
  return ok;
}

async function flushSave(): Promise<boolean> {
  for (let i = 0; i < 5; i++) {
    if (!dirty.value) return true;
    if (conflictOpen.value || authExpired.value) return false;
    const ok = await save({ snapshot: false, silent: true });
    if (!ok) {
      if (saving.value) {
        await new Promise((r) => setTimeout(r, 200));
        continue;
      }
      return false;
    }
  }
  return !dirty.value;
}

async function publishNow() {
  form.status = 'PUBLISHED' as EntryStatus;
  const ok = await save({ snapshot: true, silent: false });
  if (ok) show('已发布上线');
}

async function overwriteWithLocal(serverLockVersion: number) {
  lockVersion.value = serverLockVersion;
  conflictOpen.value = false;
  autoSavePaused.value = false;
  saveError.value = '';
  const ok = await save({ snapshot: true, silent: false });
  if (ok) show('已用你的本地内容覆盖并保存快照');
}

async function takeServerVersion(server: EntryDetail) {
  conflictOpen.value = false;
  autoSavePaused.value = false;
  saveError.value = '';
  applyDetail(server);
  await loadRevisions();
  show('已载入服务端最新版本', 'info');
}

async function openPreview() {
  try {
    const res = await apiGet<PreviewTokenResponse>(`/admin/entries/${props.entryId}/preview-token`);
    window.open(res.previewUrl, '_blank', 'noopener,noreferrer');
  } catch (e) {
    if ((e as ApiClientError).status !== 401) show((e as Error).message, 'error');
  }
}

async function confirmTrash() {
  if (!window.confirm(`确定把「${form.title || '未命名内容'}」移入回收站？可在回收站恢复。`))
    return;
  try {
    await apiDelete(`/admin/entries/${props.entryId}`);
    savedSerialized.value = serializePersisted();
    show('已移入回收站', 'info');
    refreshStats();
    emit('deleted', props.entryId);
  } catch (e) {
    if ((e as ApiClientError).status !== 401) show((e as Error).message, 'error');
  }
}

function toggleSettings() {
  settingsOpen.value = !settingsOpen.value;
  if (settingsOpen.value) loadRevisions();
}

function openRevision(rev: RevisionSummary) {
  activeRevision.value = rev;
  revModalOpen.value = true;
}

async function restoreRevision(revId: number) {
  if (
    !window.confirm('回滚到此版本？当前未保存的修改会先尝试保存为快照，回滚后旧状态仍可再次恢复。')
  )
    return;
  restoring.value = true;
  try {
    if (dirty.value) await flushSave();
    const detail = await apiPost<EntryDetail>(
      `/admin/entries/${props.entryId}/revisions/${revId}/restore`,
      {
        lockVersion: lockVersion.value,
      },
    );
    applyDetail(detail);
    revModalOpen.value = false;
    await loadRevisions();
    emit('saved', detail);
    refreshStats();
    show('已恢复到所选历史版本');
  } catch (e) {
    if ((e as ApiClientError).status !== 401) show((e as Error).message, 'error');
  } finally {
    restoring.value = false;
  }
}

function onGlobalKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    manualSave(true);
  }
}

function onBeforeUnload(e: BeforeUnloadEvent) {
  if (dirty.value && !loading.value) {
    e.preventDefault();
    e.returnValue = '';
  }
}

onBeforeRouteLeave(async () => {
  if (loading.value || !dirty.value) return true;
  const flushed = await flushSave();
  if (flushed) return true;
  return window.confirm('当前还有未能自动保存的修改，确定离开吗？（未保存内容将丢失）');
});

onMounted(() => {
  load();
  window.addEventListener('keydown', onGlobalKeydown);
  window.addEventListener('beforeunload', onBeforeUnload);
});

onBeforeUnmount(() => {
  if (saveTimer) clearTimeout(saveTimer);
  window.removeEventListener('keydown', onGlobalKeydown);
  window.removeEventListener('beforeunload', onBeforeUnload);
});

defineExpose({ flushSave, isDirty: () => dirty.value });
</script>

<style scoped>
.mode-tab {
  background: transparent;
  color: var(--muted);
}
.mode-tab-active {
  background: var(--card-bg);
  color: var(--ink);
  box-shadow: 0 1px 3px rgba(24, 18, 44, 0.08);
}
.title-input:focus {
  outline: none;
}
.settings-drawer-absolute {
  height: 100%;
}
</style>
