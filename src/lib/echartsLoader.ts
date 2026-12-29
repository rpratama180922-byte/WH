import { loadCdnLibrary } from './cdnLoader.ts';

export type EChartsRendererType = 'canvas' | 'svg';

export type EChartsCoreOption = Record<string, unknown>;

export interface ECharts {
  setOption: (option: EChartsCoreOption, notMerge?: boolean | Record<string, unknown>, lazyUpdate?: boolean) => void;
  resize: (opts?: { width?: number | 'auto'; height?: number | 'auto'; silent?: boolean }) => void;
  dispose: () => void;
  isDisposed: () => boolean;
  clear: () => void;
  on: (eventName: string, handler: (params: any) => void) => void;
  off: (eventName: string, handler?: (params: any) => void) => void;
  getDataURL: (opts?: {
    type?: 'png' | 'jpeg' | 'svg';
    pixelRatio?: number;
    backgroundColor?: string;
    excludeComponents?: string[];
  }) => string;
  getDom: () => HTMLElement;
  getOption: () => EChartsCoreOption;
  [key: string]: unknown;
}

export interface EChartsCoreRuntime {
  init: (
    dom: HTMLElement,
    theme?: string | object | null,
    opts?: {
      renderer?: EChartsRendererType;
      devicePixelRatio?: number;
      width?: number | 'auto';
      height?: number | 'auto';
    }
  ) => ECharts;
}

let loaderPromise: Promise<EChartsCoreRuntime> | null = null;

/**
 * Dynamically loads ECharts 6.1.0 from pinned dual-CDN on first chart mount.
 * Caches in memory and via Workbox runtime cache for instant subsequent/offline renders.
 */
export function loadEChartsCore(): Promise<EChartsCoreRuntime> {
  if (!loaderPromise) {
    loaderPromise = loadCdnLibrary<{ init?: EChartsCoreRuntime['init']; default?: { init?: EChartsCoreRuntime['init'] } }>('echarts')
      .then((mod) => {
        const init = mod.init ?? mod.default?.init;
        if (typeof init !== 'function') {
          throw new Error('Modul ECharts dari CDN tidak menyediakan fungsi init().');
        }
        return { init };
      })
      .catch((err) => {
        loaderPromise = null;
        throw err;
      });
  }
  return loaderPromise;
}
