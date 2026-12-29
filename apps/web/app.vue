<template>
  <div class="site-root">
    <a href="#main-content" class="skip-link">跳到主要内容</a>
    <AppHeader />
    <main id="main-content">
      <NuxtPage :transition="{ name: 'page', mode: 'out-in' }" />
    </main>
    <AppFooter />
  </div>
</template>

<script setup lang="ts">
useSiteSeo({ title: 'Steph' });
</script>
