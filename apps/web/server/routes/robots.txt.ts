export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event);
  const siteUrl = String(config.public.siteUrl || 'http://localhost:3000').replace(/\/+$/, '');
  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8');
  // /admin, /login and /preview all return X-Robots-Tag and <meta name="robots"> noindex,nofollow.
  // Do not Disallow them here so crawlers can fetch the pages and observe the noindex directive.
  return ['User-agent: *', 'Allow: /', '', `Sitemap: ${siteUrl}/sitemap.xml`, ''].join('\n');
});
