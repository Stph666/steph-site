<template>
  <router-view />
  <ToastHost />
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { onUnauthorized } from '@/api/client';
import { useSession, useStats } from '@/stores/session';
import ToastHost from '@/components/ToastHost.vue';
import router from './router';

const { clearLocalSession } = useSession();
const { clearStats } = useStats();

onMounted(() => {
  onUnauthorized(() => {
    clearLocalSession();
    clearStats();
    if (router.currentRoute.value.name !== 'login') {
      router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } });
    }
  });
});
</script>
