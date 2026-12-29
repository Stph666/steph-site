<template>
  <div class="min-h-screen w-full flex items-center justify-center bg-[#f8f8fa] px-4">
    <div class="w-full max-w-[390px] rounded-2xl border border-[#eceaf2] bg-white p-8 shadow-[0_12px_40px_rgba(24,22,34,0.05)]">
      <div class="flex items-center gap-2.5 mb-6">
        <span class="w-8 h-8 rounded-lg bg-[#b593ff] inline-block" aria-hidden="true"></span>
        <div>
          <h1 class="m-0 text-[19px] font-extrabold tracking-tight">Steph Admin</h1>
          <p class="m-0 text-[12px] text-[#8a8498]">登录管理你的内容、项目与随笔</p>
        </div>
      </div>

      <form class="space-y-4" @submit.prevent="submit">
        <div>
          <label class="label" for="username">用户名</label>
          <input id="username" v-model="username" class="input py-2.5" type="text" autocomplete="username" required maxlength="64" />
        </div>
        <div>
          <label class="label" for="password">密码</label>
          <input id="password" v-model="password" class="input py-2.5" type="password" autocomplete="current-password" required maxlength="128" />
        </div>

        <div v-if="errorMsg" class="rounded-lg bg-[#fef3f2] border border-[#fbd5d2] px-3 py-2.5 text-[12.5px] text-[#b42318]" role="alert">
          {{ errorMsg }}
        </div>

        <button type="submit" class="btn-primary w-full py-2.5 text-[14px] mt-2" :disabled="submitting">
          {{ submitting ? '正在登录…' : '登录' }}
        </button>
      </form>

      <p class="mt-6 mb-0 text-[11.5px] leading-relaxed text-[#9690a4] border-t border-[#f2f0f6] pt-4">
        首次启动时按本地 <code class="font-mono">.env</code> 中的 <code class="font-mono">ADMIN_INITIAL_USERNAME</code> 与
        <code class="font-mono">ADMIN_INITIAL_PASSWORD</code> 自动创建账号；修改密码后请使用新密码。
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ensureCsrf, ApiClientError } from '@/api/client';
import { useSession, useStats } from '@/stores/session';

const route = useRoute();
const router = useRouter();
const { login } = useSession();
const { refreshStats } = useStats();

const username = ref('');
const password = ref('');
const submitting = ref(false);
const errorMsg = ref('');

onMounted(() => {
  ensureCsrf().catch(() => undefined);
});

async function submit() {
  if (submitting.value) return;
  submitting.value = true;
  errorMsg.value = '';
  try {
    await login(username.value.trim(), password.value);
    await refreshStats();
    const target = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/entries';
    router.replace(target);
  } catch (err) {
    errorMsg.value = err instanceof ApiClientError ? err.message : '登录失败，请稍后重试';
  } finally {
    submitting.value = false;
  }
}
</script>
