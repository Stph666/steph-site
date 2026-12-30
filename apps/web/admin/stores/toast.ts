export interface ToastItem {
  id: number;
  text: string;
  kind: 'success' | 'error' | 'info';
}

export function useToast() {
  const items = useState<ToastItem[]>('admin-toasts', () => []);
  const state = computed(() => ({ items: items.value }));

  function dismiss(id: number): void {
    const idx = items.value.findIndex((t) => t.id === id);
    if (idx >= 0) items.value.splice(idx, 1);
  }

  function show(text: string, kind: ToastItem['kind'] = 'success'): void {
    if (!import.meta.client) return;
    const id = Date.now() * 1000 + Math.floor(Math.random() * 1000);
    items.value.push({ id, text, kind });
    setTimeout(() => dismiss(id), 3200);
  }

  return { state, show, dismiss };
}
