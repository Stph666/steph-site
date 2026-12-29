const apiInternal = process.env.NUXT_API_INTERNAL || 'http://127.0.0.1:8080';

export default defineNuxtConfig({
  ssr: true,
  devtools: { enabled: false },
  typescript: {
    strict: true,
    tsConfig: {
      compilerOptions: {
        paths: {
          'nitropack': ['../../../node_modules/nitropack/dist/core/index.d.ts'],
          'nitropack/types': ['../../../node_modules/nitropack/types.d.ts'],
          'nitropack/runtime': ['../../../node_modules/nitropack/runtime.d.ts'],
        } as Record<string, string[]>,
      },
    },
  },
  css: [
    '@fontsource-variable/inter',
    '@fontsource-variable/inter-tight',
    '~/assets/css/main.css',
  ],
  build: {
    transpile: ['@steph/markdown'],
  },
  vite: {
    optimizeDeps: {
      include: ['markdown-it', 'sanitize-html', 'shiki', 'gsap'],
    },
  },
  nitro: {
    preset: 'node-server',
    externals: {
      inline: ['@steph/markdown'],
    },
  },
  runtimeConfig: {
    apiInternal,
    public: {
      siteUrl: 'http://localhost:3000',
    },
  },
  routeRules: {
    '/api/**': {
      proxy: { to: `${apiInternal}/api/**` },
    },
    '/uploads/**': {
      proxy: { to: `${apiInternal}/uploads/**` },
    },
    '/preview': {
      headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#ffffff' },
      ],
      script: [
        {
          type: 'text/javascript',
          innerHTML:
            "(function(){try{var t=localStorage.getItem('steph-theme');if(t==='dark'||t==='light'){document.documentElement.dataset.theme=t;}}catch(e){}})();",
        },
      ],
    },
  },
});
