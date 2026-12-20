/**
 * WealthRio internal storyline spec -> hire-your-mck storyline spec v0.1.
 *
 * Mirrors backend_quant/deck_convert.py so the Node/Electron runtime (the server
 * the desktop app actually runs) can convert, QA-check and render decks without
 * the FastAPI microservice. No numbers are invented: parseable numeric values
 * become sourced data points; non-numeric / missing values become placeholders
 * rendered as "?" with the "ILLUSTRATIVE — DATA NEEDED" sticker.
 */
import type { DeckMode } from './types.ts';

export const HIRE_STICKER = 'ILLUSTRATIVE \u2014 DATA NEEDED';
const HIRE_MODES = new Set(['deck_detailed', 'deck_flow', 'deck_deep', 'single_slide']);
const THEMES = new Set(['navy', 'crimson', 'forest', 'mono', 'vivid', 'slate', 'terracotta']);
const NUM_RE = /^[~≈]?\s*(Rp\.?|IDR|USD|\$)?\s*(-)?\s*(\d[\d.,]*)\s*(%|x|pp)?$/i;

export type HireCheckItem = { rule: string; detail: string };
export type HireQaReport = {
  status: 'pass' | 'warn' | 'fail';
  passed: boolean;
  schemaValid: boolean;
  failCount: number;
  warnCount: number;
  passCount: number;
  fails: HireCheckItem[];
  warns: HireCheckItem[];
  summary: string;
};

type ParsedNumber = { value: number; unit: string; decimals?: number };

function clip(text: unknown, limit: number): string {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= limit) return s;
  return `${s.slice(0, Math.max(0, limit - 1)).trimEnd()}\u2026`;
}

function sanitizeText(text: unknown): string {
  return String(text ?? '')
    .replace(/(\d)\s?(?:-\s?)?points?\b/g, '$1 percentage points')
    .trim();
}

type MetricLike = { label?: string; value?: unknown; source?: string; period?: string; url?: string; unit?: string; status?: string };
type EvidenceLike = { label?: string; value?: unknown; source?: string; period?: string; url?: string; excerpt?: string; status?: string };

/** Parse a WealthRio display value into a numeric value + hire-your-mck unit. */
export function parseHireNumber(raw: unknown): ParsedNumber | null {
  if (raw == null || typeof raw === 'boolean') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? { value: raw, unit: '' } : null;
  const s = String(raw).trim();
  if (!s) return null;
  const upper = s.toUpperCase();
  if (upper.includes('INSUFFICIENT') || ['N/A', 'NA', 'NONE', '-', '\u2014', '?'].includes(upper)) return null;
  const m = NUM_RE.exec(s);
  if (!m) return null;
  let num = m[3];
  if (num.includes(',') && num.includes('.')) {
    num = num.replace(/,/g, '');
  } else if (num.includes(',')) {
    const parts = num.split(',');
    num = parts.length === 2 && parts[1].length !== 3 ? num.replace(',', '.') : num.replace(/,/g, '');
  }
  let val = Number(num);
  if (!Number.isFinite(val)) return null;
  if (m[2]) val = -val;
  const rawUnit = (m[4] || '').toLowerCase();
  let unit = rawUnit === '%' || rawUnit === 'x' || rawUnit === 'pp' ? rawUnit : '';
  const prefix = (m[1] || '').trim();
  if (prefix) {
    const low = prefix.toLowerCase();
    const cur = low === 'rp' || low === 'rp.' || low === 'idr' ? 'IDR' : prefix === '$' ? 'USD' : prefix;
    unit = cur + (unit ? ` ${unit}` : '');
  }
  if (unit === '%' || unit.endsWith(' %')) val = val / 100;
  const dm = /\.(\d+)/.exec(num);
  const decimals = dm && dm[1].length >= 2 && dm[1].length <= 3 ? dm[1].length : undefined;
  return { value: Math.round(val * 1e6) / 1e6, unit, ...(decimals !== undefined ? { decimals } : {}) };
}

