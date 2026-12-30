<template>
  <div class="h-full overflow-y-auto p-5 sm:p-8 max-w-[520px]">
    <header class="mb-6">
      <h1 class="m-0 text-[22px] font-extrabold tracking-tight">账号安全</h1>
      <p class="mt-1.5 mb-0 text-[13px] text-[#8a8498]">
        修改密码后当前登录会话会立即注销，需要用新密码重新登录。
      </p>
    </header>

    <form
      class="bg-white border border-[#eceaf2] rounded-2xl p-6 space-y-4"
      @submit.prevent="submit"
    >
      <div>
        <label class="label" for="old-pw">当前密码</label>
        <input
          id="old-pw"
          v-model="oldPassword"
          type="password"
          class="input py-2.5"
          autocomplete="current-password"
          required
        />
      </div>
      <div>
        <label class="label" for="new-pw">新密码（至少 10 位）</label>
        <input
          id="new-pw"
          v-model="newPassword"
          type="password"
          class="input py-2.5"
          autocomplete="new-password"
          minlength="10"
          maxlength="128"
          required
        />
      </div>
      <div>
        <label class="label" for="confirm-pw">确认新密码</label>
        <input
          id="confirm-pw"
          v-model="confirmPassword"
          type="password"
          class="input py-2.5"
          autocomplete="new-password"
          minlength="10"
          maxlength="128"
          required
        />
      </div>

      <p
        v-if="error"
        class="rounded-lg bg-[#fef3f2] border border-[#fbd5d2] px-3 py-2 text-[12.5px] text-[#b42318] m-0"
        role="alert"
      >
        {{ error }}
      </p>

      <div class="pt-2 flex justify-end">
        <button type="submit" class="btn-primary py-2.5 px-5" :disabled="submitting">
          {{ submitting ? '提交中…' : '修改密码并重新登录' }}
        </button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { ApiClientError } from '~/admin/api/client';
import { useSession } from '~/admin/stores/session';
import { useToast } from '~/admin/stores/toast';

const router = useRouter();
const { changePassword } = useSession();
const { show } = useToast();

const oldPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const error = ref('');
const submitting = ref(false);

async function submit() {
  error.value = '';
  if (newPassword.value.length < 10) {
    error.value = '新密码长度至少为 10 位';
    return;
  }
  if (newPassword.value !== confirmPassword.value) {
    error.value = '两次输入的新密码不一致';
    return;
  }
  submitting.value = true;
  try {
    await changePassword(oldPassword.value, newPassword.value);
    show('密码已修改，请使用新密码重新登录');
    router.replace('/login');
  } catch (e) {
    error.value = e instanceof ApiClientError ? e.message : '修改失败，请稍后重试';
  } finally {
    submitting.value = false;
  }
}
</script>
