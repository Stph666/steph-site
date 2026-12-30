<template>
  <div class="login-card w-full rounded-2xl border p-8" :style="{ maxWidth: '380px' }">
    <h1 class="m-0 text-[22px] font-extrabold tracking-tight text-[var(--ink)]">{{ title }}</h1>

    <form class="mt-6 space-y-4" @submit.prevent="submit">
      <div>
        <label class="label" for="username">用户名</label>
        <input
          id="username"
          v-model="username"
          class="input"
          type="text"
          autocomplete="username"
          required
          maxlength="64"
          placeholder="用户名"
        />
      </div>
      <div>
        <label class="label" for="password">密码</label>
        <input
          id="password"
          v-model="password"
          class="input"
          type="password"
          autocomplete="current-password"
          required
          maxlength="128"
          placeholder="密码"
        />
      </div>

      <div
        v-if="errorMsg"
        class="rounded-lg bg-[#fef3f2] border border-[#fbd5d2] px-3 py-2.5 text-[12.5px] text-[#b42318]"
        role="alert"
      >
        {{ errorMsg }}
      </div>

      <button
        type="submit"
        class="btn-primary w-full py-2.5 text-[14px] mt-2"
        :disabled="submitting"
      >
        {{ submitting ? '正在登录…' : '登录' }}
      </button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ensureCsrf, ApiClientError } from '~/admin/api/client';
import { useSession, useStats } from '~/admin/stores/session';
import type { UserView } from '~/admin/types';

withDefaults(defineProps<{ title?: string }>(), { title: '登录' });
const emit = defineEmits<{ success: [UserView] }>();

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
    const me = await login(username.value.trim(), password.value);
    password.value = '';
    // Emit before any further await so a parent v-if branch switch (triggered by login)
    // can never unmount this card and silently drop the success event.
    emit('success', me);
    await refreshStats();
  } catch (err) {
    errorMsg.value = err instanceof ApiClientError ? err.message : '登录失败，请稍后重试';
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.login-card {
  background: var(--card-bg);
  border-color: var(--border);
  box-shadow: var(--shadow-soft);
}
</style>
