import { getRequestListener } from '@hono/node-server'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { createApi } from './server/api.ts'
import { openStore } from './server/store.ts'

/** Runs the API inside the dev server. In production, server/main.ts does. */
const api: Plugin = {
  name: 'api',
  configureServer({ middlewares }) {
    const listener = getRequestListener(createApi(openStore()).fetch)
    middlewares.use((request, response, next) => {
      if (/^\/(api\/|karte\.png)/.test(request.url ?? '')) listener(request, response)
      else next()
    })
  },
}

// https://vite.dev/config/
export default defineConfig({
  // The map data is part of the bundle.
  build: { chunkSizeWarningLimit: 600 },
  plugins: [
    react(),
    api,
    VitePWA({
      registerType: 'autoUpdate',
      includeManifestIcons: false,
      manifest: {
        name: 'Oldsumer Kenkner Karte',
        short_name: 'Oldsum Map',
        description: 'Interaktive Karte fürs ütj to kenknen in Oldsum auf Föhr.',
        lang: 'de',
        theme_color: '#49654C',
        background_color: '#49654C',
        display: 'standalone',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['index.html', 'assets/*'],
        importScripts: ['reload-on-update.js'],
        navigateFallbackDenylist: [/^\/api\//, /^\/karte\.png/],
        // Makes sharing work offline. The addresses are kept by src/useEntries.ts.
        runtimeCaching: [{ urlPattern: ({ url }) => url.pathname === '/karte.png', handler: 'NetworkFirst' }],
      },
    }),
  ],
})