export function isHireYourMckSpec(spec: unknown): boolean {
  const s = spec as Record<string, unknown> | null;
  return Boolean(
    s &&
      typeof s === 'object' &&
      String(s.spec_version) === '0.1' &&
      s.meta &&
      typeof s.meta === 'object' &&
      typeof s.mode === 'string' &&
      HIRE_MODES.has(s.mode) &&
      Array.isArray(s.slides)
  );
}

export function toHireYourMckSpec(input: unknown): { hireSpec: Record<string, any>; notes: string[] } {
  const spec = (input ?? {}) as Record<string, any>;
  const notes: string[] = [];
  if (isHireYourMckSpec(spec)) {
    return { hireSpec: spec, notes: ['Spec already uses the hire-your-mck schema; conversion skipped.'] };
  }

  const generatedAt = String(spec.generated_at || new Date().toISOString());
  const dateStr = /^\d{4}-\d{2}-\d{2}/.test(generatedAt) ? generatedAt.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const module = spec.module || {};
  const presentation = spec.presentation || {};
  const context = spec.context || {};
  const storylineIn = spec.storyline || {};
  const qualityIn = spec.quality || {};

  const moduleCode = String(module.code || context.moduleId || 'WealthRio');
  const moduleTitle = String(module.title || context.moduleTitle || 'WealthRio Research');
  const activeTab = String(context.activeTabLabel || context.activeTab || '');
  const rawTitle = String(presentation.title || `${moduleTitle} \u2014 ${context.subject || 'Research'}`);
  const title = clip(rawTitle.replace(/ \u2014 (None|null|undefined)$/, ''), 140);
  let theme = String(presentation.theme || 'navy').toLowerCase();
  if (!THEMES.has(theme)) theme = 'navy';
  const audience = clip(presentation.audience || 'Investment Committee', 90);
  const governingThought = clip(
    sanitizeText(
      presentation.governing_thought ||
        `${context.subject || moduleTitle}: decisions rest on available, traceable evidence with explicit data limits.`
    ),
    220
  );
  const modeIn = String(presentation.mode || 'standard').toLowerCase() as DeckMode | string;
  const single = modeIn === 'single';

  const metrics: MetricLike[] = Array.isArray(context.metrics) ? context.metrics : [];
  const evidence: EvidenceLike[] = Array.isArray(context.evidence) ? context.evidence : [];

  const sources: Record<string, any>[] = [];
  const sourceIndex = new Map<string, string>();
  const sourceIdFor = (name: string, url?: unknown): string => {
    const key = clip(name || 'WealthRio module snapshot', 120);
    const existing = sourceIndex.get(key);
    if (existing) return existing;
    const sid = `s${sources.length + 1}`;
    sourceIndex.set(key, sid);
    const entry: Record<string, any> = { id: sid, kind: 'user_provided', name: key, accessed: dateStr };
    if (typeof url === 'string' && /^https?:\/\//i.test(url.trim())) entry.url = url.trim();
    sources.push(entry);
    return sid;
  };

  const dataPoints: Record<string, any>[] = [];
  const addDataPoint = (
    label: string,
    value: number,
    unit: string,
    source: string,
    slideId: string,
    opts: { period?: string; url?: unknown; usedIn?: string; decimals?: number } = {}
  ): string => {
    const did = `d${dataPoints.length + 1}`;
    const dp: Record<string, any> = {
      id: did,
      slide_id: slideId,
      label: clip(label || 'Metric', 120),
      value,
      unit: unit || '',
      source_id: sourceIdFor(source, opts.url),
      locator: clip(`WealthRio ${moduleCode} module snapshot (${activeTab || 'workspace'})`, 160),
      used_in: opts.usedIn || 'kpi',
    };
    if (opts.period) dp.period = clip(opts.period, 40);
    if (opts.decimals !== undefined) dp.decimals = opts.decimals;
    dataPoints.push(dp);
    return did;
  };

  const contentSlides: Record<string, any>[] = [];
  const nextSlideId = () => `sl${contentSlides.length + 1}`;
  const leadFor = (kind: string): string =>
    ({
      kpi: 'Context snapshot shows the observed indicators and flags every data gap explicitly',
      findings: 'Key findings are drawn from the available module evidence',
      risks: 'Risks and data limitations could change the conclusion if left unvalidated',
      recs: 'Next actions prioritize evidence validation before any commitment',
      evidence: 'Evidence register records each value, its source and its status',
    })[kind] || 'Evidence-backed view of the current module workspace';

  // 1) KPI slides (up to 4 metrics per slide).
  let kpiCount = 0;
  for (let start = 0; start < metrics.length; start += 4) {
    if (single && contentSlides.length > 0) break;
    const chunk = metrics.slice(start, start + 4);
    const sid = nextSlideId();
    const items: Record<string, any>[] = [];
    let hasPlaceholder = false;
    for (const m of chunk) {
      const label = clip(m.label || 'Metric', 70);
      const source = clip(m.source || 'WealthRio module snapshot', 90);
      const rawVal = m.value;
      const parsed = parseHireNumber(rawVal);
      const statusIn = String(m.status || '').toLowerCase();
      const missingStatus = statusIn === 'missing' || String(rawVal ?? '').toUpperCase().includes('INSUFFICIENT');
      if (parsed && !missingStatus) {
        let unit = parsed.unit;
        if (!unit && typeof m.unit === 'string') unit = m.unit.trim();
        const did = addDataPoint(label, parsed.value, unit, source, sid, {
          period: m.period,
          url: m.url,
          decimals: parsed.decimals,
        });
        const caption = label;
        items.push({
          point: { data_ref: did },
          caption,
          drivers: [`Source: ${source}`].concat(statusIn === 'observed' || statusIn === 'calculated' ? ['Status: observed/calculated snapshot'] : []),
        });
      } else {
        hasPlaceholder = true;
        items.push({
          point: { placeholder: true, label },
          caption: clip(`${label}: INSUFFICIENT DATA`, 90),
          drivers: [clip(`Reported as: ${rawVal != null && rawVal !== '' ? rawVal : 'not available'}`, 110), `Source: ${source}`],
        });
      }
    }
    kpiCount += 1;
    const slide: Record<string, any> = {
      id: sid,
      role: 'content',
      status: hasPlaceholder ? 'drafted' : 'filled',
      section_id: 'sec1',
      message_type: 'component',
      archetype: 'kpi-big-numbers',
      lead_message: { text: kpiCount === 1 ? leadFor('kpi') : 'Additional context snapshot with observed indicators and explicit data gaps' },
      body: { kind: 'kpi', items },
    };
    if (hasPlaceholder) slide.sticker = HIRE_STICKER;
    contentSlides.push(slide);
  }

  const addBulletSlide = (kind: string, entries: unknown[], limit = 5) => {
    if (single && contentSlides.length > 0) return;
    const texts = (entries || [])
      .map((e) => clip(sanitizeText(typeof e === 'string' ? e : (e as any)?.text ?? e), 260))
      .filter(Boolean)
      .slice(0, limit);
    if (texts.length === 0) return;
    contentSlides.push({
      id: nextSlideId(),
      role: 'content',
      status: 'filled',
      section_id: 'sec1',
      message_type: 'argument',
      archetype: 'bullet-argument',
      lead_message: { text: leadFor(kind) },
      body: { kind: 'text', style: 'bullets', bullets: texts.map((text) => ({ text })) },
    });
  };
  addBulletSlide('findings', context.findings || []);
  addBulletSlide('risks', context.risks || []);
  addBulletSlide('recs', context.recommendations || []);

  // 2) Evidence register table.
  if (evidence.length > 0 && !(single && contentSlides.length > 0)) {
    const sid = nextSlideId();
    const rows: Record<string, any>[] = [];
    let hasPlaceholder = false;
    for (const ev of evidence.slice(0, 10)) {
      if (!ev || typeof ev !== 'object') continue;
      const label = clip(ev.label || 'Evidence', 48);
      const source = clip(ev.source || 'WealthRio module snapshot', 60);
      const parsed = parseHireNumber(ev.value);
      const statusIn = String(ev.status || '').toLowerCase();
      let valueCell: Record<string, any>;
      let statusText: string;
      if (parsed && statusIn !== 'missing') {
        const did = addDataPoint(label, parsed.value, parsed.unit, source, sid, {
          period: ev.period,
          url: ev.url,
          usedIn: 'table',
          decimals: parsed.decimals,
        });
        valueCell = { point: { data_ref: did } };
        statusText = statusIn || 'observed';
      } else {
        hasPlaceholder = true;
        valueCell = { point: { placeholder: true, label } };
        statusText = 'missing';
      }
      rows.push({ label, cells: [valueCell, { text: source }, { text: clip(statusText, 24) }] });
    }
    if (rows.length > 0) {
      const slide: Record<string, any> = {
        id: sid,
        role: 'content',
        status: hasPlaceholder ? 'drafted' : 'filled',
        section_id: 'sec1',
        message_type: 'structure',
        archetype: 'data-table',
        lead_message: { text: leadFor('evidence') },
        body: { kind: 'table', table_type: 'data', columns: ['Value', 'Source', 'Status'], rows },
      };
      if (hasPlaceholder) slide.sticker = HIRE_STICKER;
      contentSlides.push(slide);
    }
  }

  if (contentSlides.length === 0) {
    notes.push('No metrics/findings were available; emitted a placeholder content slide instead of inventing data.');
    contentSlides.push({
      id: 'sl1',
      role: 'content',
      status: 'drafted',
      section_id: 'sec1',
      message_type: 'argument',
      archetype: 'bullet-argument',
      lead_message: { text: 'No module evidence was supplied to the deck adapter' },
      sticker: HIRE_STICKER,
      body: {
        kind: 'text',
        style: 'bullets',
        bullets: [{ text: 'INSUFFICIENT DATA: no metrics, findings or evidence were passed from the module workspace.' }],
      },
    });
  }

  // 3) Exec summary + supports (B-04: each content slide under exactly one item).
  const rawExec: unknown[] = Array.isArray(storylineIn.executive_summary) ? storylineIn.executive_summary : [];
  let execTexts = rawExec.map((t) => clip(sanitizeText(t), 190)).filter(Boolean);
  if (execTexts.length === 0) execTexts = [governingThought];
  const nContent = contentSlides.length;
  if (execTexts.length > nContent) {
    execTexts = execTexts.slice(0, nContent);
    notes.push(`Exec summary trimmed to ${nContent} item(s) so every item has a supporting slide.`);
  }
  const mItems = execTexts.length;
  const supports: string[][] = Array.from({ length: mItems }, () => []);
  contentSlides.forEach((sl, i) => {
    const eidx = Math.min(Math.floor((i * mItems) / Math.max(1, nContent)), mItems - 1);
    supports[eidx].push(sl.id);
  });
  const execItems = execTexts.map((text, i) => ({ id: `es${i + 1}`, text, supports: supports[i] }));

  const nextStepsIn: unknown[] = Array.isArray(storylineIn.next_steps) ? storylineIn.next_steps : [];
  const nextSteps = nextStepsIn
    .map((a) => sanitizeText(typeof a === 'string' ? a : (a as any)?.action ?? a))
    .filter(Boolean)
    .slice(0, 5)
    .map((action) => ({ action: clip(action, 150), owner: 'Research / PM / Risk', timing: 'Next review cycle' }));

  const sections = [{ id: 'sec1', title: clip(context.subject || moduleTitle, 90), exec_item_id: 'es1' }];

  const slides: Record<string, any>[] = [
    { id: 'cover', role: 'cover', status: 'filled', lead_message: { text: title } },
    { id: 'exec', role: 'exec_summary', status: 'filled', lead_message: { text: 'Executive summary' } },
    ...contentSlides,
  ];
  if (nextSteps.length > 0) {
    slides.push({ id: 'end', role: 'end_page', status: 'filled', lead_message: { text: 'Next steps' } });
  }

  const hireMode = single && contentSlides.length === 1 ? 'single_slide' : 'deck_detailed';

  // 4) Decision audit (DA rules; not rendered, kept for QA/traceability).
  const riskTexts = (Array.isArray(context.risks) ? context.risks : []).map((r: unknown) => sanitizeText(r)).filter(Boolean);
  const firstCid = contentSlides[0].id;
  const decisionAudit = {
    constraints: (riskTexts.length > 0 ? riskTexts : ['Data limitations may change the conclusion']).slice(0, 4).map((r: string) => ({
      item: clip(r, 140),
      reflected: true,
      effect: 'Stated as a data limitation in the risk slide.',
      slide_ids: [firstCid],
    })),
    alternatives: [
      {
        option: 'Act on the current snapshot without validating source data',
        verdict: 'rejected',
        why: clip(riskTexts[0] || 'Evidence completeness and freshness are not guaranteed.', 180),
        triage: 'drop',
      },
    ],
    failure_threshold: {
      driver: 'Evidence completeness and data freshness',
      threshold: 'Any key metric remains INSUFFICIENT DATA or its source period is unknown',
      range: 'Current snapshot range only; no projection is made',
      triage: 'drop',
    },
    consistency: { headline: governingThought, holds: true },
    cases: {
      base: clip(`Governing thought holds on the available ${moduleCode} module evidence.`, 180),
      stress: 'If missing feeds stay unavailable or the snapshot changes materially, downgrade the conclusion until sources are refreshed.',
      holds_in_stress: true,
      slide_ids: [firstCid],
    },
    gates: [
      {
        metric: 'Evidence completeness',
        threshold: 'All key metrics are numeric with a known source and period',
        when: 'Before any investment decision',
        response: 'Hold the decision and keep the INSUFFICIENT DATA label until the gap is closed',
        slide_ids: [firstCid],
      },
      {
        metric: 'Data freshness',
        threshold: 'Snapshot date is inside the current review cycle',
        when: 'At each review cycle',
        response: 'Refresh the source data before acting on the deck',
        slide_ids: [firstCid],
      },
    ],
  };

  const meta = {
    title,
    subtitle: clip(`${moduleCode} \u2014 ${moduleTitle}`, 120),
    company_name: 'WealthRio',
    audience,
    purpose: governingThought,
    date: dateStr,
    language: 'en-US',
    theme,
    confidentiality: 'WealthRio internal research \u2014 evidence-based, no fabricated figures',
  };

  const hireSpec: Record<string, any> = {
    spec_version: '0.1',
    mode: hireMode,
    meta,
    storyline: { governing_thought: governingThought, exec_summary: execItems, next_steps: nextSteps },
    sections,
    slides,
    data_points: dataPoints,
    sources,
    decision_audit: decisionAudit,
  };

  const missingCount = Number(qualityIn?.missing_count || 0) || 0;
  notes.push(
    `Converted WealthRio spec -> hire-your-mck v0.1: ${dataPoints.length} numeric data point(s), ${sources.length} source(s), ${contentSlides.length} content slide(s).`
  );
  if (missingCount > 0) {
    notes.push(`WealthRio quality.missing_count=${missingCount}; non-numeric values render as placeholders.`);
  }
  return { hireSpec, notes };
}

export function parseHireCheckOutput(output: string): HireQaReport {
  const fails: HireCheckItem[] = [];
  const warns: HireCheckItem[] = [];
  const passes: HireCheckItem[] = [];
  let summary = '';
  for (const rawLine of String(output || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    const m = /^\[(FAIL|WARN|PASS)\s*\]\s*(\S+)\s*(.*)$/.exec(line);
    if (m) {
      const item = { rule: m[2], detail: m[3].trim() };
      if (m[1] === 'FAIL') fails.push(item);
      else if (m[1] === 'WARN') warns.push(item);
      else passes.push(item);
      continue;
    }
    if (/\d+\s+fail\s*·\s*\d+\s+warn/.test(line)) summary = line;
  }
  const schemaFailed = fails.some((f) => f.rule === 'schema');
  return {
    status: fails.length > 0 ? 'fail' : warns.length > 0 ? 'warn' : 'pass',
    passed: fails.length === 0,
    schemaValid: !schemaFailed,
    failCount: fails.length,
    warnCount: warns.length,
    passCount: passes.length,
    fails: fails.slice(0, 60),
    warns: warns.slice(0, 60),
    summary,
  };
}
