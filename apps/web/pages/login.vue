<template>
  <div class="admin-scope">
    <div class="login-wrap">
      <LoginCard @success="onSuccess" />
    </div>
    <ToastHost />
  </div>
</template>

<script setup lang="ts">
import '~/assets/css/admin.css';
import LoginCard from '~/admin/components/LoginCard.vue';
import ToastHost from '~/admin/components/ToastHost.vue';
import type { UserView } from '~/admin/types';

const route = useRoute();
const router = useRouter();
const session = useSession();

function safeTarget(): string {
  const r = typeof route.query.redirect === 'string' ? route.query.redirect : '';
  return r.startsWith('/') && !r.startsWith('//') && !r.startsWith('/login') ? r : '/admin';
}

onMounted(() => {
  if (session.user.value) router.replace(safeTarget());
});

function onSuccess(_user: UserView) {
  router.replace(safeTarget());
}

useSiteSeo({
  title: '登录',
  path: '/login',
  noindex: true,
});
</script>

<style scoped>
.login-wrap {
  min-height: calc(100dvh - 120px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 132px 20px 56px;
}
</style>
