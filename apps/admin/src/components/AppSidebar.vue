<template>
  <aside class="w-[212px] shrink-0 h-screen sticky top-0 bg-[#f8f8fa] border-r border-[#eceaf1] flex flex-col select-none">
    <div class="px-5 pt-5 pb-4 flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <span class="w-7 h-7 rounded-lg bg-[#b593ff] inline-block shadow-sm" aria-hidden="true"></span>
        <div>
          <p class="m-0 text-[15px] font-extrabold tracking-tight text-[#181622] leading-tight">Steph</p>
          <p class="m-0 text-[10px] uppercase tracking-[0.16em] text-[#8a8498] font-semibold">Admin</p>
        </div>
      </div>
      <a :href="siteUrl" target="_blank" rel="noopener noreferrer" title="打开前台网站" class="icon-btn w-7 h-7">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17L17 7M7 7h10v10"/></svg>
      </a>
    </div>

    <nav class="flex-1 overflow-y-auto px-3 space-y-5 pb-4" aria-label="后台主导航">
      <div>
        <p class="px-2.5 mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#9a95a6]">内容</p>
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
        <p class="px-2.5 mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#9a95a6]">管理</p>
        <RouterLink to="/tags" class="nav-item" active-class="active">
          <span>标签</span>
        </RouterLink>
        <RouterLink to="/media" class="nav-item" active-class="active">
          <span>媒体库</span>
        </RouterLink>
        <RouterLink to="/trash" class="nav-item" active-class="active">
          <span>回收站</span>
          <span v-if="counts?.trash" class="nav-badge">{{ counts.trash }}</span>
        </RouterLink>
        <RouterLink to="/settings" class="nav-item" active-class="active">
          <span>站点设置</span>
        </RouterLink>
        <RouterLink to="/account" class="nav-item" active-class="active">
          <span>账号安全</span>
        </RouterLink>
      </div>
    </nav>

    <div class="border-t border-[#eceaf1] px-4 py-3.5 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="w-8 h-8 rounded-full bg-[#ede6ff] text-[#6a32d8] text-[13px] font-bold flex items-center justify-center shrink-0">
          {{ initial }}
        </span>
        <div class="min-w-0">
          <p class="m-0 text-[13px] font-semibold truncate">{{ session.state.user?.username }}</p>
          <p class="m-0 text-[11px] text-[#8a8498]">管理员</p>
        </div>
      </div>
      <button type="button" class="icon-btn" title="退出登录" aria-label="退出登录" @click="onLogout">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSession, useStats } from '@/stores/session';
import { publicSiteUrl } from '@/utils/format';

const route = useRoute();
const router = useRouter();
const session = useSession();
const { statsState, clearStats } = useStats();
const counts = computed(() => statsState.counts);
const siteUrl = publicSiteUrl();
const initial = computed(() => (session.state.user?.username || 'S').slice(0, 1).toUpperCase());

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
  { label: '私密内容', query: { visibility: 'PRIVATE' }, count: () => counts.value?.privateCount ?? '…' },
];

function isContentActive(item: NavDef): boolean {
  if (route.name !== 'entries') return false;
  const curType = String(route.query.type || '');
  const curStatus = String(route.query.status || '');
  const curVis = String(route.query.visibility || '');
  return curType === (item.query.type || '') && curStatus === (item.query.status || '') && curVis === (item.query.visibility || '');
}

function goContent(item: NavDef) {
  router.push({ name: 'entries', query: item.query });
}

async function onLogout() {
  await session.logout();
  clearStats();
  router.replace({ name: 'login' });
}
</script>

<style scoped>
.nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  text-align: left;
  border-radius: 8px;
  padding: 7px 10px;
  font-size: 13px;
  font-weight: 500;
  color: #4e495c;
  text-decoration: none;
  cursor: pointer;
  border: none;
  background: transparent;
  transition: background 0.12s ease, color 0.12s ease;
  margin-bottom: 2px;
}
.nav-item:hover {
  background: #f0eff4;
  color: #181622;
}
.nav-item.active {
  background: #ede8fc;
  color: #6329cf;
  font-weight: 650;
}
.nav-badge {
  font-size: 11px;
  color: #928c9f;
  font-variant-numeric: tabular-nums;
}
.nav-item.active .nav-badge {
  color: #6329cf;
}
</style>
