import type { EntryType } from '~/admin/types';

export function formatDateTime(input?: string | null): string {
  if (!input) return '—';
  const s = input.replace('T', ' ');
  return s.length >= 16 ? s.slice(0, 16) : s;
}

export function relativeTime(input?: string | null): string {
  if (!input) return '';
  const date = new Date(input.includes('T') ? input : input.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return input.slice(0, 10);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return '刚刚';
  if (diffSec < 3600) return `${Math.max(1, Math.floor(diffSec / 60))} 分钟前`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`;
  if (diffSec < 7 * 86400) return `${Math.floor(diffSec / 86400)} 天前`;
  return input.slice(0, 10).replaceAll('-', '.');
}

export function formatBytes(bytes?: number | null): string {
  if (bytes == null || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function entryTypeLabel(type?: string): string {
  const map: Record<string, string> = {
    BLOG: '博客',
    PROJECT: '项目',
    FRAGMENT: '随笔',
    PAGE: '单页',
  };
  return (type && map[type]) || type || '';
}

export function publicSiteUrl(): string {
  if (import.meta.client && typeof window !== 'undefined') {
    return window.location.origin.replace(/\/+$/, '');
  }
  const config = useRuntimeConfig();
  return String(config.public.siteUrl || 'http://localhost:3000').replace(/\/+$/, '');
}

export function publicEntryUrl(
  item: Pick<{ type: EntryType | string; slug: string }, 'type' | 'slug'>,
): string {
  const segMap: Record<string, string> = {
    BLOG: 'blog',
    PROJECT: 'projects',
    FRAGMENT: 'fragments',
  };
  if (item.type === 'PAGE') {
    return item.slug === 'about'
      ? `${publicSiteUrl()}/about`
      : `${publicSiteUrl()}/blog/${encodeURIComponent(item.slug)}`;
  }
  const seg = segMap[item.type] || 'blog';
  return `${publicSiteUrl()}/${seg}/${encodeURIComponent(item.slug)}`;
}
