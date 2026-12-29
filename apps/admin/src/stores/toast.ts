import { reactive } from 'vue';

export interface ToastItem {
  id: number;
  text: string;
  kind: 'success' | 'error' | 'info';
}

const state = reactive<{ items: ToastItem[] }>({ items: [] });
let seq = 0;

export function useToast() {
  function show(text: string, kind: ToastItem['kind'] = 'success'): void {
    const id = ++seq;
    state.items.push({ id, text, kind });
    setTimeout(() => dismiss(id), 3200);
  }

  function dismiss(id: number): void {
    const idx = state.items.findIndex((t) => t.id === id);
    if (idx >= 0) state.items.splice(idx, 1);
  }

  return { state, show, dismiss };
}
