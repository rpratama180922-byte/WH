import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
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
      proxy: {
        '/api': {
          target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var or AI Studio runtime environment.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr:
        process.env.DISABLE_HMR !== 'true' &&
        !process.env.APPLET_ID &&
        !process.env.CONTROL_PLANE_PORT,
      // Disable file watching when HMR is disabled to save CPU during agent edits.
      watch:
        process.env.DISABLE_HMR === 'true' ||
        Boolean(process.env.APPLET_ID || process.env.CONTROL_PLANE_PORT)
          ? null
          : {},
    },
  };
});
