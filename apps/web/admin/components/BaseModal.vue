<template>
  <Teleport to="body">
    <div class="admin-scope">
      <dialog
        ref="dialogRef"
        class="admin-dialog"
        :style="{ '--dialog-width': widthStyle }"
        @close="onNativeClose"
        @click="onBackdropClick"
      >
        <div class="flex items-center justify-between px-6 pt-5 pb-3 border-b border-[#f0eef5]">
          <h3 class="m-0 text-[16px] font-bold">{{ title }}</h3>
          <button type="button" class="icon-btn" aria-label="关闭弹窗" @click="close">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div class="px-6 pb-5 pt-4 max-h-[75vh] overflow-y-auto">
          <slot />
        </div>
        <div
          v-if="$slots.footer"
          class="flex flex-wrap items-center justify-end gap-2.5 px-6 py-4 border-t border-[#f0eef5] bg-[#fbfbfc]"
        >
          <slot name="footer" />
        </div>
      </dialog>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onMounted, ref, watch, computed } from 'vue';

const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    width?: string;
  }>(),
  { width: '520px' },
);
const emit = defineEmits<{ 'update:open': [boolean]; close: [] }>();

const dialogRef = ref<HTMLDialogElement | null>(null);
const widthStyle = computed(() => props.width);

function syncOpen(val: boolean) {
  const el = dialogRef.value;
  if (!el) return;
  if (val && !el.open) el.showModal();
  if (!val && el.open) el.close();
}

watch(() => props.open, syncOpen);
onMounted(() => {
  if (props.open) syncOpen(true);
});

function close() {
  if (dialogRef.value?.open) dialogRef.value.close();
  emit('update:open', false);
  emit('close');
}

function onNativeClose() {
  emit('update:open', false);
  emit('close');
}

function onBackdropClick(e: MouseEvent) {
  if (e.target === dialogRef.value) close();
}
</script>
