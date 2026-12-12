import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig, loadEnv } from 'vite';
import { triageDevPlugin } from './server/viteTriagePlugin.ts';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const forceDemo =
    process.env.VITE_FORCE_DEMO === 'true' || env.VITE_FORCE_DEMO === 'true';

  // Forced demo mode must be deterministic: Playwright and the zero-key demo
  // expect the offline draft even when the developer has a local Gemini key.
  if (forceDemo) {
    process.env.GEMINI_API_KEY = '';
    process.env.GEMINI_MODEL = '';
  } else {
    // Make server-side keys available to the local /api/triage middleware.
    if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) {
      process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
    }
    if (env.GEMINI_MODEL && !process.env.GEMINI_MODEL) {
      process.env.GEMINI_MODEL = env.GEMINI_MODEL;
    }
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      triageDevPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'pwa-192.png', 'pwa-512.png'],
        manifest: {
          id: '/',
          name: 'CivicSnap',
          short_name: 'CivicSnap',
          description: 'Turn everyday smartphones into civic infrastructure sensors. Snap it, triage it, track the fix.',
          theme_color: '#0e7c6b',
          background_color: '#f6f3ea',
          display: 'standalone',
          orientation: 'portrait-primary',
          scope: '/',
          start_url: '/',
          icons: [
            {
              src: '/pwa-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any maskable',
            },
            {
              src: '/pwa-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable',
            },
            {
              src: '/pwa-192.svg',
              sizes: '192x192',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
            {
              src: '/pwa-512.svg',
              sizes: '512x512',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
          categories: ['utilities', 'productivity', 'news'],
          shortcuts: [
            {
              name: 'Report an issue',
              short_name: 'Report',
              description: 'Open the camera to report a civic issue',
              url: '/report',
              icons: [{ src: '/pwa-192.png', sizes: '192x192' }],
            },
            {
              name: 'Public feed',
              short_name: 'Feed',
              description: 'View all civic reports in your area',
              url: '/feed',
              icons: [{ src: '/pwa-192.png', sizes: '192x192' }],
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          // SPA deep links resolve to the cached shell when offline, but API
          // routes must always hit the network.
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/.*\.tile\.openstreetmap\.org\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'osm-tiles',
                expiration: {
                  maxEntries: 500,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // Only public, unauthenticated responses are cached. Supabase
            // REST responses are deliberately not cached: they can contain
            // per-user rows, and Cache Storage is shared across sessions.
            {
              urlPattern: /^https:\/\/.*\.supabase\.co\/storage\/v1\/object\/public\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'supabase-images',
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 60 * 60 * 24 * 7, // 7 days
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/generativelanguage\.googleapis\.com\/.*/i,
              handler: 'NetworkOnly',
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
    },
    preview: {
      port: 4173,
    },
  };
});
