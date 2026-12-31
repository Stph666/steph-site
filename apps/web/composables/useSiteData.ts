export interface TagItem {
  id: number;
  name: string;
  slug: string;
  primary: boolean;
}

export interface PublicTag {
  entryId?: number;
  id: number;
  name: string;
  slug: string;
  primaryTag?: boolean;
  entryCount: number;
}

export interface EntrySummary {
  id: number;
  type: 'BLOG' | 'PROJECT' | 'FRAGMENT' | 'PAGE';
  slug: string;
  title: string;
  summary: string;
  status: string;
  visibility: string;
  featured: boolean;
  coverUrl: string | null;
  projectUrl: string | null;
  repoUrl: string | null;
  fragmentKind: string | null;
  lockVersion: number;
  tags: TagItem[];
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EntryDetail extends EntrySummary {
  contentMd: string;
  readingTimeMinutes: number;
}

export interface PageResult<T> {
  list: T[];
  total: number;
  page: number;
  size: number;
}

export interface HomePayload {
  featuredProjects: EntrySummary[];
  latestPosts: EntrySummary[];
}

export interface SiteSettings {
  siteName: string;
  siteDescription: string;
  githubUrl: string;
  email: string;
  heroLead: string;
  heroSub: string;
  giscusEnabled: string;
  giscusRepo: string;
  giscusRepoId: string;
  giscusCategory: string;
  giscusCategoryId: string;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'Steph',
  siteDescription: '做代码，也记录具体的生活。',
  githubUrl: 'https://github.com/Stph666',
  email: '',
  heroLead: '计算机专业在读，做代码，也记录具体的生活。',
  heroSub:
    '这里是我的技术博客、项目作品与日常随笔。把做过的东西讲清楚，也给自己留一块安静写字的地方。',
  giscusEnabled: 'false',
  giscusRepo: '',
  giscusRepoId: '',
  giscusCategory: '',
  giscusCategoryId: '',
};

export function publicApiUrl(path: string): string {
  const config = useRuntimeConfig();
  const base = import.meta.server ? `${config.apiInternal}/api/v1/public` : '/api/v1/public';
  return `${base}${path}`;
}

export async function fetchPublic<T>(
  path: string,
  params?: Record<string, string | number | boolean | undefined>,
): Promise<T> {
  const res = await $fetch<{ code: string; data: T; message?: string }>(publicApiUrl(path), {
    params,
  });
  return res.data;
}

export function useSiteSettings() {
  const { data, refresh } = useAsyncData('public-site-settings', async () => {
    try {
      const remote = await fetchPublic<Record<string, string>>('/site');
      return { ...DEFAULT_SITE_SETTINGS, ...remote };
    } catch {
      return { ...DEFAULT_SITE_SETTINGS };
    }
  });
  const settings = computed<SiteSettings>(() => ({
    ...DEFAULT_SITE_SETTINGS,
    ...(data.value || {}),
  }));
  return { settings, refreshSettings: refresh };
}

export function formatDate(iso?: string | null, fallback = ''): string {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10).replace(/-/g, '.');
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
}

export function typeSegment(type: EntrySummary['type']): string {
  switch (type) {
    case 'BLOG':
      return 'blog';
    case 'PROJECT':
      return 'project';
    case 'FRAGMENT':
      return 'fragment';
    default:
      return 'about';
  }
}

export function entryHref(item: Pick<EntrySummary, 'type' | 'slug'>): string {
  switch (item.type) {
    case 'BLOG':
      return `/blog/${encodeURIComponent(item.slug)}`;
    case 'PROJECT':
      return `/projects/${encodeURIComponent(item.slug)}`;
    case 'FRAGMENT':
      return `/fragments/${encodeURIComponent(item.slug)}`;
    case 'PAGE':
      return item.slug === 'about' ? '/about' : `/blog/${encodeURIComponent(item.slug)}`;
  }
}
