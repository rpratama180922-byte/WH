/**
 * WNIE adapter: validated Insight/Narrative objects -> AntV Infographic DSL.
 *
 * Rules (from AntV syntax spec): single main data field per template,
 * two-space indentation, `key value` pairs, `-` array items, semantic icons
 * as space-separated keywords, palette colors as bare hex values.
 * Null-valued metrics are dropped from the visual items — never synthesized.
 */
import { fmtNum, fmtPct, fmtSignedPct } from './metricEngine.ts';
import { AURUM_PALETTE, templateByKind } from './templates.ts';
import type { MetricRef, WnieSpec } from './types.ts';

const ICON_BY_METRIC: Record<string, string> = {
  revenue: 'chart line',
  'net-income': 'wallet',
  'revenue-growth': 'trending up',
  'net-income-growth': 'trending up',
  'gross-margin': 'percent',
  'operating-margin': 'gauge',
  'net-margin': 'percent badge',
  roe: 'target',
  der: 'scale balance',
  'free-cash-flow': 'cash stack',
  eps: 'coin',
  'gross-profit': 'banknote',
  'operating-profit': 'briefcase',
};

function iconFor(metric: MetricRef): string {
  return ICON_BY_METRIC[metric.id] ?? 'chart bar';
}

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Human display string for a metric (unit-aware, honest for nulls). */
export function formatMetricDisplay(metric: MetricRef): string {
  if (metric.value === null || !Number.isFinite(metric.value)) return '—';
  if (metric.unit === '%') return fmtPct(metric.value, 1);
  if (metric.currency === 'IDR') {
    const abs = Math.abs(metric.value);
    if (abs >= 1e12) return `Rp${fmtNum(metric.value / 1e12, 1)} T`;
    if (abs >= 1e9) return `Rp${fmtNum(metric.value / 1e9, 0)} M`;
    return `Rp${fmtNum(metric.value, 0)}`;
  }
  if (metric.unit === 'x') return `${fmtNum(metric.value, 2)}x`;
  return `${fmtNum(metric.value, 2)} ${metric.unit}`.trim();
}

function metricDesc(metric: MetricRef): string {
  const parts = [formatMetricDisplay(metric)];
  if (metric.changePct !== null && metric.changePct !== undefined) {
    parts.push(`${fmtSignedPct(metric.changePct)} vs ${metric.comparison?.label ?? 'periode sebelumnya'}`);
  }
  parts.push(metric.periodLabel);
  return clean(parts.join(' · '));
}

function paletteLine(): string {
  return `theme\n  palette ${AURUM_PALETTE.join(' ')}`;
}

const DRIVER_ORDER = ['revenue', 'gross-profit', 'operating-profit', 'net-income', 'eps'];

export function specToSyntax(spec: WnieSpec): string {
  const template = templateByKind(spec.kind);
  const antvTemplateId = spec.templateId || template.antvTemplate;
  const head = `infographic ${antvTemplateId}`;
  const lines: string[] = [head, 'data', `  title ${clean(spec.title)}`];
  if (spec.subtitle) lines.push(`  desc ${clean(spec.subtitle)}`);

  const usable = spec.metrics.filter((m) => m.value !== null && Number.isFinite(m.value));

  switch (spec.kind) {
    case 'kpi-strip': {
      lines.push('  lists');
      for (const m of usable) {
        lines.push(`    - label ${clean(m.label)}`);
        lines.push(`      desc ${metricDesc(m)}`);
        lines.push(`      icon ${iconFor(m)}`);
      }
      break;
    }
    case 'comparison': {
      const withComparison = usable.filter((m) => m.comparison && m.comparison.value !== null);
      const previousLabel = withComparison[0]?.comparison?.label ?? 'Periode sebelumnya';
      lines.push('  compares');
      lines.push(`    - label ${clean(spec.periodLabel)}`);
      lines.push('      icon calendar');
      lines.push('      children');
      for (const m of withComparison) {
        lines.push(`        - label ${clean(`${m.label}: ${formatMetricDisplay(m)}`)}`);
        lines.push(`          icon ${iconFor(m)}`);
      }
      lines.push(`    - label ${clean(previousLabel)}`);
      lines.push('      icon calendar check');
      lines.push('      children');
      for (const m of withComparison) {
        const prevValue = m.comparison?.value ?? null;
        const prevMetric: MetricRef = { ...m, value: prevValue };
        lines.push(`        - label ${clean(`${m.label}: ${formatMetricDisplay(prevMetric)}`)}`);
        lines.push(`          icon ${iconFor(m)}`);
      }
      break;
    }
    case 'driver-chain': {
      const ordered = DRIVER_ORDER.map((id) => usable.find((m) => m.id === id)).filter(
        (m): m is MetricRef => Boolean(m),
      );
      const items = ordered.length >= 2 ? ordered : usable.slice(0, 6);
      lines.push('  sequences');
      for (const m of items) {
        lines.push(`    - label ${clean(m.label)}`);
        lines.push(`      desc ${metricDesc(m)}`);
        lines.push(`      icon ${iconFor(m)}`);
      }
      lines.push('  order asc');
      break;
    }
    case 'trend':
    case 'composition': {
      lines.push('  values');
      for (const point of spec.series ?? []) {
        if (!Number.isFinite(point.value)) continue;
        if (spec.kind === 'composition' && point.value < 0) continue;
        lines.push(`    - label ${clean(point.label)}`);
        lines.push(`      value ${point.value}`);
      }
      break;
    }
    case 'hierarchy': {
      lines.push('  root');
      lines.push(`    label ${clean(spec.hierarchyRoot?.label ?? spec.title)}`);
      lines.push('    children');
      for (const child of spec.hierarchyRoot?.children ?? []) {
        lines.push(`      - label ${clean(child.label)}`);
      }
      break;
    }
    case 'swot': {
      const bySeverity = (sev: string) => spec.findings.filter((f) => f.severity === sev);
      const roots: Array<{ label: string; icon: string; items: string[] }> = [
        { label: 'Kekuatan', icon: 'trophy', items: bySeverity('positive').map((f) => f.title) },
        { label: 'Kelemahan', icon: 'alert circle', items: bySeverity('negative').map((f) => f.title) },
        {
          label: 'Peluang',
          icon: 'rocket launch',
          items: spec.findings.filter((f) => f.kind === 'operating-leverage' || f.kind === 'growth-acceleration').map((f) => f.title),
        },
        { label: 'Risiko', icon: 'shield alert', items: bySeverity('warning').map((f) => f.title) },
      ];
      lines.push('  compares');
      for (const root of roots) {
        lines.push(`    - label ${root.label}`);
        lines.push(`      icon ${root.icon}`);
        lines.push('      children');
        const items = root.items.length ? root.items : ['Tidak teridentifikasi dari data periode ini'];
        for (const item of items) lines.push(`        - label ${clean(item)}`);
      }
      break;
    }
  }

  lines.push(paletteLine());
  return lines.join('\n');
}
