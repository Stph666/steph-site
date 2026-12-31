<template>
  <header
    ref="rootRef"
    class="site-header"
    :class="{
      'menu-open': menuOpen,
      'is-scrolled': scrolled,
      'is-minimized': minimized,
      'has-submenu': Boolean(activeMenu),
      'any-link-hovered': Boolean(hoveredKey),
    }"
  >
    <div
      class="header-backdrop"
      :class="{ show: Boolean(activeMenu) || menuOpen }"
      @click="closeAll"
    />

    <div class="header-frame">
      <div class="header-inner">
        <!-- Morphing background plate (Jitter .mainNavBg equivalent) -->
        <div class="main-nav-bg" aria-hidden="true" />

        <div class="header-bar">
          <div class="hb-left">
            <NuxtLink to="/" class="brand" aria-label="Steph 首页" @click="closeAll">
              <span class="brand-mark" aria-hidden="true" />
              <span class="brand-word">{{ settings.siteName || 'Steph' }}</span>
            </NuxtLink>

            <nav ref="navRef" class="desktop-nav" aria-label="主导航" @mouseleave="onNavLeave">
              <span class="nav-indicator" :style="indicatorStyle" aria-hidden="true" />
              <div
                v-for="item in navItems"
                :key="item.to"
                class="nav-link-wrap"
                :class="{
                  'is-hovered': hoveredKey === item.to,
                  'is-current': isActive(item),
                }"
                @mouseenter="onItemEnter(item, $event)"
                @focusin="onItemEnter(item, $event)"
              >
                <NuxtLink
                  :to="item.to"
                  class="nav-link"
                  :class="{ on: isActive(item) }"
                  :aria-haspopup="item.menuKey ? 'true' : undefined"
                  :aria-expanded="item.menuKey ? activeMenu === item.menuKey : undefined"
                  @click="closeAll"
                  >{{ item.label }}</NuxtLink
                >
              </div>
            </nav>
          </div>

          <div class="header-actions">
            <button
              type="button"
              class="icon-btn theme-btn"
              :aria-label="isDark ? '切换到浅色模式' : '切换到深色模式'"
              :title="isDark ? '切换浅色' : '切换深色'"
              @click="toggleTheme"
            >
              <svg
                v-if="isDark"
                width="17"
                height="17"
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
                width="17"
                height="17"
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
              >GitHub</a
            >
            <NuxtLink
              v-if="session.user.value"
              to="/admin"
              class="mini-cta violet"
              @click="closeAll"
              >写作台</NuxtLink
            >
            <NuxtLink v-else to="/about" class="mini-cta dark" @click="closeAll">关于我</NuxtLink>

            <button
              type="button"
              class="burger-btn menu-toggle"
              aria-label="打开导航菜单"
              :aria-expanded="menuOpen"
              aria-controls="mobile-nav"
              @click="toggleBurger"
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

        <!-- Mega menu collapsible area (grid 0fr -> 1fr smooth height morph) -->
        <div class="mega-collapse" @mouseenter="cancelClose" @mouseleave="scheduleClose">
          <div class="mega-collapse-inner">
            <div
              v-if="displayedMenu"
              class="mega-panel"
              data-testid="nav-mega-menu"
              role="region"
              aria-label="导航下拉面板"
            >
              <!-- Left cards -->
              <div class="mega-cards">
                <div
                  v-for="(card, i) in currentCards"
                  :key="card.title"
                  class="mega-card"
                  :style="{ transitionDelay: panelReady ? `${50 + i * 75}ms` : '0ms' }"
                  :class="{ ready: panelReady }"
                >
                  <NuxtLink
                    :to="card.to"
                    class="mega-card-inner"
                    :style="{
                      '--card-bg': card.bg,
                      '--card-fg': card.fg,
                      '--card-link': card.linkColor,
                    }"
                    @click="closeAll"
                  >
                    <div class="mega-art" aria-hidden="true">
                      <!-- Card 0: scanning target window -->
                      <svg v-if="i === 0" viewBox="0 0 120 120" class="art-svg float-slow">
                        <rect x="24" y="26" width="72" height="56" rx="8" fill="#ffffff" />
                        <rect
                          x="32"
                          y="35"
                          width="56"
                          height="6"
                          rx="3"
                          fill="#00b2ff"
                          opacity=".25"
                        />
                        <rect
                          x="32"
                          y="48"
                          width="36"
                          height="6"
                          rx="3"
                          fill="#00b2ff"
                          opacity=".45"
                        />
                        <rect
                          x="32"
                          y="61"
                          width="44"
                          height="6"
                          rx="3"
                          fill="#00b2ff"
                          opacity=".3"
                        />
                        <rect
                          x="48"
                          y="42"
                          width="34"
                          height="24"
                          rx="3"
                          fill="none"
                          stroke="#19171c"
                          stroke-width="2.5"
                          class="pulse-box"
                        />
                      </svg>
                      <!-- Card 1: node graph -->
                      <svg v-else-if="i === 1" viewBox="0 0 120 120" class="art-svg float-slower">
                        <circle cx="60" cy="42" r="18" fill="#ffffff" />
                        <circle cx="34" cy="84" r="13" fill="#ffffff" opacity=".92" />
                        <circle cx="88" cy="80" r="15" fill="#f5ff63" />
                        <path
                          d="M50 57L38 73M70 56L82 68M47 82L73 81"
                          stroke="#ffffff"
                          stroke-width="3"
                          stroke-linecap="round"
                        />
                      </svg>
                      <!-- Card 2: road lanes -->
                      <svg v-else-if="i === 2" viewBox="0 0 120 120" class="art-svg">
                        <rect x="18" y="22" width="84" height="72" rx="14" fill="#e7e4ee" />
                        <path d="M46 94L53 22M74 94L67 22" stroke="#ffffff" stroke-width="4" />
                        <path
                          d="M60 92V26"
                          stroke="#7a40ed"
                          stroke-width="3"
                          stroke-dasharray="7 6"
                          class="dash-move"
                        />
                        <rect x="51" y="58" width="18" height="30" rx="6" fill="#19171c" />
                      </svg>
                      <!-- Card 3: layered UI -->
                      <svg v-else viewBox="0 0 120 120" class="art-svg float-slow">
                        <rect x="26" y="24" width="56" height="68" rx="10" fill="#ded9ec" />
                        <rect
                          x="38"
                          y="34"
                          width="56"
                          height="64"
                          rx="10"
                          fill="#ffffff"
                          stroke="#d7d2e3"
                        />
                        <rect x="48" y="46" width="36" height="8" rx="4" fill="#7a40ed" />
                        <rect x="48" y="61" width="26" height="6" rx="3" fill="#d8d3e4" />
                        <rect x="48" y="74" width="30" height="12" rx="6" fill="#b593ff" />
                      </svg>
                    </div>
                    <div class="mega-card-holder">
                      <h3 class="mega-subtitle">{{ card.title }}</h3>
                      <p class="mega-desc">{{ card.desc }}</p>
                      <span class="sublink">{{ card.linkText }}</span>
                    </div>
                  </NuxtLink>
                </div>
              </div>

              <!-- Right latest column -->
              <div class="mega-side">
                <div
                  class="mega-side-head mega-text-item"
                  :style="{ transitionDelay: panelReady ? '325ms' : '0ms' }"
                  :class="{ ready: panelReady }"
                >
                  {{
                    activeMenu === 'blog' || displayedMenu === 'blog'
                      ? "What's new · 最新文章"
                      : 'Featured · 最新项目'
                  }}
                </div>
                <ul class="mega-latest-list">
                  <li
                    v-for="(entry, i) in currentLatest"
                    :key="entry.id"
                    class="mega-text-item"
                    :style="{ transitionDelay: panelReady ? `${400 + i * 75}ms` : '0ms' }"
                    :class="{ ready: panelReady }"
                  >
                    <NuxtLink :to="entryHref(entry)" class="latest-link" @click="closeAll">
                      <span class="latest-title">{{ entry.title }}</span>
                      <span class="latest-date">{{
                        formatDate(entry.publishedAt || entry.updatedAt).slice(5)
                      }}</span>
                    </NuxtLink>
                  </li>
                  <li
                    v-if="!currentLatest.length"
                    class="latest-empty mega-text-item"
                    :style="{ transitionDelay: panelReady ? '400ms' : '0ms' }"
                    :class="{ ready: panelReady }"
                  >
                    内容正在整理中，欢迎先进来看看。
                  </li>
                </ul>
                <div class="mega-footer">
                  <NuxtLink
                    :to="displayedMenu === 'blog' ? '/blog' : '/projects'"
                    class="mega-all-pill"
                    :class="{ ready: panelReady }"
                    @click="closeAll"
                  >
                    <span class="sublink">{{
                      displayedMenu === 'blog' ? '进入技术博客' : '查看全部项目'
                    }}</span>
                  </NuxtLink>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Jitter minimized top-right floating capsule group -->
      <div class="mini-float" :class="{ show: minimized && !menuOpen }" aria-label="悬浮快捷导航">
        <NuxtLink to="/projects" class="mini-float-link" @click="closeAll">项目</NuxtLink>
        <NuxtLink v-if="session.user.value" to="/admin" class="mini-float-pill" @click="closeAll"
          >写作台</NuxtLink
        >
        <a
          v-else-if="settings.githubUrl"
          :href="settings.githubUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="mini-float-pill"
          >GitHub</a
        >
        <button
          type="button"
          class="mini-float-burger"
          aria-label="打开快捷菜单"
          :aria-expanded="menuOpen"
          aria-controls="mobile-nav"
          @click="toggleBurger"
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
            <path d="M5 7h14M5 12h14M5 17h14" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Burger dropdown (mobile full menu + minimized compact menu) -->
    <Transition name="burger-pop">
      <div v-if="menuOpen" id="mobile-nav" class="burger-panel" role="dialog" aria-label="菜单">
        <nav class="burger-links" aria-label="全部导航">
          <NuxtLink
            v-for="(item, idx) in navItems"
            :key="item.to"
            :to="item.to"
            class="burger-link"
            :class="{ on: isActive(item) }"
            :style="{ transitionDelay: `${40 + idx * 45}ms` }"
            @click="closeAll"
          >
            <span class="bl-label">{{ item.label }}</span>
            <span class="bl-arrow">→</span>
          </NuxtLink>
        </nav>
        <div class="burger-foot">
          <button type="button" class="burger-theme-row" @click="toggleTheme">
            <span>{{ isDark ? '切换浅色外观' : '切换深色外观' }}</span>
            <span class="bt-dot" />
          </button>
          <a
            v-if="settings.githubUrl"
            :href="settings.githubUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="burger-gh"
            >GitHub ↗</a
          >
        </div>
      </div>
    </Transition>
  </header>
