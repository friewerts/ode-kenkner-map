import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { shareImage } from './scripts/share-image'
import { addresses } from './src/data'

// Tells the address editor which addresses are live, see src/components/Admin.
const publishedAddresses: Plugin = {
  name: 'published-addresses',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'addresses.json', source: JSON.stringify(addresses) })
  },
}

// https://vite.dev/config/
export default defineConfig({
  // The map data is part of the bundle.
  build: { chunkSizeWarningLimit: 600 },
  plugins: [
    react(),
    shareImage(),
    publishedAddresses,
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
      },
    }),
  ],
})
