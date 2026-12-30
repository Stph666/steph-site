<template>
  <div class="admin-scope">
    <div class="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2 pointer-events-none">
      <TransitionGroup name="toast">
        <div
          v-for="item in state.items"
          :key="item.id"
          class="toast-item"
          :class="`toast-${item.kind}`"
          role="status"
        >
          <span>{{ item.text }}</span>
          <button type="button" class="toast-close" aria-label="关闭提示" @click="dismiss(item.id)">
            ×
          </button>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useToast } from '~/admin/stores/toast';
const { state, dismiss } = useToast();
</script>

<style scoped>
.toast-item {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  border-radius: 12px;
  padding: 10px 14px;
  font-size: 13px;
  font-weight: 500;
  box-shadow: 0 10px 30px rgba(18, 12, 36, 0.18);
  border: 1px solid transparent;
  max-width: min(420px, 88vw);
}
.toast-info {
  background: #26212f;
  color: #ffffff;
  border-color: #26212f;
}
.toast-success {
  background: var(--card-bg);
  color: #157347;
  border-color: #bfe5d0;
}
html[data-theme='dark'] .toast-success {
  color: #6ee7a8;
  border-color: rgba(110, 231, 168, 0.28);
}
.toast-error {
  background: var(--card-bg);
  color: #c62828;
  border-color: #f3c2c2;
}
html[data-theme='dark'] .toast-error {
  color: #ff8f87;
  border-color: rgba(255, 143, 135, 0.3);
}
.toast-close {
  background: transparent;
  border: 0;
  padding: 0;
  cursor: pointer;
  opacity: 0.65;
  color: inherit;
  font-size: 15px;
  line-height: 1;
}
.toast-close:hover {
  opacity: 1;
}
.toast-enter-active,
.toast-leave-active {
  transition: all 0.2s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