</template>

<script setup lang="ts">
import type { EntrySummary, PageResult } from '~/composables/useSiteData';

interface NavItem {
  to: string;
  label: string;
  exact?: boolean;
  menuKey?: 'projects' | 'blog';
}

interface MegaCard {
  title: string;
  desc: string;
  to: string;
  bg: string;
  fg: string;
  linkColor: string;
  linkText: string;
}

const route = useRoute();
const { settings } = useSiteSettings();
const session = useSession();

const rootRef = ref<HTMLElement | null>(null);
const navRef = ref<HTMLElement | null>(null);
const menuOpen = ref(false);
const activeMenu = ref<'projects' | 'blog' | null>(null);
const displayedMenu = ref<'projects' | 'blog' | null>(null);
const panelReady = ref(false);
const hoveredKey = ref<string | null>(null);
const isDark = ref(false);
const scrolled = ref(false);
const minimized = ref(false);

const indicatorStyle = ref<Record<string, string>>({
  opacity: '0',
  transform: 'translate3d(0,0,0)',
  width: '0px',
});

const latestProjects = ref<EntrySummary[]>([]);
const latestPosts = ref<EntrySummary[]>([]);

let closeTimer: ReturnType<typeof setTimeout> | null = null;
let clearDisplayTimer: ReturnType<typeof setTimeout> | null = null;
let lastScrollY = 0;

