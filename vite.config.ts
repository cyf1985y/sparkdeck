import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: '聊點什麼 SparkDeck',
        short_name: '聊點什麼',
        description: '零下載、零註冊的繁中破冰話題卡，一支手機傳著玩。',
        lang: 'zh-Hant-TW',
        display: 'standalone',
        // 不鎖方向：手機橫放時遊戲畫面改成左右兩欄（見 index.css 的 land 變體）。
        orientation: 'any',
        start_url: '/',
        scope: '/',
        theme_color: '#F6EFE4',
        background_color: '#F6EFE4',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 中文字型切成上百個子集檔，不預先快取，用到才存。
        globPatterns: ['**/*.{js,css,html,svg,png,webp}'],
        runtimeCaching: [
          {
            urlPattern: /\.woff2?$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fonts',
              // 字型請求帶 Origin 標頭，回應若有 Vary: Origin 會讓離線時比對不到快取。
              matchOptions: { ignoreVary: true },
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
  test: { environment: 'node' },
});
