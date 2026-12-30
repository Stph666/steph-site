<template>
  <aside
    class="w-[192px] shrink-0 h-full border-r border-[#eceaf2] bg-[#f8f8fa] flex flex-col select-none"
  >
    <nav class="flex-1 overflow-y-auto px-3 pt-4 space-y-5 pb-4" aria-label="后台主导航">
      <div>
        <p class="px-2.5 mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#9a95a6]">
          内容
        </p>
        <button
          v-for="item in contentNav"
          :key="item.label"
          type="button"
          class="nav-item"
          :class="{ active: isContentActive(item) }"
          @click="goContent(item)"
        >
          <span class="truncate">{{ item.label }}</span>
          <span class="nav-badge">{{ item.count() }}</span>
        </button>
      </div>

      <div>
        <p class="px-2.5 mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#9a95a6]">
          管理
        </p>
        <NuxtLink to="/admin/tags" class="nav-item" active-class="active">
          <span>标签</span>
        </NuxtLink>
        <NuxtLink to="/admin/media" class="nav-item" active-class="active">
          <span>媒体库</span>
        </NuxtLink>
        <NuxtLink to="/admin/trash" class="nav-item" active-class="active">
          <span>回收站</span>
          <span v-if="counts?.trash" class="nav-badge">{{ counts.trash }}</span>
        </NuxtLink>
        <NuxtLink to="/admin/settings" class="nav-item" active-class="active">
          <span>站点设置</span>
        </NuxtLink>
        <NuxtLink to="/admin/account" class="nav-item" active-class="active">
          <span>账号安全</span>
        </NuxtLink>
      </div>
    </nav>

    <div class="border-t border-[#eceaf2] px-4 py-3.5 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="avatar-badge">{{ initial }}</span>
        <div class="min-w-0">
          <p class="m-0 text-[13px] font-semibold truncate">{{ session.user.value?.username }}</p>
          <p class="m-0 text-[11px] text-[#8a8498]">管理员</p>
        </div>
      </div>
      <button
        type="button"
        class="icon-btn"
        title="退出登录并返回首页"
        aria-label="退出登录"
        @click="onLogout"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
        >
          <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
        </svg>
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useSession, useStats } from '~/admin/stores/session';

const emit = defineEmits<{ navigate: [] }>();

const route = useRoute();
const router = useRouter();
const session = useSession();
const { counts, clearStats } = useStats();
const initial = computed(() => (session.user.value?.username || 'S').slice(0, 1).toUpperCase());

interface NavDef {
  label: string;
  query: Record<string, string>;
  count: () => number | string;
}

const contentNav: NavDef[] = [
  { label: '全部内容', query: {}, count: () => counts.value?.all ?? '…' },
  { label: '技术博客', query: { type: 'BLOG' }, count: () => counts.value?.blog ?? '…' },
  { label: '项目作品', query: { type: 'PROJECT' }, count: () => counts.value?.project ?? '…' },
  { label: '个人随笔', query: { type: 'FRAGMENT' }, count: () => counts.value?.fragment ?? '…' },
  { label: '独立单页', query: { type: 'PAGE' }, count: () => counts.value?.page ?? '…' },
  { label: '草稿箱', query: { status: 'DRAFT' }, count: () => counts.value?.draft ?? '…' },
  {
    label: '私密内容',
    query: { visibility: 'PRIVATE' },
    count: () => counts.value?.privateCount ?? '…',
  },
];

function isContentActive(item: NavDef): boolean {
  if (route.path !== '/admin') return false;
  const curType = String(route.query.type || '');
  const curStatus = String(route.query.status || '');
  const curVis = String(route.query.visibility || '');
  return (
    curType === (item.query.type || '') &&
    curStatus === (item.query.status || '') &&
    curVis === (item.query.visibility || '')
  );
}

function goContent(item: NavDef) {
  router.push({ path: '/admin', query: item.query });
  emit('navigate');
}

async function onLogout() {
  await session.logout();
  clearStats();
  router.push('/');
}
</script>

<style scoped>
.nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  text-align: left;
  border-radius: 10px;
  padding: 7px 10px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--a-sub);
  text-decoration: none;
  cursor: pointer;
  border: none;
  background: transparent;
  transition:
    background 0.14s ease,
    color 0.14s ease;
  margin-bottom: 2px;
}
.nav-item:hover {
  background: var(--a-hover);
  color: var(--a-ink);
}
.nav-item.active {
  background: var(--accent-soft);
  color: var(--accent-deep);
  font-weight: 650;
}
.nav-badge {
  font-size: 11px;
  color: var(--soft);
  font-variant-numeric: tabular-nums;
}
.nav-item.active .nav-badge {
  color: var(--accent-deep);
}
.avatar-badge {
  width: 30px;
  height: 30px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-deep);
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
</style>