const navItems = computed<NavItem[]>(() => {
  const items: NavItem[] = [
    { to: '/projects', label: '项目', menuKey: 'projects' },
    { to: '/blog', label: '博客', menuKey: 'blog' },
    { to: '/fragments', label: '随笔' },
    { to: '/about', label: '关于' },
  ];
  if (session.user.value) items.push({ to: '/admin', label: '写作台' });
  return items;
});

const projectCards: MegaCard[] = [
  {
    title: '视觉检测',
    desc: '图像识别与工业缺陷检测',
    to: '/projects',
    bg: '#00b2ff',
    fg: '#ffffff',
    linkColor: '#ffffff',
    linkText: '探索方向',
  },
  {
    title: 'AI\u00A0智能体',
    desc: 'RAG 检索、知识库与 Agent',
    to: '/projects',
    bg: '#a981ff',
    fg: '#ffffff',
    linkColor: '#ffffff',
    linkText: '探索方向',
  },
  {
    title: '自动驾驶',
    desc: 'Carla 仿真与控制实验',
    to: '/projects',
    bg: '#f2f1f3',
    fg: '#19171c',
    linkColor: '#7a40ed',
    linkText: '探索方向',
  },
  {
    title: '全栈应用',
    desc: 'Nuxt、Spring 与工具链实践',
    to: '/projects',
    bg: '#f2f1f3',
    fg: '#19171c',
    linkColor: '#00a1f0',
    linkText: '探索方向',
  },
];

