import { apiGet, apiPost, apiPut, ensureCsrf } from '~/admin/api/client';
import type { AdminCounts, UserView } from '~/admin/types';

/**
 * SSR-safe session state. Nuxt `useState` is scoped per request on the server and
 * serialized into the hydration payload, so public SSR HTML never leaks one user's
 * session to another visitor and never flashes the guest navigation on reload.
 */
export function useSession() {
  const user = useState<UserView | null>('auth-user', () => null);
  const loaded = useState<boolean>('auth-loaded', () => false);
  const authExpired = useState<boolean>('auth-expired', () => false);
  const state = computed(() => ({ user: user.value, loaded: loaded.value }));

  async function fetchMe(force = false): Promise<UserView | null> {
    if (loaded.value && !force) return user.value;
    try {
      if (import.meta.server) {
        const config = useRuntimeConfig();
        const base = String(config.apiInternal || 'http://127.0.0.1:8080').replace(/\/+$/, '');
        const cookie = useRequestHeaders(['cookie']).cookie || '';
        if (!cookie.includes('STEPH_SESSION=')) {
          user.value = null;
        } else {
          const res = await $fetch<{ data: UserView }>(`${base}/api/v1/auth/me`, {
            headers: { cookie },
          });
          user.value = res.data;
        }
      } else {
        user.value = await apiGet<UserView>('/auth/me');
      }
    } catch {
      user.value = null;
    }
    loaded.value = true;
    return user.value;
  }

  async function login(username: string, password: string): Promise<UserView> {
    await ensureCsrf(true);
    const me = await apiPost<UserView>('/auth/login', { username, password });
    await ensureCsrf(true);
    user.value = me;
    loaded.value = true;
    authExpired.value = false;
    return me;
  }

  async function logout(): Promise<void> {
    try {
      if (import.meta.client) await apiPost('/auth/logout');
    } finally {
      user.value = null;
      authExpired.value = false;
      clearStats();
    }
  }

  function clearLocalSession(): void {
    user.value = null;
    authExpired.value = false;
    clearStats();
  }

  async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
    await apiPut('/auth/password', { oldPassword, newPassword });
    user.value = null;
    clearStats();
  }

  function clearStats(): void {
    const counts = useState<AdminCounts | null>('admin-stats-counts', () => null);
    counts.value = null;
  }

  return { state, user, authExpired, fetchMe, login, logout, clearLocalSession, changePassword };
}

export function useStats() {
  const counts = useState<AdminCounts | null>('admin-stats-counts', () => null);
  const loading = useState<boolean>('admin-stats-loading', () => false);
  const statsState = computed(() => ({ counts: counts.value, loading: loading.value }));

  async function refreshStats(): Promise<void> {
    if (!import.meta.client) return;
    if (loading.value) return;
    loading.value = true;
    try {
      counts.value = await apiGet<AdminCounts>('/admin/stats');
    } catch {
      // Keep last known badges on transient errors
    } finally {
      loading.value = false;
    }
  }

  function clearStats(): void {
    counts.value = null;
  }

  return { statsState, counts, refreshStats, clearStats };
}
