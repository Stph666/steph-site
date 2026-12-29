<template>
  <div class="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2 pointer-events-none">
    <TransitionGroup name="toast">
      <div
        v-for="item in state.items"
        :key="item.id"
        class="pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-[13px] font-medium shadow-lg border"
        :class="{
          'bg-[#181622] text-white border-[#181622]': item.kind === 'info',
          'bg-white text-[#1d7a4f] border-[#bfe5d0]': item.kind === 'success',
          'bg-white text-[#c62828] border-[#f3c2c2]': item.kind === 'error',
        }"
        role="status"
      >
        <span>{{ item.text }}</span>
        <button type="button" class="opacity-60 hover:opacity-100 cursor-pointer ml-1" aria-label="关闭提示" @click="dismiss(item.id)">×</button>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { useToast } from '@/stores/toast';
const { state, dismiss } = useToast();
</script>

<style scoped>
.toast-enter-active, .toast-leave-active { transition: all 0.2s ease; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>