const blogCards: MegaCard[] = [
  {
    title: 'AI\u00A0工程',
    desc: '模型训练、部署与效果调优',
    to: '/blog',
    bg: '#00b2ff',
    fg: '#ffffff',
    linkColor: '#ffffff',
    linkText: '阅读文章',
  },
  {
    title: '代码架构',
    desc: '前后端设计、类型与重构',
    to: '/blog',
    bg: '#a981ff',
    fg: '#ffffff',
    linkColor: '#ffffff',
    linkText: '阅读文章',
  },
  {
    title: '踩坑排障',
    desc: '真实问题的原因和解决路径',
    to: '/blog',
    bg: '#f2f1f3',
    fg: '#19171c',
    linkColor: '#7a40ed',
    linkText: '阅读文章',
  },
  {
    title: '学习复盘',
    desc: '专业课和知识体系的沉淀',
    to: '/blog',
    bg: '#f2f1f3',
    fg: '#19171c',
    linkColor: '#00a1f0',
    linkText: '阅读文章',
  },
];

const currentCards = computed<MegaCard[]>(() =>
  displayedMenu.value === 'blog' ? blogCards : projectCards,
);
const currentLatest = computed<EntrySummary[]>(() =>
  displayedMenu.value === 'blog' ? latestPosts.value : latestProjects.value,
);

function isActive(item: { to: string; exact?: boolean }) {
  if (item.exact) return route.path === item.to;
  if (item.to === '/') return route.path === '/';
  return route.path === item.to || route.path.startsWith(item.to + '/');
}

function updateIndicator(targetKey?: string | null) {
  if (!import.meta.client || !navRef.value) return;
  const key = targetKey !== undefined ? targetKey : hoveredKey.value;
  if (!key) {
    indicatorStyle.value = { ...indicatorStyle.value, opacity: '0' };
    return;
  }
  const wraps = Array.from(navRef.value.querySelectorAll<HTMLElement>('.nav-link-wrap'));
  const idx = navItems.value.findIndex((i) => i.to === key);
  const el = idx >= 0 ? wraps[idx] : null;
  if (!el) {
    indicatorStyle.value = { ...indicatorStyle.value, opacity: '0' };
    return;
  }
  indicatorStyle.value = {
    opacity: '1',
    width: `${el.offsetWidth + 4}px`,
    transform: `translate3d(${el.offsetLeft - 2}px, 0, 0)`,
  };
}

function openSubmenu(key: 'projects' | 'blog') {
  cancelClose();
  if (clearDisplayTimer) {
    clearTimeout(clearDisplayTimer);
    clearDisplayTimer = null;
  }
  if (activeMenu.value === key) return;
  activeMenu.value = key;
  displayedMenu.value = key;
  panelReady.value = false;
  nextTick(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (activeMenu.value) panelReady.value = true;
      });
    });
  });
}

function onItemEnter(item: NavItem, e: Event) {
  hoveredKey.value = item.to;
  updateIndicator(item.to);
  if (item.menuKey) {
    openSubmenu(item.menuKey);
  } else if (activeMenu.value) {
    scheduleClose();
  }
  void e;
}

