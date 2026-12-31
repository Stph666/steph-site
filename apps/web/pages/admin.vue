<template>
  <div class="admin-scope admin-page-root">
    <template v-if="session.user.value">
      <div class="workbench-outer">
        <div class="workbench-shell" :class="{ 'sidebar-open': sidebarOpen }">
          <div v-if="sidebarOpen" class="sidebar-backdrop" @click="sidebarOpen = false" />
          <AdminSidebar class="workbench-sidebar" @navigate="sidebarOpen = false" />
          <div class="workbench-body">
            <div class="mobile-admin-bar">
              <button
                type="button"
                class="btn-ghost mobile-menu-btn"
                @click="sidebarOpen = !sidebarOpen"
              >
                ☰ 后台菜单
              </button>
              <NuxtLink to="/" class="mobile-home-link">返回门户</NuxtLink>
            </div>
            <main class="workbench-main" aria-label="写作台主区域">
              <NuxtPage />
            </main>
          </div>
        </div>
      </div>
    </template>

    <div v-else class="login-page-wrap">
      <LoginCard @success="onInlineLoginSuccess" />
    </div>

    <Teleport to="body">
      <div v-if="session.authExpired.value && session.user.value" class="admin-scope">
        <div class="session-modal-mask" role="dialog" aria-modal="true" aria-label="重新登录">
          <LoginCard title="重新登录" @success="onReauthSuccess" />
        </div>
      </div>
    </Teleport>

    <ToastHost />
  </div>
</template>

<script setup lang="ts">
import '~/assets/css/admin.css';
import AdminSidebar from '~/admin/components/AdminSidebar.vue';
import LoginCard from '~/admin/components/LoginCard.vue';
import ToastHost from '~/admin/components/ToastHost.vue';
import { useSession, useStats } from '~/admin/stores/session';
import type { UserView } from '~/admin/types';

const session = useSession();
const { refreshStats } = useStats();
const route = useRoute();
const sidebarOpen = ref(false);

watch(
  () => route.fullPath,
  () => {
    sidebarOpen.value = false;
  },
);

onMounted(() => {
  if (session.user.value) refreshStats();
});

function onInlineLoginSuccess(_user: UserView) {
  sidebarOpen.value = false;
}

function onReauthSuccess(_user: UserView) {
  session.authExpired.value = false;
  refreshStats();
}

useSiteSeo({
  title: '写作台',
  path: route.path,
  noindex: true,
});
</script>

<style scoped>
.admin-page-root {
  width: 100%;
}
.workbench-outer {
  max-width: 1320px;
  margin: 12px auto 0;
  padding: 104px 24px 18px;
}
.workbench-shell {
  display: flex;
  height: calc(100dvh - 114px);
  min-height: 540px;
  border: 1px solid var(--border);
  border-radius: 18px;
  overflow: hidden;
  background: var(--card-bg);
  box-shadow: var(--shadow-soft);
  position: relative;
}
.workbench-sidebar {
  height: 100%;
}
.workbench-body {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
}
.workbench-main {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: var(--card-bg);
}
.mobile-admin-bar {
  display: none;
}
.login-page-wrap {
  min-height: calc(100dvh - 120px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 132px 20px 56px;
}
.session-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 9000;
  background: rgba(20, 15, 36, 0.34);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
@media (max-width: 900px) {
  .workbench-outer {
    padding: 0 12px 10px;
  }
  .mobile-admin-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 10px;
    border-bottom: 1px solid var(--border);
    background: var(--card-bg);
    flex-shrink: 0;
  }
  .mobile-menu-btn {
    font-size: 12px;
    padding: 4px 10px;
  }
  .mobile-home-link {
    font-size: 12px;
    color: var(--soft);
    padding: 4px 8px;
  }
  .workbench-sidebar {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    z-index: 40;
    transform: translateX(-100%);
    transition: transform 0.2s ease;
    box-shadow: 12px 0 32px rgba(20, 14, 40, 0.12);
  }
  .sidebar-open .workbench-sidebar {
    transform: translateX(0);
  }
  .sidebar-backdrop {
    position: absolute;
    inset: 0;
    z-index: 30;
    background: rgba(18, 14, 30, 0.28);
  }
}
</style>
