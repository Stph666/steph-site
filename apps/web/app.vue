<template>
  <div class="site-root" :class="{ 'no-fixed-header': isAuthRoute }">
    <a href="#main-content" class="skip-link">跳到主要内容</a>
    <AppHeader />
    <main id="main-content" tabindex="-1">
      <NuxtPage :transition="{ name: 'page', mode: 'out-in' }" />
    </main>
    <AppFooter v-if="!hideFooter" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import interTightFontUrl from '@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2?url';
import { onUnauthorized } from '~/admin/api/client';
import { useSession } from '~/admin/stores/session';

useHead({
  link: [
    {
      rel: 'preload',
      as: 'font',
      type: 'font/woff2',
      href: interTightFontUrl,
      crossorigin: '',
    },
  ],
});

useScrollReveal();

const route = useRoute();
const session = useSession();

const isAuthRoute = computed(() => route.path.startsWith('/admin') || route.path === '/login');

// Resolved during SSR with the incoming session cookie; serialized via useState so
// hydration keeps the exact same nav and never flashes the guest view.
await session.fetchMe();

const hideFooter = computed(() => route.path.startsWith('/admin') && Boolean(session.user.value));

let stopUnauthorized: (() => void) | null = null;
onMounted(() => {
  stopUnauthorized = onUnauthorized(() => {
    if (session.user.value) session.authExpired.value = true;
  });
});

onBeforeUnmount(() => {
  stopUnauthorized?.();
});

useSiteSeo({ title: 'Steph' });
</script>
