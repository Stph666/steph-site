interface SitemapEntry {
  type: string;
  slug: string;
  status?: string;
  visibility?: string;
  updatedAt?: string;
  publishedAt?: string | null;
}

function escXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event);
  const siteUrl = String(config.public.siteUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const apiBase = `${String(config.apiInternal || 'http://127.0.0.1:8080').replace(/\/+$/, '')}/api/v1/public`;

  const collected: SitemapEntry[] = [];
  try {
    for (let page = 1; page <= 10; page++) {
      const res = await $fetch<{ data: { list: SitemapEntry[]; total: number } }>(
        `${apiBase}/entries`,
        {
          params: { page, size: 100 },
          timeout: 3000,
        },
      );
      const items = (res.data?.list || []).filter(
        (e) => e.status === 'PUBLISHED' && e.visibility === 'PUBLIC',
      );
      collected.push(...items);
      if (!res.data || collected.length >= res.data.total || items.length === 0) break;
    }
  } catch {
    // Static routes still served even if API is temporarily unreachable
  }

  const urls: Array<{ loc: string; lastmod?: string }> = [
    { loc: `${siteUrl}/` },
    { loc: `${siteUrl}/blog` },
    { loc: `${siteUrl}/projects` },
    { loc: `${siteUrl}/fragments` },
    { loc: `${siteUrl}/about` },
  ];

  for (const e of collected) {
    let prefix = '';
    if (e.type === 'BLOG') prefix = '/blog/';
    else if (e.type === 'PROJECT') prefix = '/projects/';
    else if (e.type === 'FRAGMENT') prefix = '/fragments/';
    else if (e.type === 'PAGE' && e.slug === 'about') {
      continue; // /about already listed
    } else continue;
    urls.push({
      loc: `${siteUrl}${prefix}${encodeURIComponent(e.slug)}`,
      lastmod: (e.updatedAt || e.publishedAt || '').slice(0, 10) || undefined,
    });
  }

  const body = urls
    .map(
      (u) =>
        `  <url><loc>${escXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${escXml(u.lastmod)}</lastmod>` : ''}</url>`,
    )
    .join('\n');

  setResponseHeader(event, 'Content-Type', 'application/xml; charset=utf-8');
  setResponseHeader(event, 'Cache-Control', 'public, max-age=300');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>`;
});
