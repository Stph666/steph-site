export default defineEventHandler((event) => {
  const url = getRequestURL(event);
  const path = url.pathname;

  if (path.startsWith('/api/') || path.startsWith('/uploads') || path.startsWith('/_nuxt')) {
    return;
  }

  if (path === '/essays' || path.startsWith('/essays/')) {
    return sendRedirect(event, '/fragments' + path.slice('/essays'.length) + url.search, 301);
  }
  if (path === '/notes' || path.startsWith('/notes/')) {
    return sendRedirect(event, '/fragments' + path.slice('/notes'.length) + url.search, 301);
  }

  if (path.length > 1 && path.endsWith('/')) {
    return sendRedirect(event, path.replace(/\/+$/, '') + url.search, 301);
  }
});
