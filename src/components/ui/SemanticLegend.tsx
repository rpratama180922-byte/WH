import React from 'react';
import { Link } from 'react-router-dom';
import { Info, ChevronDown } from 'lucide-react';
import {
  SEMANTIC_LEGEND_TOKENS,
  type SemanticLegendKey,
} from '../../lib/designTokens.ts';

/**
 * Geometric shape + color indicator (WCAG 1.4.1 compliant: never relies on color alone).
 */
export function LegendShapeMarker({
  type,
  size = 10,
}: {
  type: SemanticLegendKey;
  size?: number;
}) {
  const token = SEMANTIC_LEGEND_TOKENS[type];
  const color = token.cssDotVar;

  if (token.shape === 'diamond') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <polygon points="6,1 11,6 6,11 1,6" fill={color} />
      </svg>
    );
  }
  if (token.shape === 'square') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <rect x="2" y="2" width="8" height="8" rx="1.5" fill={color} />
      </svg>
    );
  }
  if (token.shape === 'triangle') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <polygon points="6,1.2 11,10.5 1,10.5" fill={color} />
      </svg>
    );
  }
  if (token.shape === 'hexagon') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <polygon points="6,1 10.6,3.5 10.6,8.5 6,11 1.4,8.5 1.4,3.5" fill={color} />
      </svg>
    );
  }
  if (token.shape === 'ring') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <circle cx="6" cy="6" r="4" fill="none" stroke={color} strokeWidth="2.4" />
      </svg>
    );
  }
  if (token.shape === 'spark') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <path d="M6 0.8L7.4 4.6L11.2 6L7.4 7.4L6 11.2L4.6 7.4L0.8 6L4.6 4.6Z" fill={color} />
      </svg>
    );
  }
  // Default: filled circle ('live')
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
      <circle cx="6" cy="6" r="4.5" fill={color} />
    </svg>
  );
}

/**
 * Compact semantic chip for inline metric headers, cards, and chart badges.
 */
export function SemanticLegendBadge({
  type,
  label,
  title,
  compact = false,
}: {
  type: SemanticLegendKey;
  label?: string;
  title?: string;
  compact?: boolean;
}) {
  const token = SEMANTIC_LEGEND_TOKENS[type];
  return (
    <span
      title={title ?? `${token.label} (${token.colorName}): ${token.description}`}
      className={`wt-legend-chip ${compact ? '!py-0.5 !px-2 !text-[10px]' : ''}`}
      style={{
        color: token.cssFgVar,
        backgroundColor: token.cssBgVar,
        borderColor: token.cssBorderVar,
      }}
    >
      <LegendShapeMarker type={type} size={compact ? 8 : 10} />
      <span>{label ?? (compact ? token.shortLabel : token.label)}</span>
    </span>
  );
}

export interface SemanticLegendEntry {
  type: SemanticLegendKey;
  label?: string;
  note?: string;
}

/**
 * Compact, noise-reduced visual legend bar placed ONLY on relevant analytical modules.
 * Uses native <details> disclosure for optional detailed explanation per Modern Web Guidance.
 */
export function SemanticLegendBar({
  items,
  contextLabel = 'Legenda Visual Modul',
  showGuideLink = true,
  className = '',
}: {
  items: Array<SemanticLegendKey | SemanticLegendEntry>;
  contextLabel?: string;
  showGuideLink?: boolean;
  className?: string;
}) {
  const normalized: SemanticLegendEntry[] = items.map((item) =>
    typeof item === 'string' ? { type: item } : item
  );

  return (
    <aside
      aria-label={contextLabel}
      className={`wt-legend-bar px-3 sm:px-3.5 py-2 text-[11px] ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[var(--wt-muted)] mr-0.5">
            <Info className="w-3.5 h-3.5 text-[var(--wt-blue)]" aria-hidden="true" />
            <span>{contextLabel}</span>
          </span>
          {normalized.map((entry) => {
            const token = SEMANTIC_LEGEND_TOKENS[entry.type];
            return (
              <SemanticLegendBadge
                key={`${entry.type}-${entry.label ?? ''}`}
                type={entry.type}
                label={entry.label ?? token.label}
                title={entry.note ?? token.description}
                compact
              />
            );
          })}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <details className="group relative">
            <summary className="list-none cursor-pointer inline-flex items-center gap-1 text-[10.5px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] select-none">
              <span>Arti Warna</span>
              <ChevronDown className="w-3 h-3 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="mt-2 sm:absolute sm:right-0 sm:z-30 sm:w-80 rounded-lg border border-[var(--wt-border-strong)] bg-[var(--wt-surface)] p-3 shadow-lg space-y-2">
              {normalized.map((entry) => {
                const token = SEMANTIC_LEGEND_TOKENS[entry.type];
                return (
                  <div key={`detail-${entry.type}-${entry.label ?? ''}`} className="flex items-start gap-2 text-[11px]">
                    <span className="mt-0.5">
                      <LegendShapeMarker type={entry.type} size={11} />
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--wt-text)]">
                        {entry.label ?? token.label}{' '}
                        <span className="font-normal text-[var(--wt-muted)]">({token.colorName})</span>
                      </div>
                      <p className="text-[10.5px] text-[var(--wt-muted)] leading-snug">
                        {entry.note ?? token.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </details>

          {showGuideLink && (
            <Link
              to="/visual-legend"
              className="text-[10.5px] font-semibold text-[var(--wt-blue)] hover:underline whitespace-nowrap"
            >
              Modul Legenda →
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}
