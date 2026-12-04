import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: ['@pinia/nuxt'],
  css: ['~/assets/main.css'],
  $production: { nitro: { noExternals: true } },
  vite: { plugins: [tailwindcss()] },
  runtimeConfig: { public: { apiBase: 'http://127.0.0.1:3002/api' } },
  app: {
    head: {
      htmlAttrs: { lang: 'es-CO' },
      title: 'Operaciones LDP | Sterinova',
      link: [
        { rel: 'icon', type: 'image/png', href: '/favicon.png' },
        { rel: 'apple-touch-icon', href: '/favicon.png' },
      ],
    },
  },
})
