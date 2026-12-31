import { toValue, type MaybeRefOrGetter } from 'vue';

interface SeoInput {
  title: string;
  description?: string;
  path?: string;
  image?: string | null;
  type?: 'website' | 'article';
  noindex?: boolean;
  jsonLd?: Record<string, unknown>;
}

export function useSiteSeo(input: MaybeRefOrGetter<SeoInput>) {
  const config = useRuntimeConfig();
  const route = useRoute();
  const siteUrl = String(config.public.siteUrl || 'http://localhost:3000').replace(/\/+$/, '');

  useHead(() => {
    const opts = toValue(input);
    const rawPath = opts.path ?? route.path;
    const normalizedPath =
      rawPath === '/' || !rawPath ? '/' : `/${rawPath.replace(/^\/+/, '').replace(/\/+$/, '')}`;
    const canonical = `${siteUrl}${normalizedPath}`;
    const fullTitle = opts.title === 'Steph' ? 'Steph · 代码与生活' : `${opts.title} · Steph`;
    const description =
      opts.description || '做代码，也记录具体的生活。技术博客、项目作品与个人随笔。';
    const image = opts.image
      ? opts.image.startsWith('http')
        ? opts.image
        : `${siteUrl}${opts.image}`
      : `${siteUrl}/og-default.svg`;

    return {
      title: fullTitle,
      link: [{ rel: 'canonical', href: canonical }],
      meta: [
        { name: 'description', content: description },
        { name: 'robots', content: opts.noindex ? 'noindex, nofollow' : 'index, follow' },
        { property: 'og:title', content: fullTitle },
        { property: 'og:description', content: description },
        { property: 'og:url', content: canonical },
        { property: 'og:type', content: opts.type || 'website' },
        { property: 'og:image', content: image },
        { property: 'og:site_name', content: 'Steph' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: fullTitle },
        { name: 'twitter:description', content: description },
        { name: 'twitter:image', content: image },
      ],
      script: opts.jsonLd
        ? [
            {
              type: 'application/ld+json',
              innerHTML: JSON.stringify(opts.jsonLd).replace(/</g, '\\u003c'),
            },
          ]
        : [],
    };
  });
}
