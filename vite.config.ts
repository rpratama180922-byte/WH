import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const isHmrDisabled =
    process.env.DISABLE_HMR === 'true' ||
    Boolean(process.env.APPLET_ID || process.env.CONTROL_PLANE_PORT);

  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies browser-executable Python quant modules into dist/python-runtime
      // so client-side Pyodide analytics work identically in production web builds.
      {
        name: 'copy-python-runtime',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const pySrcDir = path.resolve(import.meta.dirname, 'python');
          const pyDistDir = path.resolve(distDir, 'python-runtime');
          const allowedModules = [
            'quant_cli.py',
            'engine_v2.py',
            'analytics_v2.py',
            'indicators.py',
            'data_pipeline.py',
            'dsl_evaluator.py',
            'quant_intelligence.py',
            'smart_money_lab.py',
            'physics_surge_engine.py',
            'backtester.py',
          ];
          if (fs.existsSync(distDir) && fs.existsSync(pySrcDir)) {
            fs.mkdirSync(pyDistDir, {recursive: true});
            for (const mod of allowedModules) {
              const srcFile = path.join(pySrcDir, mod);
              if (fs.existsSync(srcFile)) {
                fs.copyFileSync(srcFile, path.join(pyDistDir, mod));
              }
            }
          }
        },
      },
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'icon.svg',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'sw-notifications.js',
        ],
        manifest: {
          id: '/',
          name: 'WealthRio Terminal Investasi BEI',
          short_name: 'WealthRio',
          description:
            'Platform web investasi saham BEI bergaya OpenUI5 Horizon untuk memantau portofolio, riset emiten, dan analitik kuantitatif.',
          theme_color: '#050911',
          background_color: '#050911',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          categories: ['finance', 'business', 'productivity'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          importScripts: ['/sw-notifications.js'],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/python-runtime\//, /^\/ws\//],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^\/python-runtime\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'wealthrio-python-runtime',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^\/api\/(stocks|market|sectors|dividends|portfolios)(?:\/.*)?$/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'wealthrio-api-read',
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
      dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom', 'react-is'],
    },
    optimizeDeps: {
      entries: [
        'index.html',
        'src/main.tsx',
      ],
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-router',
        'react-router-dom',
        'react-is',
        'lucide-react',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
        'recharts',
        'lightweight-charts',
        'zod',
      ],
    },
    build: {
      sourcemap: false,
      reportCompressedSize: false,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-firestore', test: /node_modules[\\/]firebase[\\/]firestore/ },
              { name: 'vendor-firebase-auth', test: /node_modules[\\/]firebase[\\/]/ },
              { name: 'vendor-plotly', test: /node_modules[\\/]plotly\.js-dist-min[\\/]/ },
              { name: 'vendor-echarts', test: /node_modules[\\/](echarts|zrender)[\\/]/ },
              { name: 'vendor-recharts', test: /node_modules[\\/](recharts|victory-vendor)[\\/]/ },
              { name: 'vendor-lw-charts', test: /node_modules[\\/]lightweight-charts[\\/]/ },
              { name: 'vendor-mermaid', test: /node_modules[\\/](mermaid|cytoscape|dagre|elkjs)[\\/]/ },
              { name: 'vendor-infographic', test: /node_modules[\\/]@antv[\\/]infographic[\\/]/ },
              { name: 'vendor-d3', test: /node_modules[\\/]d3(-[a-z]+)?[\\/]/ },
              { name: 'vendor-pdf-export', test: /node_modules[\\/](jspdf|jspdf-autotable|html2canvas)[\\/]/ },
              { name: 'vendor-katex', test: /node_modules[\\/]katex[\\/]/ },
              { name: 'vendor-motion', test: /node_modules[\\/](motion|framer-motion)[\\/]/ },
              { name: 'vendor-icons', test: /node_modules[\\/]lucide-react[\\/]/ },
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/ },
            ],
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      ...(process.env.VITE_API_PROXY_TARGET
        ? {
            proxy: {
              '/api': {
                target: process.env.VITE_API_PROXY_TARGET,
                changeOrigin: true,
              },
            },
          }
        : {}),
      // HMR is disabled in AI Studio via DISABLE_HMR env var or AI Studio runtime environment.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: !isHmrDisabled,
      ws: isHmrDisabled ? (false as const) : undefined,
      // Disable file watching when HMR is disabled to save CPU during agent edits.
      watch: isHmrDisabled ? null : {},
    },
  };
});
