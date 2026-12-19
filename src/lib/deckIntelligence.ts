import type { UnifiedModuleSpec } from './core/platformArchitecture.ts';

export type DeckMode = 'executive' | 'standard' | 'deep' | 'single' | 'storyline';
export type DeckContextInput = {
  moduleId: string;
  moduleTitle: string;
  activeTab?: string;
  activeTabLabel?: string;
  subject?: string;
  summary?: string;
  metrics?: Array<{ label: string; value: string; source?: string; period?: string; url?: string }>;
  findings?: string[];
  risks?: string[];
  recommendations?: string[];
  evidence?: Array<{ label: string; value: string; source: string; period?: string; url?: string }>;
  generatedAt?: string;
};

type DataPoint = {
  id: string;
  label: string;
  value: string;
  unit?: string;
  period?: string;
  source: string;
  url?: string;
  status: 'observed' | 'calculated' | 'estimate' | 'missing';
  note?: string;
};

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'deck';
}

function nowIso() { return new Date().toISOString(); }

export function buildStorylineSpec(input: {
  module: UnifiedModuleSpec;
  context: DeckContextInput;
  mode: DeckMode;
  audience: string;
  theme: string;
  title?: string;
}) {
  const ts = input.context.generatedAt ?? nowIso();
  const subject = input.context.subject || input.context.activeTabLabel || input.module.title;
  const title = input.title?.trim() || `${input.module.title} — ${subject}`;
  const metrics = input.context.metrics ?? [];
  const evidence = input.context.evidence ?? [];
  const findings = input.context.findings?.length ? input.context.findings : [
    `${subject} menunjukkan sinyal yang perlu dibaca bersama konteks modul ${input.module.code}.`,
    'Kesimpulan hanya boleh memakai data yang tersedia dan terlacak sumbernya.',
  ];
  const risks = input.context.risks?.length ? input.context.risks : ['Data belum lengkap dapat mengubah kesimpulan.', 'Hasil model/proxy bukan jaminan kinerja.'];
  const recs = input.context.recommendations?.length ? input.context.recommendations : ['Validasi bukti utama sebelum keputusan.', 'Lengkapi data yang masih missing sebelum menaikkan keyakinan.'];

  const dataPoints: DataPoint[] = [
    ...metrics.map((m, i) => ({ id: `m${i + 1}`, label: m.label, value: m.value, period: m.period, source: m.source || 'WealthRio module snapshot', url: m.url, status: (m.value.includes('INSUFFICIENT') ? 'missing' : 'observed') as DataPoint['status'] })),
    ...evidence.map((e, i) => ({ id: `e${i + 1}`, label: e.label, value: e.value, period: e.period, source: e.source, url: e.url, status: (e.value.includes('INSUFFICIENT') ? 'missing' : 'observed') as DataPoint['status'] })),
  ];
  if (dataPoints.length === 0) {
    dataPoints.push({ id: 'm1', label: 'Module context', value: input.module.title, source: `WealthRio ${input.module.code}`, status: 'observed', period: ts.slice(0, 10) });
    dataPoints.push({ id: 'm2', label: 'Data availability', value: 'INSUFFICIENT DATA', source: 'WealthRio module snapshot', status: 'missing', note: 'No module metrics were passed to the deck adapter.' });
  }

  const governingThought = `${subject}: keputusan harus didasarkan pada bukti yang tersedia, dengan batasan data dinyatakan eksplisit.`;
  const execBullets = [
    findings[0],
    findings[1] ?? `Konteks utama berasal dari ${input.module.title} (${input.context.activeTabLabel ?? input.module.subTabs[0]?.label ?? 'workspace'}).`,
    `Risiko utama: ${risks[0]}`,
    `Tindakan: ${recs[0]}`,
  ].slice(0, input.mode === 'executive' ? 3 : 5);

  const slides: any[] = [];
  slides.push({ id: 'cover', type: 'cover', title, subtitle: `WealthRio ${input.module.code} • ${input.audience}`, date: ts.slice(0, 10) });
  slides.push({ id: 'exec', type: 'executive_summary', title: 'Executive summary: evidence-backed view and decision implications', governing_thought: governingThought, bullets: execBullets.map((t, i) => ({ label: `Message ${i + 1}`, text: t })) });

  slides.push({
    id: 'context',
    type: 'kpi_overview',
    title: `${subject} context is anchored to ${input.module.code} module evidence`,
    body: {
      metrics: dataPoints.slice(0, 6).map((d) => ({ label: d.label, value: d.value, note: d.source })),
      takeaway: `Source module: ${input.module.title}. Active tab: ${input.context.activeTabLabel ?? input.context.activeTab ?? 'n/a'}.`,
    },
    data_point_ids: dataPoints.slice(0, 6).map((d) => d.id),
  });

  slides.push({
    id: 'findings',
    type: 'bullet_analysis',
    title: findings[0].slice(0, 120) || 'Key findings require evidence-backed interpretation',
    body: { bullets: findings.slice(0, 5).map((f) => ({ text: f })) },
    data_point_ids: dataPoints.slice(0, 3).map((d) => d.id),
  });

  if (input.mode !== 'single') {
    slides.push({
      id: 'risks',
      type: 'risk_matrix',
      title: 'Risks and data limitations can change the conclusion if left unvalidated',
      body: { risks: risks.slice(0, 5).map((r, i) => ({ risk: r, impact: i === 0 ? 'High' : 'Medium', likelihood: 'Medium', mitigation: 'Validate with source data before action' })) },
      data_point_ids: dataPoints.filter((d) => d.status === 'missing').slice(0, 2).map((d) => d.id),
    });
    slides.push({
      id: 'recommendation',
      type: 'recommendation',
      title: 'Next actions should prioritize evidence validation before commitment',
      body: { recommendations: recs.slice(0, 5).map((r) => ({ action: r, owner: 'Research / PM / Risk', timing: 'Next review cycle' })) },
    });
  }

  slides.push({
    id: 'sources',
    type: 'appendix',
    title: 'Evidence register and data-quality notes',
    body: {
      notes: [
        `Generated: ${ts}`,
        `Module: ${input.module.code} — ${input.module.title}`,
        `Mode: ${input.mode}; Audience: ${input.audience}; Theme: ${input.theme}`,
        'Numbers not available from source/context are marked INSUFFICIENT DATA and must not be fabricated.',
      ],
      sources: dataPoints.map((d) => ({ id: d.id, label: d.label, value: d.value, source: d.source, period: d.period ?? '', url: d.url ?? '', status: d.status })),
    },
    data_point_ids: dataPoints.map((d) => d.id),
  });

  return {
    spec_version: '1.0',
    generator: 'wealthrio-universal-deck-intelligence-engine',
    generated_at: ts,
    module: { id: input.module.id, code: input.module.code, title: input.module.title, basePath: input.module.basePath },
    context: { ...input.context, generatedAt: ts },
    presentation: { title, mode: input.mode, audience: input.audience, theme: input.theme, governing_thought: governingThought },
    data_points: dataPoints,
    storyline: { executive_summary: execBullets, next_steps: recs.slice(0, 3) },
    slides,
    quality: {
      evidence_count: dataPoints.length,
      missing_count: dataPoints.filter((d) => d.status === 'missing').length,
      fabricated_numbers: false,
      notes: ['Deterministic spec generated from module context. Missing values are explicit.'],
    },
  };
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function specFilename(moduleCode: string, subject: string) {
  return `WealthRio_${slug(moduleCode)}_${slug(subject)}_${nowIso().slice(0, 10)}.storyline.json`;
}
