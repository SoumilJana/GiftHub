import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { sentryVitePlugin } from '@sentry/bundler-plugins/vite'
import { execSync } from 'node:child_process'

/** Short commit id plus build date, shown in bug reports. */
function appVersion() {
  const date = new Date().toISOString().slice(0, 10)
  const ci = process.env.WORKERS_CI_COMMIT_SHA?.slice(0, 7)
  if (ci) return `${ci} ${date}`
  try {
    return `${execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()} ${date}`
  } catch {
    return date
  }
}

const version = appVersion()

export default defineConfig({
  // In development, link reading runs in `npx wrangler dev` (port 8787).
  server: { proxy: { '/api': 'http://localhost:8787' } },
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'logo.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'GiftHub',
        short_name: 'GiftHub',
        description: 'A private shared wishlist for couples, friends and families.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#FFE4EC',
        theme_color: '#FFE4EC',
        // Installed on Android, GiftHub shows up in the Share menu; shared links land on /share.
        share_target: {
          action: '/share',
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell only. API calls to Supabase always go to the network.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: '/index.html',
        // The design prototype is its own page, not an app route.
        navigateFallbackDenylist: [/^\/demo/, /^\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
    // Last: uploads source maps for this release, then deletes them from dist so they aren't served.
    // Needs SENTRY_AUTH_TOKEN in the build environment (Cloudflare Workers Builds); without it, skipped.
    ...(process.env.SENTRY_AUTH_TOKEN
      ? [
          sentryVitePlugin({
            org: 'soumil-jana',
            project: 'gifthub-web',
            authToken: process.env.SENTRY_AUTH_TOKEN,
            release: { name: version.split(' ')[0] },
            telemetry: false,
          }),
        ]
      : []),
  ],
})
