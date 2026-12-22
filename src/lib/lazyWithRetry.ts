import React, { lazy } from 'react';

export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const mod = await importer();
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('wt_chunk_retry');
        }
        return mod;
      } catch (err) {
        lastErr = err;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
        }
      }
    }
    if (typeof window !== 'undefined') {
      const retried = sessionStorage.getItem('wt_chunk_retry');
      if (!retried) {
        sessionStorage.setItem('wt_chunk_retry', '1');
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
    }
    throw lastErr;
  });
}
