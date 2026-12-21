import { fileURLToPath } from 'node:url'

import babel from '@rolldown/plugin-babel'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

const pluginsBeforeCompiler = [
  tanstackRouter({ target: 'react', autoCodeSplitting: true }),
  react(),
]

const pluginsAfterCompiler = [
  tailwindcss(),
  VitePWA({
    registerType: 'prompt',
    includeAssets: ['favicon.ico', 'apple-touch-icon.png'],
    manifest: {
      name: 'Nexa',
      short_name: 'Nexa',
      description: 'Gestión de accesos, personal y solicitudes',
      lang: 'es-MX',
      id: '/',
      display: 'standalone',
      orientation: 'any',
      start_url: '/',
      scope: '/',
      categories: ['business', 'productivity'],
      theme_color: '#f5f6f8',
      background_color: '#f5f6f8',
      icons: [
        {
          src: 'pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: 'pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: 'maskable-icon-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    workbox: {
      clientsClaim: true,
      cleanupOutdatedCaches: true,
      globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,woff,woff2}'],
      navigateFallback: '/index.html',
    },
  }),
]

export default defineConfig(({ command, mode }) => {
  const compilerEnabled =
    command === 'build' || process.env.NEXA_REACT_COMPILER === '1'

  return {
    envDir:
      mode === 'test' || process.env.NEXA_ENV_FILE === '/dev/null'
        ? false
        : undefined,
    plugins: [
      ...pluginsBeforeCompiler,
      ...(compilerEnabled ? [babel({ presets: [reactCompilerPreset()] })] : []),
      ...pluginsAfterCompiler,
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        '/api': {
          target: process.env.NEXA_API_URL ?? 'http://127.0.0.1:3100',
          changeOrigin: false,
        },
      },
    },
    test: {
      environment: 'jsdom',
      pool: 'vmThreads',
      globals: true,
      setupFiles: './src/test/setup.ts',
      exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
    },
  }
})
