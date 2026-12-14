import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const isElectronDesktop =
  typeof window !== 'undefined' && Boolean((window as Window & { desktopAPI?: { isDesktop?: boolean } }).desktopAPI?.isDesktop);

if (typeof window !== 'undefined' && !isElectronDesktop && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // ignore registration failures in restricted iframe contexts
    });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
