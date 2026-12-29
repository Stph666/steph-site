interface SeoInput {
  title: string;
  description?: string;
  path?: string;
  image?: string | null;
  type?: 'website' | 'article';
  noindex?: boolean;
  jsonLd?: Record<string, unknown>;
}

export function useSiteSeo(input: SeoInput) {
  const config = useRuntimeConfig();
  const siteUrl = String(config.public.siteUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const route = useRoute();
  const canonical = `${siteUrl}${input.path ?? route.path}`.replace(/\?.*$/, '');
  const fullTitle = input.title === 'Steph' ? 'Steph · 代码与生活' : `${input.title} · Steph`;
  const description = input.description || '做代码，也记录具体的生活。技术博客、项目作品与个人随笔。';
  const image = input.image
    ? input.image.startsWith('http')
      ? input.image
      : `${siteUrl}${input.image}`
    : `${siteUrl}/og-default.svg`;

  useHead({
    title: fullTitle,
    link: [{ rel: 'canonical', href: canonical }],
    script: input.jsonLd
      ? [
          {
            type: 'application/ld+json',
            innerHTML: JSON.stringify(input.jsonLd).replace(/</g, '\\u003c'),
          },
        ]
      : [],
  });

  useSeoMeta({
    description,
    robots: input.noindex ? 'noindex, nofollow' : 'index, follow',
    ogTitle: fullTitle,
    ogDescription: description,
    ogUrl: canonical,
    ogType: input.type || 'website',
    ogImage: image,
    ogSiteName: 'Steph',
    twitterCard: 'summary_large_image',
    twitterTitle: fullTitle,
    twitterDescription: description,
    twitterImage: image,
  });
}
