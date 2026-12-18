import { useEffect, useRef, useState } from 'react';
import type { ExportOptions, Infographic } from '@antv/infographic';

/** Minimal handle the WNIE panel needs for export actions. */
export interface InfographicHandle {
  toDataURL: (options?: ExportOptions) => Promise<string>;
  getSvgString: () => string | null;
}

export interface InfographicCanvasProps {
  syntax: string;
  height?: number;
  editable?: boolean;
  onInstance?: (handle: InfographicHandle | null) => void;
  testId?: string;
}

/**
 * Lazy-loaded AntV Infographic renderer (§15: never blocks first paint,
 * never duplicates the existing ECharts engine — DSL in, SVG out).
 * Re-renders via the streaming-safe `render(syntax)` API on syntax changes.
 */
export function InfographicCanvas({
  syntax,
  height = 460,
  editable = false,
  onInstance,
  testId,
}: InfographicCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<Infographic | null>(null);
  const syntaxRef = useRef(syntax);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    syntaxRef.current = syntax;
  }, [syntax]);

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;
    setLoading(true);
    setError(null);

    import('@antv/infographic')
      .then(({ Infographic }) => {
        if (cancelled || !containerRef.current) return;
        const ig = new Infographic({
          container: containerRef.current,
          width: '100%',
          height: '100%',
          editable,
        });
        instanceRef.current = ig;
        ig.render(syntaxRef.current);
        onInstance?.({
          toDataURL: (options) => ig.toDataURL(options),
          getSvgString: () => {
            const svg = containerRef.current?.querySelector('svg');
            return svg ? new XMLSerializer().serializeToString(svg) : null;
          },
        });
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat mesin infografik.');
        setLoading(false);
        onInstance?.(null);
      });

    return () => {
      cancelled = true;
      try {
        instanceRef.current?.destroy();
      } catch {
        // ignore teardown races during unmount
      }
      instanceRef.current = null;
      onInstance?.(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryKey, editable]);

  useEffect(() => {
    const ig = instanceRef.current;
    if (!ig || loading) return;
    try {
      ig.render(syntax);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui infografik.');
    }
  }, [syntax, loading]);

  return (
    <div data-testid={testId} className="relative w-full" style={{ height }}>
      <div ref={containerRef} className="h-full w-full" role="img" aria-label="Infografik naratif" />
      {loading && (
        <div
          role="status"
          aria-busy="true"
          className="absolute inset-0 flex items-center justify-center rounded bg-[var(--wt-elevated)]/40 text-[11px] font-mono text-[var(--wt-muted)] animate-pulse"
        >
          Memuat mesin infografik...
        </div>
      )}
      {!loading && error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded border border-[var(--wt-negative)]/30 bg-[var(--wt-negative)]/5 px-4 text-center">
          <p className="text-xs text-[var(--wt-negative)]">{error}</p>
          <button
            type="button"
            onClick={() => setRetryKey((k) => k + 1)}
            className="wt-btn-secondary !h-7 !px-2.5 text-[11px]"
          >
            Muat Ulang
          </button>
        </div>
      )}
    </div>
  );
}
