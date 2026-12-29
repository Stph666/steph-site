<template>
  <div class="flex h-screen w-full overflow-hidden">
    <AppSidebar />
    <main class="flex-1 min-w-0 h-full overflow-hidden bg-white">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import AppSidebar from '@/components/AppSidebar.vue';
import { useStats } from '@/stores/session';

const { refreshStats } = useStats();
onMounted(() => {
  refreshStats();
});
</script>
