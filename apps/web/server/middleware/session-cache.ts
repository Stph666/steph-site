export default defineEventHandler((event) => {
  const path = getRequestURL(event).pathname;
  if (path.startsWith('/api/') || path.startsWith('/uploads') || path.startsWith('/_nuxt')) return;

  const cookie = getRequestHeader(event, 'cookie') || '';
  if (cookie.includes('STEPH_SESSION=')) {
    // Personalized HTML (admin navigation / workbench) must never be shared-cached.
    setResponseHeader(event, 'Cache-Control', 'private, no-store');
  }
});
