<template>
  <header class="site-header" :class="{ 'menu-open': menuOpen }">
    <div class="header-capsule">
      <NuxtLink to="/" class="brand weight-hover" aria-label="Steph 首页" @click="menuOpen = false">
        <span class="brand-dot" aria-hidden="true" />{{ settings.siteName || 'Steph' }}
      </NuxtLink>

      <nav class="desktop-nav" aria-label="主导航">
        <NuxtLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav-link weight-hover"
          :class="{ on: isActive(item) }"
        >
          {{ item.label }}
        </NuxtLink>
      </nav>

      <div class="header-actions">
        <button
          type="button"
          class="icon-btn"
          :aria-label="isDark ? '切换到浅色模式' : '切换到深色模式'"
          :title="isDark ? '切换浅色' : '切换深色'"
          @click="toggleTheme"
        >
          <svg
            v-if="isDark"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <circle cx="12" cy="12" r="4" />
            <path
              d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
            />
          </svg>
          <svg
            v-else
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
          </svg>
        </button>
        <a
          v-if="settings.githubUrl"
          :href="settings.githubUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="gh-pill"
          >GitHub ↗</a
        >
        <button
          type="button"
          class="menu-toggle"
          aria-label="打开导航菜单"
          :aria-expanded="menuOpen"
          aria-controls="mobile-nav"
          @click="menuOpen = !menuOpen"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <path v-if="!menuOpen" d="M4 7h16M4 12h16M4 17h16" />
            <path v-else d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>

    <nav v-if="menuOpen" id="mobile-nav" class="mobile-nav" aria-label="移动端导航">
      <NuxtLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="mobile-link"
        :class="{ on: isActive(item) }"
        @click="menuOpen = false"
      >
        {{ item.label }}
      </NuxtLink>
    </nav>
  </header>
</template>

<script setup lang="ts">
const route = useRoute();
const { settings } = useSiteSettings();
const session = useSession();
const menuOpen = ref(false);
const isDark = ref(false);

const navItems = computed(() => {
  const items = [
    { to: '/', label: '首页', exact: true },
    { to: '/blog', label: '技术博客' },
    { to: '/projects', label: '项目作品' },
    { to: '/fragments', label: '个人随笔' },
    { to: '/about', label: '关于' },
  ];
  if (session.user.value) items.push({ to: '/admin', label: '写作台' });
  return items;
});

function isActive(item: { to: string; exact?: boolean }) {
  if (item.exact) return route.path === item.to;
  return route.path === item.to || route.path.startsWith(item.to + '/');
}

function syncTheme() {
  if (!import.meta.client) return;
  isDark.value = document.documentElement.dataset.theme === 'dark';
}

function toggleTheme() {
  if (!import.meta.client) return;
  const next = isDark.value ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('steph-theme', next);
  } catch {
    // Ignore storage quota/private mode errors
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', next === 'dark' ? '#121116' : '#ffffff');
  isDark.value = next === 'dark';
}

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false;
  },
);

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') menuOpen.value = false;
}

onMounted(() => {
  syncTheme();
  window.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
});
</script>

<style scoped>
.site-header {
  max-width: 1120px;
  margin: 14px auto 0;
  padding: 0 24px;
  position: sticky;
  top: 12px;
  z-index: 50;
}
.header-capsule {
  background: var(--nav-bg);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border);
  border-radius: 999px;
  min-height: 60px;
  padding: 8px 12px 8px 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  box-shadow: 0 4px 24px rgba(30, 22, 50, 0.05);
}
.brand {
  font-weight: 800;
  font-size: 19px;
  letter-spacing: -0.02em;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.brand-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #7a40ed;
}
.desktop-nav {
  display: flex;
  align-items: center;
  gap: 24px;
  font-size: 14px;
}
.nav-link {
  color: var(--muted);
  padding: 6px 2px;
}
.nav-link.on {
  color: var(--ink);
  font-weight: 700;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.gh-pill {
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  padding: 6px 13px;
  font-size: 12.5px;
  font-weight: 650;
  background: var(--card-bg);
  transition: transform 0.16s ease;
}
.gh-pill:hover {
  transform: translateY(-1px);
}
.icon-btn,
.menu-toggle {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid var(--border);
  background: var(--card-bg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    transform 0.16s ease;
}
.icon-btn:hover,
.menu-toggle:hover {
  background: var(--surface-strong);
}
.menu-toggle {
  display: none;
}
.mobile-nav {
  margin-top: 8px;
  background: var(--card-bg);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  box-shadow: var(--shadow-soft);
}
.mobile-link {
  padding: 11px 14px;
  border-radius: 12px;
  font-size: 14.5px;
  color: var(--muted);
}
.mobile-link.on {
  color: var(--ink);
  font-weight: 700;
  background: var(--accent-soft);
}

@media (max-width: 860px) {
  .desktop-nav {
    display: none;
  }
  .menu-toggle {
    display: inline-flex;
  }
  .gh-pill {
    display: none;
  }
  .site-header {
    padding: 0 16px;
  }
  .header-capsule {
    padding-left: 18px;
    gap: 10px;
  }
}
</style>
