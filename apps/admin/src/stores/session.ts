import { reactive } from 'vue';
import { apiGet, apiPost, apiPut, ensureCsrf } from '@/api/client';
import type { AdminCounts, UserView } from '@/types';

const userState = reactive<{ user: UserView | null; loaded: boolean }>({
  user: null,
  loaded: false,
});

const statsState = reactive<{ counts: AdminCounts | null; loading: boolean }>({
  counts: null,
  loading: false,
});

export function useSession() {
  async function fetchMe(): Promise<UserView | null> {
    try {
      userState.user = await apiGet<UserView>('/auth/me');
    } catch {
      userState.user = null;
    }
    userState.loaded = true;
    return userState.user;
  }

  async function login(username: string, password: string): Promise<UserView> {
    await ensureCsrf(true);
    const me = await apiPost<UserView>('/auth/login', { username, password });
    await ensureCsrf(true);
    userState.user = me;
    userState.loaded = true;
    return me;
  }

  async function logout(): Promise<void> {
    try {
      await apiPost('/auth/logout');
    } finally {
      userState.user = null;
      statsState.counts = null;
    }
  }

  function clearLocalSession(): void {
    userState.user = null;
    statsState.counts = null;
  }

  async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
    await apiPut('/auth/password', { oldPassword, newPassword });
    userState.user = null;
    statsState.counts = null;
  }

  return { state: userState, fetchMe, login, logout, clearLocalSession, changePassword };
}

export function useStats() {
  async function refreshStats(): Promise<void> {
    if (!userState.user) return;
    statsState.loading = true;
    try {
      statsState.counts = await apiGet<AdminCounts>('/admin/stats');
    } catch {
      // Keep last known badges on transient errors
    } finally {
      statsState.loading = false;
    }
  }

  function clearStats(): void {
    statsState.counts = null;
  }

  return { statsState, refreshStats, clearStats };
}
