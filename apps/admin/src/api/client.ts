import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import type { ApiResponse } from '@/types';

export class ApiClientError extends Error {
  code: string;
  status: number;
  data: unknown;

  constructor(status: number, code: string, message: string, data?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

const http = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  timeout: 30000,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
});

let csrfReady: Promise<unknown> | null = null;

export async function ensureCsrf(force = false): Promise<void> {
  if (force) csrfReady = null;
  if (!csrfReady) {
    csrfReady = http.get('/auth/csrf').catch((err) => {
      csrfReady = null;
      throw err;
    });
  }
  await csrfReady;
}

let unauthorizedHandler: (() => void) | null = null;
export function onUnauthorized(handler: () => void): void {
  unauthorizedHandler = handler;
}

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiResponse<unknown>>) => {
    const status = error.response?.status ?? 0;
    const body = error.response?.data;
    const code = body?.code || (status === 0 ? 'NETWORK_ERROR' : 'REQUEST_FAILED');
    const message = body?.message || (status === 0 ? '无法连接后端服务，请确认 Spring Boot 已启动' : error.message || '请求失败');
    const reqUrl = error.config?.url || '';
    const isAuthEndpoint = reqUrl.startsWith('/auth/');
    if (status === 401 && !isAuthEndpoint && unauthorizedHandler) {
      unauthorizedHandler();
    }
    // Refresh CSRF token cookie once if server rejected due to CSRF mismatch
    if (status === 403 && code === 'CSRF_OR_FORBIDDEN' && error.config && !(error.config as { _csrfRetried?: boolean })._csrfRetried) {
      (error.config as { _csrfRetried?: boolean })._csrfRetried = true;
      await ensureCsrf(true).catch(() => undefined);
    }
    return Promise.reject(new ApiClientError(status, code, message, body?.data));
  },
);

export async function apiGet<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const res = await http.get<ApiResponse<T>>(url, { params });
  return res.data.data as T;
}

export async function apiPost<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  await ensureCsrf();
  const res = await http.post<ApiResponse<T>>(url, body, config);
  return res.data.data as T;
}

export async function apiPut<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  await ensureCsrf();
  const res = await http.put<ApiResponse<T>>(url, body, config);
  return res.data.data as T;
}

export async function apiDelete<T>(url: string): Promise<T> {
  await ensureCsrf();
  const res = await http.delete<ApiResponse<T>>(url);
  return res.data.data as T;
}
