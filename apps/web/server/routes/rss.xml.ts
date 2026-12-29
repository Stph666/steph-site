function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

interface RssPost {
  title: string;
  summary: string;
  slug: string;
  publishedAt: string | null;
  updatedAt: string;
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event);
  const siteUrl = String(config.public.siteUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const apiBase = `${String(config.apiInternal || 'http://127.0.0.1:8080').replace(/\/+$/, '')}/api/v1/public`;

  let posts: RssPost[] = [];
  try {
    const res = await $fetch<{ data: { list: RssPost[] } }>(`${apiBase}/entries`, {
      params: { type: 'BLOG', page: 1, size: 20 },
      timeout: 3000,
    });
    posts = res.data?.list || [];
  } catch {
    posts = [];
  }

  const items = posts
    .map((p) => {
      const link = `${siteUrl}/blog/${encodeURIComponent(p.slug)}`;
      const date = p.publishedAt || p.updatedAt;
      const pubDate = date ? new Date(date).toUTCString() : new Date().toUTCString();
      return [
        '    <item>',
        `      <title>${esc(p.title)}</title>`,
        `      <link>${esc(link)}</link>`,
        `      <guid isPermaLink="true">${esc(link)}</guid>`,
        `      <pubDate>${esc(pubDate)}</pubDate>`,
        `      <description>${esc(p.summary || '')}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  setResponseHeader(event, 'Content-Type', 'application/rss+xml; charset=utf-8');
  setResponseHeader(event, 'Cache-Control', 'public, max-age=300');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Steph · 技术博客</title>
    <link>${esc(siteUrl)}</link>
    <description>做代码，也记录具体的生活。</description>
    <language>zh-CN</language>
    <atom:link href="${esc(siteUrl)}/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
});