function onNavLeave() {
  hoveredKey.value = null;
  updateIndicator(null);
  if (activeMenu.value) scheduleClose();
}

function cancelClose() {
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
}

function scheduleClose() {
  cancelClose();
  closeTimer = setTimeout(() => {
    activeMenu.value = null;
    hoveredKey.value = null;
    updateIndicator(null);
    if (clearDisplayTimer) clearTimeout(clearDisplayTimer);
    clearDisplayTimer = setTimeout(() => {
      if (!activeMenu.value) displayedMenu.value = null;
    }, 420);
  }, 140);
}

function closeAll() {
  cancelClose();
  activeMenu.value = null;
  menuOpen.value = false;
  hoveredKey.value = null;
  updateIndicator(null);
  if (clearDisplayTimer) clearTimeout(clearDisplayTimer);
  clearDisplayTimer = setTimeout(() => {
    if (!activeMenu.value) displayedMenu.value = null;
  }, 420);
}

function toggleBurger() {
  menuOpen.value = !menuOpen.value;
  if (menuOpen.value) closeSubmenuOnly();
}

function closeSubmenuOnly() {
  cancelClose();
  activeMenu.value = null;
  if (clearDisplayTimer) clearTimeout(clearDisplayTimer);
  clearDisplayTimer = setTimeout(() => {
    if (!activeMenu.value) displayedMenu.value = null;
  }, 420);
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
    // ignore storage errors
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', next === 'dark' ? '#121116' : '#ffffff');
  isDark.value = next === 'dark';
}

watch(
  () => route.fullPath,
  () => {
    closeAll();
  },
);

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') closeAll();
}

function onScroll() {
  const y = window.scrollY || 0;
  scrolled.value = y > 12;
  if (y < 90) {
    minimized.value = false;
  } else if (y > 230 && y - lastScrollY > 3) {
    minimized.value = true;
    if (activeMenu.value) closeSubmenuOnly();
  } else if (y < lastScrollY - 8) {
    minimized.value = false;
  }
  lastScrollY = y;
}

let headerIntroStarted = false;
let headerIntroFallbackTimer: ReturnType<typeof setTimeout> | null = null;

function playHeaderIntro() {
  if (headerIntroStarted) return;
  headerIntroStarted = true;
  if (headerIntroFallbackTimer) {
    clearTimeout(headerIntroFallbackTimer);
    headerIntroFallbackTimer = null;
  }
  window.removeEventListener('hero:intro-start', playHeaderIntro);
  if (rootRef.value && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const { $gsap } = useNuxtApp();
    $gsap.fromTo(
      rootRef.value,
      { y: -96, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 1.05,
        delay: 0.04,
        ease: 'expo.out',
        clearProps: 'transform,opacity',
      },
    );
  }
}

onMounted(() => {
  syncTheme();
  onScroll();
  lastScrollY = window.scrollY || 0;
  window.addEventListener('keydown', onKeydown);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => updateIndicator());

  fetchPublic<PageResult<EntrySummary>>('/entries', { type: 'PROJECT', page: 1, size: 3 })
    .then((r) => {
      latestProjects.value = r.list || [];
    })
    .catch(() => {});

  fetchPublic<PageResult<EntrySummary>>('/entries', { type: 'BLOG', page: 1, size: 3 })
    .then((r) => {
      latestPosts.value = r.list || [];
    })
    .catch(() => {});

  // Initial clean header slide-in (synchronized with hero Lottie frame 0 when hero-boot is active)
  if (rootRef.value && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (document.documentElement.classList.contains('hero-boot')) {
      window.addEventListener('hero:intro-start', playHeaderIntro, { once: true });
      headerIntroFallbackTimer = setTimeout(playHeaderIntro, 2500);
    } else {
      playHeaderIntro();
    }
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  window.removeEventListener('scroll', onScroll);
  window.removeEventListener('hero:intro-start', playHeaderIntro);
  if (headerIntroFallbackTimer) {
    clearTimeout(headerIntroFallbackTimer);
    headerIntroFallbackTimer = null;
  }
  if (closeTimer) clearTimeout(closeTimer);
  if (clearDisplayTimer) clearTimeout(clearDisplayTimer);
});
</script>

<style scoped src="../assets/css/header.css"></style>
