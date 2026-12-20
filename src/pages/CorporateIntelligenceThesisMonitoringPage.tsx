import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ClipboardCheck,
  Download,
  FlaskConical,
  GitBranch,
  Network,
  Play,
  Scale,
  ShieldAlert,
  TrendingUp,
  X,
} from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { useQuantLab } from '../context/QuantLabContext.tsx';
import { fetchJson } from '../lib/apiClient.ts';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialBarChart, FinancialLineChart } from '../components/charts/index.ts';
import { buildYearFinancials } from '../lib/financialDnaIntelligence.ts';
import {
  buildCorporateGraph,
  buildCorporateIntelligence,
  buildSimulatedCorporateDataset,
  classifyRelationshipEvidence,
  extractEventsFromText,
  type CorporateEntityInput,
  type CorporateEventInput,
  type CorporateRelationshipInput,
  type EntityType,
  type ManagementClaimInput,
  type RelationType,
  type ThesisInput,
} from '../lib/corporateIntelligence.ts';

type PanelId = 'relationships' | 'signals' | 'narrative' | 'thesis' | 'contagion';
type BadgeTone = 'positive' | 'negative' | 'warning' | 'info' | 'neutral';

const RELATION_TYPES: RelationType[] = [
  'OWNS', 'AFFILIATED_WITH', 'DIRECTOR_OF', 'COMMISSIONER_OF', 'HAS_CONTRACT_WITH',
  'SUPPLIES_TO', 'PURCHASES_FROM', 'PARTICIPATES_IN_PROJECT', 'LOCATED_NEAR',
  'RELATED_PARTY_TRANSACTION', 'FORMERLY_CONNECTED_TO',
];
const ENTITY_TYPES: EntityType[] = [
  'LISTED_COMPANY', 'PRIVATE_COMPANY', 'SUBSIDIARY', 'DIRECTOR', 'COMMISSIONER',
  'SHAREHOLDER', 'SUPPLIER', 'CUSTOMER', 'CONTRACTOR', 'PROJECT', 'FACILITY',
  'COMMODITY', 'GOVERNMENT_INSTITUTION',
];
const CLAIM_CATEGORIES = [
  'Revenue Growth', 'Expansion / Capacity', 'Production', 'Cost Efficiency', 'Demand / Export',
  'Pricing Power', 'Market Share', 'Capital Expenditure', 'Operational Efficiency',
  'Debt Reduction', 'Sustainability', 'Business Outlook',
];
const THESES_KEY = 'wr-citm-theses-v1';
const THESIS_HISTORY_KEY = 'wr-citm-thesis-history-v1';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

function classTone(cls: string): BadgeTone {
  if (cls === 'VERIFIED') return 'positive';
  if (cls === 'INDICATED') return 'warning';
  return 'info';
}

function thesisTone(status: string): BadgeTone {
  if (status === 'Strongly Supported' || status === 'Supported') return 'positive';
  if (status === 'Invalidated') return 'negative';
  if (status === 'Weakening') return 'warning';
  return 'neutral';
}

function downloadJson(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface DrawerContent {
  title: string;
  kind: string;
  lines: Array<[string, string]>;
}

export function CorporateIntelligenceThesisMonitoringPage({ symbol }: { symbol: string }) {
  const { stocks, theses: journalTheses, apiFetch } = useTerminal();
  const { setActiveSymbol } = useQuantLab();
  const [panel, setPanel] = useState<PanelId>('relationships');
  const [mode, setMode] = useState<'REAL' | 'SIM'>('REAL');
  const [detail, setDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [workspace, setWorkspace] = useState<any | null>(null);
  const [newsItems, setNewsItems] = useState<any[]>([]);
  const [drawer, setDrawer] = useState<DrawerContent | null>(null);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [pythonState, setPythonState] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; message?: string; data?: any }>({ status: 'idle' });
  const [maxDepth, setMaxDepth] = useState<string>('2');
  const [classFilter, setClassFilter] = useState<Record<string, boolean>>({ VERIFIED: true, INDICATED: true, HYPOTHESIS: true });
  const [dateRange, setDateRange] = useState<string>('ALL');
  const [contagionEventId, setContagionEventId] = useState<string | null>(null);
  const [selectedThesisId, setSelectedThesisId] = useState<string | null>(null);

  const [userRelationships, setUserRelationships] = useState<CorporateRelationshipInput[]>([]);
  const [userEvents, setUserEvents] = useState<CorporateEventInput[]>([]);
  const [userClaims, setUserClaims] = useState<ManagementClaimInput[]>([]);
  const [localTheses, setLocalTheses] = useState<ThesisInput[]>(() => loadJson<ThesisInput[]>(THESES_KEY, []));
  const [thesisHistory, setThesisHistory] = useState<Record<string, Array<{ date: string; index: number; status: string }>>>(() => {
    try { return JSON.parse(window.localStorage.getItem(THESIS_HISTORY_KEY) ?? '{}'); } catch { return {}; }
  });

  const [relForm, setRelForm] = useState({ targetName: '', targetType: 'PRIVATE_COMPANY' as EntityType, relationType: 'HAS_CONTRACT_WITH' as RelationType, tier: '3', explicit: false, excerpt: '', source: '' });
  const [eventForm, setEventForm] = useState({ text: '', source: '', publishedAt: new Date().toISOString().slice(0, 10) });
  const [eventDrafts, setEventDrafts] = useState<CorporateEventInput[]>([]);
  const [claimForm, setClaimForm] = useState({ statement: '', category: 'Business Outlook', speaker: '', publicationDate: new Date().toISOString().slice(0, 10), sourceDocument: '' });
  const [thesisForm, setThesisForm] = useState({ title: '', statement: '', horizon: '12 bulan', supporting: '', weakening: '', invalidation: '' });

  const isSim = mode === 'SIM';
  const effectiveSymbol = isSim ? 'ARN' : symbol.toUpperCase();

  useEffect(() => {
    try { window.localStorage.setItem(THESES_KEY, JSON.stringify(localTheses)); } catch { /* ignore */ }
  }, [localTheses]);
  useEffect(() => {
    try { window.localStorage.setItem(THESIS_HISTORY_KEY, JSON.stringify(thesisHistory)); } catch { /* ignore */ }
  }, [thesisHistory]);

  useEffect(() => {
    if (isSim) return;
    let alive = true;
    setDetailLoading(true);
    setDetailError(null);
    fetchJson<any>(`/api/market/stocks/${encodeURIComponent(symbol)}`)
      .then((d) => { if (alive) setDetail(d); })
      .catch((e: any) => { if (alive) setDetailError(e?.message ?? 'Gagal memuat profil emiten.'); })
      .finally(() => { if (alive) setDetailLoading(false); });
    apiFetch<any>(`/api/v1/corporate-intelligence/workspace/${encodeURIComponent(symbol)}`)
      .then((d) => { if (alive) setWorkspace(d); })
      .catch(() => { if (alive) setWorkspace(null); });
    fetchJson<any>(`/api/smart-money/news?symbol=${encodeURIComponent(symbol)}`)
      .then((d) => {
        if (!alive) return;
        const arr = Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : Array.isArray(d?.news) ? d.news : [];
        setNewsItems(arr.slice(0, 15));
      })
      .catch(() => { if (alive) setNewsItems([]); });
    return () => { alive = false; };
  }, [symbol, isSim, refreshTick, apiFetch]);

  const stock = useMemo(() => stocks.find((s) => s.symbol === effectiveSymbol) ?? null, [stocks, effectiveSymbol]);

  const assembled = useMemo(() => {
    if (isSim) {
      const sim = buildSimulatedCorporateDataset();
      const years = [
        { year: 2023, revenue: 1400, capex: 110, operatingMarginPct: 16, totalDebt: 480 },
        { year: 2024, revenue: 1500, capex: 120, operatingMarginPct: 15, totalDebt: 500 },
        { year: 2025, revenue: 1350, capex: 200, operatingMarginPct: 14, totalDebt: 560 },
      ] as any[];
      return {
        companyName: 'PT Aruna Mineral Tbk (fiktif)',
        sector: 'Tambang (simulasi)',
        entities: sim.entities,
        relationships: [...sim.relationships, ...userRelationships],
        events: [...sim.events, ...userEvents],
        claims: [...sim.claims, ...userClaims],
        years,
        theses: [...localTheses.filter((t) => (t as any).symbol === 'ARN'), ...sim.theses],
        metrics: new Map<string, number | null>([['REVENUE_GROWTH', -10], ['OPERATING_MARGIN', 14], ['CAPEX', 200]]),
        classification: 'SIMULATED' as const,
      };
    }

    const statements = (detail?.financials?.statements ?? detail?.statements ?? []) as any[];
    const ratios = (detail?.financials?.ratios ?? detail?.ratios ?? []) as any[];
    const years = buildYearFinancials(statements, ratios);
    const rootKey = effectiveSymbol;
    const entities: CorporateEntityInput[] = [
      { key: rootKey, name: detail?.asset?.name ?? stock?.name ?? effectiveSymbol, type: 'LISTED_COMPANY', sector: detail?.asset?.sectorName ?? stock?.sectorName ?? null, ticker: effectiveSymbol },
    ];
    const derivedRelationships: CorporateRelationshipInput[] = [];
    const derivedEvidence = (label: string, excerpt: string): CorporateRelationshipInput['evidence'][number] => ({
      id: `derived-${label}`, label, source: 'Profil emiten (API pasar WealthRio)', tier: 1, excerpt, explicit: true,
    });
    const shareholders: any[] = detail?.shareholders ?? [];
    shareholders.slice(0, 12).forEach((sh, i) => {
      const key = `SH-${i}`;
      entities.push({ key, name: String(sh.shareholderName ?? sh.name ?? `Pemegang saham ${i + 1}`), type: 'SHAREHOLDER' });
      derivedRelationships.push({
        id: `derived-sh-${i}`, sourceKey: key, targetKey: rootKey, relationType: 'OWNS',
        classification: 'VERIFIED', confidence: 0.9,
        evidence: [derivedEvidence('shareholders', `Kepemilikan ${sh.ownershipPct ?? '?'}% menurut daftar pemegang saham (sumber: API pasar).`)],
      });
    });
    const management: any[] = detail?.profile?.management ?? [];
    management.slice(0, 16).forEach((p, i) => {
      const pos = String(p.position ?? '');
      const isCommissioner = /komisaris/i.test(pos);
      const key = `PER-${i}`;
      entities.push({ key, name: String(p.name ?? `Person ${i + 1}`), type: isCommissioner ? 'COMMISSIONER' : 'DIRECTOR' });
      derivedRelationships.push({
        id: `derived-per-${i}`, sourceKey: key, targetKey: rootKey,
        relationType: isCommissioner ? 'COMMISSIONER_OF' : 'DIRECTOR_OF',
        classification: 'VERIFIED', confidence: 0.9,
        evidence: [derivedEvidence('profile', `${p.name} — ${pos} menurut profil perusahaan.`)],
      });
    });
    const subsidiaries: any[] = detail?.profile?.subsidiaries ?? [];
    subsidiaries.slice(0, 12).forEach((sub, i) => {
      const key = `SUB-${i}`;
      entities.push({ key, name: String(sub.name ?? `Entitas ${i + 1}`), type: 'SUBSIDIARY' });
      derivedRelationships.push({
        id: `derived-sub-${i}`, sourceKey: rootKey, targetKey: key, targetName: String(sub.name ?? ''), targetType: 'SUBSIDIARY',
        relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.9,
        evidence: [derivedEvidence('subsidiaries', `Kepemilikan ${sub.ownershipPct ?? '?'}% menurut profil perusahaan.`)],
      });
    });
    const sectorPeers = stocks.filter((s) => s.symbol !== effectiveSymbol && stock && s.sectorName === stock.sectorName).slice(0, 10);
    for (const p of sectorPeers) {
      entities.push({ key: p.symbol, name: p.name, type: 'LISTED_COMPANY', sector: p.sectorName, ticker: p.symbol });
    }

    const storedRelationships: CorporateRelationshipInput[] = (workspace?.relationships ?? []).map((r: any) => ({
      id: r.id, sourceKey: r.sourceKey, targetKey: r.targetKey, targetName: r.targetName ?? null, targetType: r.targetType ?? null,
      relationType: r.relationType, classification: r.classification, confidence: r.confidence ?? null,
      evidence: Array.isArray(r.evidenceJson) ? r.evidenceJson : [], validFrom: r.validFrom ?? null, validUntil: r.validUntil ?? null,
    }));
    const storedEvents: CorporateEventInput[] = (workspace?.events ?? []).map((e: any) => ({
      id: e.id, entityKey: e.entityKey, title: e.title, kind: e.kind, eventDate: e.eventDate ?? null,
      publicationDate: e.publicationDate ?? null, source: e.sourceName, sourceUrl: e.sourceUrl ?? null,
      excerpt: e.excerpt ?? '', confidence: e.confidence ?? null, verificationStatus: e.verificationStatus ?? 'PENDING',
      financialImplication: e.financialImplication ?? null, projectTag: e.projectTag ?? null, polarity: e.polarity ?? 'UNKNOWN', dataMode: e.dataMode ?? 'REAL',
    }));
    const storedClaims: ManagementClaimInput[] = (workspace?.narratives ?? []).map((n: any) => ({
      id: n.id, entityKey: n.entityKey, statement: n.statement, category: n.category, speaker: n.speaker ?? null,
      publicationDate: String(n.publicationDate).slice(0, 10), reportingPeriod: n.reportingPeriod ?? null,
      sourceDocument: n.sourceDocument, sourceUrl: n.sourceUrl ?? null,
    }));

    const corpActionEvents: CorporateEventInput[] = ((detail?.corporateActions ?? []) as any[]).slice(0, 15).map((a: any, i: number) => ({
      id: `CA-${i}`, entityKey: rootKey,
      title: String(a.actionType ?? a.type ?? a.title ?? 'Aksi korporasi'),
      kind: /akuisisi|merger/i.test(String(a.actionType ?? a.type ?? '')) ? 'Acquisition' : 'Other Corporate Event' as any,
      eventDate: a.effectiveDate ?? a.date ?? null, publicationDate: a.effectiveDate ?? a.date ?? null,
      source: 'API pasar — corporate actions', tier: 2, excerpt: String(a.actionType ?? a.type ?? 'Aksi korporasi tercatat pada API pasar.'),
      confidence: 0.8, verificationStatus: 'VERIFIED' as const, polarity: 'UNKNOWN' as const,
    }));
    const newsEvents: CorporateEventInput[] = newsItems.flatMap((n: any, i: number) => {
      const title = String(n.title ?? n.headline ?? '');
      if (!title) return [];
      return extractEventsFromText({
        text: `${title}. ${String(n.summary ?? n.excerpt ?? '')}`,
        entityKey: rootKey, source: String(n.sourceName ?? n.source ?? 'RSS news'),
        tier: 3, sourceUrl: n.url ?? null, publishedAt: n.publishedAt ?? n.pubDate ?? null,
        idPrefix: `NEWS-${i}`,
      }).map((e) => ({ ...e, verificationStatus: 'PENDING' as const }));
    });

    const relationships = [...derivedRelationships, ...storedRelationships, ...userRelationships];
    const events = [...storedEvents, ...corpActionEvents, ...newsEvents, ...userEvents];
    const claims = [...storedClaims, ...userClaims];

    const latest = years[years.length - 1];
    const prev = years[years.length - 2];
    const metrics = new Map<string, number | null>([
      ['REVENUE_GROWTH', latest && prev && latest.revenue != null && prev.revenue ? ((latest.revenue - prev.revenue) / Math.abs(prev.revenue)) * 100 : null],
      ['OPERATING_MARGIN', latest?.operatingMarginPct ?? null],
      ['CAPEX', latest?.capex ?? null],
      ['TOTAL_DEBT', latest?.totalDebt ?? null],
    ]);

    const journalMapped: ThesisInput[] = (journalTheses ?? [])
      .filter((t) => (t.symbol ?? '').toUpperCase() === effectiveSymbol)
      .map((t) => ({ id: t.id, title: t.title, statement: t.entryRationale || t.title, horizon: t.horizon, conditions: [] }));
    const localMapped = localTheses.filter((t) => (t as any).symbol === effectiveSymbol || !(t as any).symbol);

    return {
      companyName: detail?.asset?.name ?? stock?.name ?? effectiveSymbol,
      sector: detail?.asset?.sectorName ?? stock?.sectorName ?? null,
      entities,
      relationships,
      events,
      claims,
      years,
      theses: [...localMapped, ...journalMapped],
      metrics,
      classification: 'REAL' as const,
    };
  }, [isSim, detail, stock, workspace, newsItems, userRelationships, userEvents, userClaims, localTheses, journalTheses, effectiveSymbol]);

  const dateFilteredEvents = useMemo(() => {
    if (dateRange === 'ALL') return assembled.events;
    const days = Number(dateRange);
    if (!Number.isFinite(days)) return assembled.events;
    const cutoff = Date.now() - days * 86_400_000;
    return assembled.events.filter((e) => {
      const t = Date.parse(e.eventDate ?? e.publicationDate ?? '');
      return Number.isFinite(t) ? t >= cutoff : true;
    });
  }, [assembled.events, dateRange]);

  const effectiveContagionId = contagionEventId ?? (isSim ? 'SIM-X5' : dateFilteredEvents.find((e) => e.polarity === 'NEGATIVE')?.id ?? dateFilteredEvents[0]?.id ?? null);

  const result = useMemo(
    () =>
      buildCorporateIntelligence({
        symbol: effectiveSymbol,
        companyName: assembled.companyName,
        sector: assembled.sector,
        entities: assembled.entities,
        relationships: assembled.relationships,
        events: dateFilteredEvents,
        claims: assembled.claims,
        years: assembled.years as any,
        theses: assembled.theses,
        metrics: assembled.metrics,
        contagionEventId: effectiveContagionId,
        maxDepth: Number(maxDepth) || 2,
        dataMode: isSim ? 'SIMULATED' : 'REAL',
        now: new Date().toISOString(),
      }),
    [effectiveSymbol, assembled, dateFilteredEvents, effectiveContagionId, maxDepth, isSim]
  );

  const filteredRelationships = useMemo(
    () => assembled.relationships.filter((r) => classFilter[r.classification] !== false),
    [assembled.relationships, classFilter]
  );
  const displayGraph = useMemo(
    () => buildCorporateGraph({ entities: assembled.entities, relationships: filteredRelationships, rootKey: effectiveSymbol, maxDepth: Number(maxDepth) || 2 }),
    [assembled.entities, filteredRelationships, effectiveSymbol, maxDepth]
  );

  useEffect(() => {
    if (isSim) return;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSim]);

  const selectedThesis = assembled.theses.find((t) => t.id === selectedThesisId) ?? assembled.theses[0] ?? null;

  async function persistRelationship(r: CorporateRelationshipInput) {
    if (isSim) return;
    try {
      await apiFetch(`/api/v1/corporate-intelligence/relationships/${encodeURIComponent(effectiveSymbol)}`, {
        method: 'POST',
        body: JSON.stringify({
          sourceKey: r.sourceKey, targetKey: r.targetKey, targetName: r.targetName ?? null, targetType: r.targetType ?? r.targetKey,
          relationType: r.relationType, classification: r.classification, confidence: r.confidence,
          validFrom: r.validFrom ?? null, validUntil: r.validUntil ?? null, evidence: r.evidence,
        }),
      });
    } catch { /* lokal tetap berlaku */ }
  }

  async function handleAddRelationship(ev: React.FormEvent) {
    ev.preventDefault();
    if (!relForm.targetName.trim() || !relForm.excerpt.trim()) {
      setSaveStatus('Nama entitas tujuan dan kutipan bukti wajib diisi — relasi tanpa evidence tidak disimpan.');
      return;
    }
    const tier = Number(relForm.tier) as 1 | 2 | 3 | 4;
    const evidence = [{
      id: `user-ev-${Date.now()}`, label: relForm.excerpt.slice(0, 200), source: relForm.source || 'Input pengguna',
      tier, excerpt: relForm.excerpt.slice(0, 500), explicit: relForm.explicit,
    }];
    const cls = classifyRelationshipEvidence(evidence as any);
    const targetKey = relForm.targetName.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 40);
    const rel: CorporateRelationshipInput = {
      id: `USER-REL-${Date.now().toString(36)}`,
      sourceKey: effectiveSymbol, targetKey, targetName: relForm.targetName.trim(), targetType: relForm.targetType,
      relationType: relForm.relationType, classification: cls.classification, confidence: cls.confidence,
      evidence: evidence as any, dataMode: isSim ? 'SIMULATED' : 'REAL',
    };
    setUserRelationships((prev) => [rel, ...prev]);
    await persistRelationship(rel);
    setSaveStatus(`Relasi disimpan sebagai ${cls.classification} (confidence ${cls.confidence ?? '—'}): ${cls.rationale}`);
    setRelForm({ targetName: '', targetType: 'PRIVATE_COMPANY', relationType: 'HAS_CONTRACT_WITH', tier: '3', explicit: false, excerpt: '', source: '' });
  }

  function handleExtractEvents(ev: React.FormEvent) {
    ev.preventDefault();
    const drafts = extractEventsFromText({
      text: eventForm.text, entityKey: effectiveSymbol, source: eventForm.source || 'Input pengguna',
      tier: 3, publishedAt: eventForm.publishedAt, idPrefix: `USER-EV-${Date.now().toString(36)}`,
      dataMode: isSim ? 'SIMULATED' : 'REAL',
    });
    setEventDrafts(drafts);
    setSaveStatus(drafts.length ? `${drafts.length} draft event terekstraksi — periksa kutipan sebelum menyimpan.` : 'Tidak ada kalimat dengan kata kunci event yang dikenali.');
  }

  async function handleSaveEventDraft(draft: CorporateEventInput) {
    setUserEvents((prev) => [draft, ...prev]);
    setEventDrafts((prev) => prev.filter((d) => d !== draft));
    if (!isSim) {
      try {
        await apiFetch(`/api/v1/corporate-intelligence/events/${encodeURIComponent(effectiveSymbol)}`, {
          method: 'POST',
          body: JSON.stringify({
            entityKey: draft.entityKey, title: draft.title, kind: draft.kind,
            eventDate: draft.eventDate, publicationDate: draft.publicationDate,
            sourceName: draft.source, sourceUrl: draft.sourceUrl, excerpt: draft.excerpt,
            confidence: draft.confidence, verificationStatus: draft.verificationStatus,
            financialImplication: draft.financialImplication, projectTag: draft.projectTag,
            polarity: draft.polarity, dataMode: draft.dataMode ?? 'REAL',
          }),
        });
        setSaveStatus('Event draft disimpan ke database (PENDING — perlu verifikasi).');
        setRefreshTick((t) => t + 1);
      } catch {
        setSaveStatus('Event tersimpan lokal; penyimpanan database belum berhasil.');
      }
    } else {
      setSaveStatus('Event simulasi ditambahkan lokal (mode demo tidak disimpan ke DB).');
    }
  }

  async function handleAddClaim(ev: React.FormEvent) {
    ev.preventDefault();
    if (!claimForm.statement.trim() || !claimForm.sourceDocument.trim()) {
      setSaveStatus('Pernyataan dan dokumen sumber wajib diisi.');
      return;
    }
    const claim: ManagementClaimInput = {
      id: `USER-CL-${Date.now().toString(36)}`, entityKey: effectiveSymbol,
      statement: claimForm.statement.trim(), category: claimForm.category,
      publicationDate: claimForm.publicationDate, sourceDocument: claimForm.sourceDocument.trim(),
    };
    setUserClaims((prev) => [claim, ...prev]);
    if (!isSim) {
      try {
        await apiFetch(`/api/v1/corporate-intelligence/narratives/${encodeURIComponent(effectiveSymbol)}`, {
          method: 'POST',
          body: JSON.stringify({
            entityKey: effectiveSymbol, statement: claim.statement, category: claim.category,
            speaker: claimForm.speaker || null, publicationDate: claim.publicationDate,
            sourceDocument: claim.sourceDocument,
          }),
        });
        setSaveStatus('Klaim manajemen tersimpan ke database.');
        setRefreshTick((t) => t + 1);
      } catch { setSaveStatus('Klaim tersimpan lokal; database belum terjangkau.'); }
    }
    setClaimForm({ statement: '', category: 'Business Outlook', speaker: '', publicationDate: new Date().toISOString().slice(0, 10), sourceDocument: '' });
  }

  function conditionsFromLines(text: string, kind: 'SUPPORTING' | 'WEAKENING' | 'INVALIDATION'): ThesisInput['conditions'] {
    return text.split('\n').map((s) => s.trim()).filter(Boolean).map((label, i) => {
      const words = label.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4);
      return { id: `${kind}-${Date.now().toString(36)}-${i}`, label, kind, keywords: words.slice(0, 4) };
    });
  }

  function handleSaveThesis(ev: React.FormEvent) {
    ev.preventDefault();
    if (!thesisForm.title.trim() || !thesisForm.statement.trim()) {
      setSaveStatus('Judul dan pernyataan thesis wajib diisi.');
      return;
    }
    const conditions = [
      ...conditionsFromLines(thesisForm.supporting, 'SUPPORTING'),
      ...conditionsFromLines(thesisForm.weakening, 'WEAKENING'),
      ...conditionsFromLines(thesisForm.invalidation, 'INVALIDATION'),
    ];
    if (!conditions.length) {
      setSaveStatus('Tambahkan minimal satu kondisi (keywords dari label akan dicocokkan ke event).');
      return;
    }
    const thesis: ThesisInput & { symbol: string } = {
      id: `THESIS-${Date.now().toString(36)}`, symbol: effectiveSymbol,
      title: thesisForm.title.trim(), statement: thesisForm.statement.trim(), horizon: thesisForm.horizon,
      conditions,
    } as any;
    setLocalTheses((prev) => [thesis, ...prev]);
    setSelectedThesisId(thesis.id);
    setThesisForm({ title: '', statement: '', horizon: '12 bulan', supporting: '', weakening: '', invalidation: '' });
    setSaveStatus('Thesis tersimpan lokal dan langsung dievaluasi terhadap bukti terkini.');
    setPanel('thesis');
  }

  async function handleSaveRun() {
    if (isSim) { setSaveStatus('Run simulasi tidak disimpan ke database.'); return; }
    try {
      await apiFetch(`/api/v1/corporate-intelligence/runs/${encodeURIComponent(effectiveSymbol)}`, {
        method: 'POST',
        body: JSON.stringify({
          mode: 'REAL', engineVersion: result.methodologyVersion,
          inputRef: { symbol: effectiveSymbol, eventCount: result.events.length, claimCount: assembled.claims.length, generatedAt: result.generatedAt },
          output: {
            kpis: result.kpis,
            thesisEvaluations: result.thesisEvaluations,
            narrativeScore: result.narratives.scorecard.score,
            findings: result.conclusion,
          },
          confidence: result.narratives.scorecard.score != null ? 'MEDIUM' : 'LOW',
          limitations: result.guards,
        }),
      });
      setSaveStatus('Snapshot run tersimpan ke database (histori thesis tidak tertimpa).');
    } catch {
      setSaveStatus('Gagal menyimpan run ke database.');
    }
  }

  function handleReassessThesis(thesisId: string) {
    const ev = result.thesisEvaluations.find((e) => e.thesisId === thesisId);
    if (!ev || ev.survivalIndex == null) {
      setSaveStatus('INSUFFICIENT DATA — thesis belum dapat dinilai ulang dari bukti tersedia.');
      return;
    }
    setThesisHistory((prev) => ({
      ...prev,
      [thesisId]: [...(prev[thesisId] ?? []), { date: new Date().toISOString().slice(0, 10), index: ev.survivalIndex as number, status: ev.status }],
    }));
    setSaveStatus(`Thesis dinilai ulang: ${ev.status} (index ${ev.survivalIndex}/100) — tercatat di histori lokal.`);
  }

  async function handleRunPython() {
    setPythonState({ status: 'loading' });
    try {
      const selEvent = result.events.find((e) => e.id === effectiveContagionId) ?? result.events[0];
      const data = await apiFetch<any>(`/api/v1/corporate-intelligence/evaluate-python`, {
        method: 'POST',
        body: JSON.stringify({
          entities: assembled.entities, relationships: assembled.relationships,
          rootKey: effectiveSymbol, symbol: effectiveSymbol, maxDepth: Number(maxDepth) || 2,
          event: selEvent ?? {},
        }),
      });
      setPythonState({ status: 'done', data, message: 'Python selesai.' });
    } catch (e: any) {
      setPythonState({ status: 'error', message: e?.message ?? 'Evaluasi Python tidak tersedia — perhitungan TypeScript tetap dipakai.' });
    }
  }

  function openEventDrawer(e: CorporateEventInput & { sequenceType?: string }) {
    setDrawer({
      title: e.title,
      kind: `${e.kind} · ${e.sequenceType ?? 'COINCIDENTAL_SEQUENCE'}`,
      lines: [
        ['Entitas', e.entityKey],
        ['Tanggal kejadian', e.eventDate ?? '—'],
        ['Tanggal publikasi', e.publicationDate ?? '—'],
        ['Sumber', `${e.source}${e.sourceUrl ? ` — ${e.sourceUrl}` : ''}`],
        ['Kutipan bukti', e.excerpt],
        ['Confidence', e.confidence != null ? `${Math.round(e.confidence * 100)}%` : 'INSUFFICIENT DATA'],
        ['Status verifikasi', e.verificationStatus],
        ['Polaritas', e.polarity ?? 'UNKNOWN'],
        ['Implikasi finansial potensial', e.financialImplication ?? '—'],
        ['Mode data', String(e.dataMode ?? (isSim ? 'SIMULATED' : 'REAL'))],
      ],
    });
  }

  function openNodeDrawer(key: string) {
    const ent = assembled.entities.find((e) => e.key === key);
    const rels = assembled.relationships.filter((r) => r.sourceKey === key || r.targetKey === key);
    setDrawer({
      title: ent?.name ?? key,
      kind: `${ent?.type ?? 'ENTITY'} · ${key}`,
      lines: [
        ['Sektor', ent?.sector ?? '—'],
        ['Ticker', ent?.ticker ?? '—'],
        ['Relasi tercatat', String(rels.length)],
        ...rels.slice(0, 5).map((r): [string, string] => [
          `${r.sourceKey} —${r.relationType}→ ${r.targetKey}`,
          `${r.classification} · confidence ${r.confidence ?? '—'} · bukti: ${r.evidence[0]?.source ?? 'tidak ada evidence record'}`,
        ]),
      ],
    });
  }

  const k = result.kpis;
  const panels: Array<{ id: PanelId; label: string; icon: typeof Network }> = [
    { id: 'relationships', label: '1 · Corporate Relationships', icon: Network },
    { id: 'signals', label: '2 · Investment Signals', icon: TrendingUp },
    { id: 'narrative', label: '3 · Narrative Divergence', icon: Scale },
    { id: 'thesis', label: '4 · Thesis Survival', icon: ShieldAlert },
    { id: 'contagion', label: '5 · Cross-Company Impact', icon: GitBranch },
  ];

  const eventKindCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of result.events) m.set(e.kind, (m.get(e.kind) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [result.events]);

  return (
    <div className="space-y-4" data-testid="corporate-intelligence-thesis-monitoring">
      <Panel
        title="Corporate Intelligence & Thesis Monitoring"
        subtitle="Corporate Structure → Business Activity → Financial Reality → Management Narrative → Investment Thesis → Cross-Company Impact — dalam satu shared evidence architecture."
        actions={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setMode('REAL')} className={`px-2.5 py-1.5 rounded-lg border text-[11px] ${mode === 'REAL' ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>Live Evidence</button>
            <button type="button" onClick={() => setMode('SIM')} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] ${mode === 'SIM' ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>
              <FlaskConical className="w-3.5 h-3.5" /> SIMULATION
            </button>
          </div>
        }
      >
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="text-[11px] font-mono text-[var(--wt-muted)] block">Emiten (shared context M02)</label>
            <select className="wt-input !py-1.5 !px-2.5 !text-xs font-mono min-w-[200px]" disabled={isSim} value={effectiveSymbol} onChange={(e) => setActiveSymbol(e.target.value)}>
              {!isSim && !stocks.some((s) => s.symbol === effectiveSymbol) && <option value={effectiveSymbol}>{effectiveSymbol}</option>}
              {(isSim ? [{ symbol: 'ARN', name: 'PT Aruna Mineral (SIMULATED)' }] : stocks).map((s: any) => (
                <option key={s.symbol} value={s.symbol}>{s.symbol} — {String(s.name).slice(0, 36)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-mono text-[var(--wt-muted)] block">Kedalaman graf</label>
            <select className="wt-input !py-1.5 !px-2.5 !text-xs" value={maxDepth} onChange={(e) => setMaxDepth(e.target.value)}>
              <option value="1">1 hop</option><option value="2">2 hop</option><option value="3">3 hop</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-mono text-[var(--wt-muted)] block">Rentang tanggal evidence</label>
            <select className="wt-input !py-1.5 !px-2.5 !text-xs" value={dateRange} onChange={(e) => setDateRange(e.target.value)}>
              <option value="ALL">Semua</option><option value="180">180 hari</option><option value="365">1 tahun</option><option value="1095">3 tahun</option>
            </select>
          </div>
          <button type="button" onClick={() => void handleSaveRun()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]">
            <Play className="w-3.5 h-3.5" /> Run + Simpan Snapshot
          </button>
          <button type="button" onClick={() => void handleRunPython()} disabled={pythonState.status === 'loading'} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)] disabled:opacity-50">
            <ClipboardCheck className="w-3.5 h-3.5" /> {pythonState.status === 'loading' ? 'Python…' : 'Analisis Graf via Python'}
          </button>
          <button type="button" onClick={() => downloadJson(`corporate-intelligence-${effectiveSymbol.toLowerCase()}.json`, result)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)]">
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <div className="text-[10px] leading-relaxed text-[var(--wt-muted)] ml-auto text-right">
            <div>{result.companyName} · {result.sector ?? '—'}</div>
            <div>Periode keuangan: {result.provenance.period} · Terakhir dihitung: {new Date(result.generatedAt).toLocaleString('id-ID')}</div>
            <div>Sumber event: {result.provenance.source}</div>
          </div>
        </div>
        {saveStatus && <div className="text-[10px] text-[var(--wt-muted)] mt-2">{saveStatus}</div>}
        {pythonState.status === 'done' && pythonState.data && (
          <div className="mt-2 rounded-xl border border-[var(--wt-border)] px-3 py-2 text-[11px] text-[var(--wt-text)]">
            <span className="font-mono text-[10px] text-[var(--wt-muted)]">PYTHON · {pythonState.data.methodologyVersion} · </span>
            {pythonState.data.nodes?.length ?? 0} node terjangkau · {pythonState.data.transmissions?.length ?? 0} transmisi · kandidat hipotesis {pythonState.data.candidateLinks?.length ?? 0}
            <span className="text-[var(--wt-muted)]"> — paritas aturan graf CITM-CORE-v1 dengan TypeScript.</span>
          </div>
        )}
        {pythonState.status === 'error' && <div className="mt-2 text-[10px] text-[var(--wt-warning)]">{pythonState.message}</div>}
      </Panel>

      {isSim && (
        <div className="rounded-xl border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/10 px-4 py-3 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--wt-warning)] shrink-0 mt-0.5" />
          <div className="text-[11px] text-[var(--wt-text)]">
            <span className="font-bold">SIMULATION — NOT REAL CORPORATE RELATIONSHIP.</span>{' '}
            Ekosistem tambang PT Aruna Mineral dan seluruh relasi/event/narasi pada mode ini adalah fiktif untuk demonstrasi lima engine.
          </div>
        </div>
      )}
      {!isSim && detailError && (
        <div className="rounded-xl border border-[var(--wt-negative)]/40 bg-[var(--wt-negative)]/10 px-4 py-3 text-[11px] text-[var(--wt-text)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--wt-negative)] shrink-0" />
          Profil emiten belum tersedia ({detailError}). Relasi turunan (pemegang saham/direksi) tidak dapat dibangun; INSUFFICIENT DATA ditampilkan apa adanya.
        </div>
      )}
      {detailLoading && !isSim && <div className="text-[11px] text-[var(--wt-muted)] font-mono">Memuat profil & relasi {symbol}…</div>}

      {/* ---------- KPI Overview ---------- */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <button type="button" className="text-left" onClick={() => setPanel('relationships')} title="Jumlah node dalam graf relasi dari emiten terpilih hingga kedalaman terpilih.">
          <KpiMetric label="Connected Entities" value={String(k.connectedEntities)} subValue={`kedalaman ${maxDepth} hop`} tone="neutral" />
        </button>
        <button type="button" className="text-left" onClick={() => setPanel('relationships')} title="Relasi berklasifikasi VERIFIED pada graf yang ditampilkan.">
          <KpiMetric label="Verified Relationships" value={String(k.verifiedRelationships)} subValue="didukung sumber primer eksplisit" tone="positive" />
        </button>
        <button type="button" className="text-left" onClick={() => setPanel('signals')} title="Event (≠ DISPUTED) dalam 180 hari terakhir dari tanggal analisis.">
          <KpiMetric label="Emerging Corporate Events" value={String(k.emergingEvents)} subValue="180 hari terakhir" tone="neutral" />
        </button>
        <button type="button" className="text-left" onClick={() => setPanel('narrative')} title="Klaim manajemen dengan skor konsistensi < 45.">
          <KpiMetric label="Narrative Divergences" value={String(k.narrativeDivergences)} subValue={`skor: ${result.narratives.scorecard.score ?? 'INSUFFICIENT DATA'}`} tone={k.narrativeDivergences ? 'negative' : 'positive'} />
        </button>
        <button type="button" className="text-left" onClick={() => setPanel('thesis')} title="Thesis yang statusnya bukan Invalidated.">
          <KpiMetric label="Active Investment Theses" value={String(k.activeTheses)} subValue={`${assembled.theses.length} thesis tercatat`} tone="neutral" />
        </button>
        <button type="button" className="text-left" onClick={() => setPanel('contagion')} title="Entitas unik yang berpotensi terdampak event terpilih via graf (bukan dampak aktual terbukti).">
          <KpiMetric label="Potential Cross-Company Exposures" value={String(k.potentialCrossExposures)} subValue="dari event terpilih" tone={k.potentialCrossExposures ? 'warning' : 'neutral'} />
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {panels.map((p) => {
          const Icon = p.icon;
          const active = panel === p.id;
          return (
            <button key={p.id} type="button" onClick={() => setPanel(p.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[11px] ${active ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>
              <Icon className="w-3.5 h-3.5" />{p.label}
            </button>
          );
        })}
      </div>

      {/* ================= PANEL 1 RELATIONSHIPS ================= */}
      {panel === 'relationships' && (
        <div className="space-y-4">
          <Panel title="Corporate Relationship Intelligence Map" subtitle="Hubungan dibangun dari bukti konkret (kepemilikan, direksi, kontrak) — bukan klasifikasi sektor. Kedekatan geografis dan prediksi tidak pernah ditampilkan sebagai fakta.">
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              <span className="text-[10px] font-mono text-[var(--wt-muted)]">Filter klasifikasi:</span>
              {(['VERIFIED', 'INDICATED', 'HYPOTHESIS'] as const).map((cls) => (
                <button key={cls} type="button" onClick={() => setClassFilter((prev) => ({ ...prev, [cls]: !prev[cls] }))}>
                  <StatusTextBadge label={`${cls} ${classFilter[cls] ? '' : '(nonaktif)'} · ${displayGraph.edges.filter((e) => e.classification === cls).length}`} tone={classFilter[cls] ? classTone(cls) : 'neutral'} />
                </button>
              ))}
            </div>
            <RelationshipGraphSvg graph={displayGraph} rootKey={effectiveSymbol} onNodeClick={openNodeDrawer} />
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
              <div>
                <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Relationship Evidence ({filteredRelationships.length})</div>
                <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-1">
                  {filteredRelationships.length === 0 && <div className="text-[11px] text-[var(--wt-muted)]">Belum ada relasi tercatat untuk filter ini.</div>}
                  {filteredRelationships.slice(0, 20).map((r) => (
                    <div key={r.id} className="rounded-lg border border-[var(--wt-border)] px-2.5 py-2 text-[11px] cursor-pointer hover:bg-[var(--wt-blue-soft)]"
                      onClick={() => setDrawer({
                        title: `${r.sourceKey} —${r.relationType}→ ${r.targetKey}`,
                        kind: r.classification,
                        lines: [
                          ['Klasifikasi', r.classification],
                          ['Confidence', r.confidence != null ? `${Math.round(r.confidence * 100)}%` : 'INSUFFICIENT DATA'],
                          ['Validitas', `${r.validFrom ?? '—'} s.d. ${r.validUntil ?? 'berlaku'}`],
                          ...r.evidence.slice(0, 3).map((e): [string, string] => [`Evidence · ${e.source} (Tier ${e.tier})`, `${e.excerpt ?? e.label ?? '—'}${e.url ? ` — ${e.url}` : ''}`]),
                          ['Mode data', String(r.dataMode ?? (isSim ? 'SIMULATED' : 'REAL'))],
                        ],
                      })}>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[10px]">{r.sourceKey} → {r.targetKey}</span>
                        <span className="font-mono text-[10px] text-[var(--wt-muted)]">{r.relationType}</span>
                        <StatusTextBadge label={r.classification} tone={classTone(r.classification)} />
                      </div>
                      <div className="text-[10px] text-[var(--wt-muted)] mt-0.5 line-clamp-1">{r.evidence[0]?.excerpt ?? r.evidence[0]?.label ?? 'Tanpa kutipan evidence.'}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Kandidat Relasi (HYPOTHESIS — inferensi graf, wajib verifikasi)</div>
                {displayGraph.candidateLinks.length === 0 ? (
                  <div className="text-[11px] text-[var(--wt-muted)]">Tidak ada kandidat link-prediction pada graf saat ini.</div>
                ) : (
                  <div className="space-y-1.5">
                    {displayGraph.candidateLinks.slice(0, 6).map((c, i) => (
                      <div key={i} className="rounded-lg border border-dashed border-[var(--wt-border)] px-2.5 py-2 text-[11px]">
                        <span className="font-mono text-[10px]">{c.a} × {c.b}</span>{' '}
                        <StatusTextBadge label="HYPOTHESIS" tone="info" />
                        <div className="text-[10px] text-[var(--wt-muted)] mt-0.5">skor common-neighbor {c.score} · {c.basis}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Panel>

          <Panel title="Tambah Relasi Bisnis (dengan evidence)" subtitle="Klasifikasi dihitung dari tier sumber + eksplisit/tidaknya pernyataan — bukan dipilih manual.">
            <form onSubmit={handleAddRelationship} className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
              <label>Entitas tujuan<input required className="wt-input w-full mt-1 !text-xs" value={relForm.targetName} onChange={(e) => setRelForm({ ...relForm, targetName: e.target.value })} placeholder="mis. PT Kontraktor Jasa" /></label>
              <label>Tipe entitas<select className="wt-input w-full mt-1 !text-xs" value={relForm.targetType} onChange={(e) => setRelForm({ ...relForm, targetType: e.target.value as EntityType })}>{ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
              <label>Tipe relasi<select className="wt-input w-full mt-1 !text-xs" value={relForm.relationType} onChange={(e) => setRelForm({ ...relForm, relationType: e.target.value as RelationType })}>{RELATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
              <label>Tier sumber bukti<select className="wt-input w-full mt-1 !text-xs" value={relForm.tier} onChange={(e) => setRelForm({ ...relForm, tier: e.target.value })}><option value="1">Tier 1 — Resmi primer (IDX/OJK/laporan tahunan)</option><option value="2">Tier 2 — Institusi bereputasi (BPS/BI/LKPP)</option><option value="3">Tier 3 — Media/publikasi sekunder</option><option value="4">Tier 4 — Belum terverifikasi</option></select></label>
              <label>Sumber bukti<input className="wt-input w-full mt-1 !text-xs" value={relForm.source} onChange={(e) => setRelForm({ ...relForm, source: e.target.value })} placeholder="mis. Annual report 2025" /></label>
              <label className="flex items-end gap-2 pb-1"><input type="checkbox" checked={relForm.explicit} onChange={(e) => setRelForm({ ...relForm, explicit: e.target.checked })} /> Sumber menyatakan relasi secara eksplisit</label>
              <label className="md:col-span-3">Kutipan bukti<textarea required rows={2} className="wt-input w-full mt-1 !text-xs" value={relForm.excerpt} onChange={(e) => setRelForm({ ...relForm, excerpt: e.target.value })} placeholder="Tempel kutipan dokumen yang membuktikan hubungan…" /></label>
              <div className="md:col-span-3">
                <button type="submit" className="px-3 py-2 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]">Hitung klasifikasi & simpan relasi</button>
              </div>
            </form>
          </Panel>
        </div>
      )}

      {/* ================= PANEL 2 SIGNALS ================= */}
      {panel === 'signals' && (
        <div className="space-y-4">
          <Panel title="Early Corporate Development Timeline — Investment Signal Archaeology" subtitle="Aktivitas korporasi yang dapat muncul sebelum dampaknya tercermin di laporan keuangan. Urutan waktu ≠ sebab-akibat.">
            <FinancialBarChart
              title="Event Intensity by Kind"
              subtitle="Jumlah event per kategori pada rentang tanggal terpilih."
              categories={eventKindCounts.map(([k]) => k)}
              series={[{ name: 'Events', values: eventKindCounts.map(([, v]) => v) }]}
              emptyMessage="INSUFFICIENT DATA — belum ada event pada rentang ini."
              height={210}
            />
            <div className="mt-4 space-y-2">
              {result.events.length === 0 && <div className="text-[11px] text-[var(--wt-muted)]">Belum ada event. Ekstrak dari teks di bawah atau tambahkan manual.</div>}
              {[...result.events].sort((a, b) => String(a.eventDate ?? a.publicationDate ?? '').localeCompare(String(b.eventDate ?? b.publicationDate ?? ''))).map((e) => (
                <div key={e.id} className="flex gap-3 cursor-pointer rounded-xl border border-[var(--wt-border)] px-3 py-2.5 hover:bg-[var(--wt-blue-soft)]" onClick={() => openEventDrawer(e)}>
                  <div className="flex flex-col items-center">
                    <span className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${e.polarity === 'NEGATIVE' ? 'bg-[var(--wt-negative)]' : e.polarity === 'POSITIVE' ? 'bg-[var(--wt-positive)]' : 'bg-[var(--wt-warning)]'}`} />
                    <span className="w-px flex-1 bg-[var(--wt-border)]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] text-[var(--wt-muted)]">{(e.eventDate ?? e.publicationDate ?? '—').slice(0, 10)}</span>
                      <StatusTextBadge label={e.kind} tone="info" />
                      <StatusTextBadge label={e.sequenceType.replace(/_/g, ' ')} tone={e.sequenceType === 'CONFIRMED_SEQUENCE' ? 'positive' : e.sequenceType === 'PROBABLE_SEQUENCE' ? 'warning' : 'neutral'} />
                      <StatusTextBadge label={e.verificationStatus} tone={e.verificationStatus === 'VERIFIED' ? 'positive' : 'warning'} />
                    </div>
                    <div className="text-[12px] font-semibold text-[var(--wt-text)] mt-0.5">{e.title}</div>
                    <div className="text-[10px] text-[var(--wt-muted)] line-clamp-1">{e.excerpt}</div>
                    <div className="text-[10px] font-mono text-[var(--wt-muted)] mt-0.5">{e.source} · confidence {e.confidence != null ? `${Math.round(e.confidence * 100)}%` : '—'} · {e.financialImplication ?? ''}</div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Ekstraksi Event dari Teks Dokumen" subtitle="Pipeline heuristik deterministik (kata kunci per jenis event) — kutipan disimpan verbatim dan draft berstatus PENDING sampai Anda menyimpannya.">
            <form onSubmit={handleExtractEvents} className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
              <label>Sumber dokumen<input className="wt-input w-full mt-1 !text-xs" value={eventForm.source} onChange={(e) => setEventForm({ ...eventForm, source: e.target.value })} placeholder="mis. Keterbukaan informasi / situs perusahaan" /></label>
              <label>Tanggal publikasi<input type="date" className="wt-input w-full mt-1 !text-xs" value={eventForm.publishedAt} onChange={(e) => setEventForm({ ...eventForm, publishedAt: e.target.value })} /></label>
              <div />
              <label className="md:col-span-3">Teks dokumen<textarea required rows={5} className="wt-input w-full mt-1 !text-xs" value={eventForm.text} onChange={(e) => setEventForm({ ...eventForm, text: e.target.value })} placeholder="Tempel teks pengumuman/proyek/pengadaan/rekrutmen…" /></label>
              <div className="md:col-span-3">
                <button type="submit" className="px-3 py-2 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]">Ekstrak draft event</button>
              </div>
            </form>
            {eventDrafts.length > 0 && (
              <div className="mt-3 space-y-2">
                {eventDrafts.map((d, i) => (
                  <div key={i} className="rounded-xl border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/5 px-3 py-2.5 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusTextBadge label={d.kind} tone="info" />
                      <StatusTextBadge label="PENDING" tone="warning" />
                      <span className="text-[var(--wt-text)]">{d.title}</span>
                      <button type="button" onClick={() => void handleSaveEventDraft(d)} className="ml-auto px-2.5 py-1 rounded-md bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[10px] text-[var(--wt-text)]">Simpan event</button>
                    </div>
                    <div className="text-[10px] text-[var(--wt-muted)] mt-1">{d.financialImplication}</div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* ================= PANEL 3 NARRATIVE ================= */}
      {panel === 'narrative' && (
        <div className="space-y-4">
          <Panel title="Corporate Narrative Consistency Report" subtitle="Narasi manajemen diuji terhadap realita keuangan (Modul 02 existing) dan bukti aktivitas eksternal — dengan penyelarasan periode. Skor ditahan bila bukti keuangan tidak tersedia.">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
              <KpiMetric label="Narrative Consistency Score" value={result.narratives.scorecard.score != null ? `${result.narratives.scorecard.score}/100` : 'INSUFFICIENT DATA'} subValue={`coverage klaim ${result.narratives.scorecard.coveragePct}%`} tone={result.narratives.scorecard.score == null ? 'warning' : result.narratives.scorecard.score >= 65 ? 'positive' : result.narratives.scorecard.score >= 45 ? 'warning' : 'negative'} />
              <KpiMetric label="Diver-matching Claims" value={String(result.narratives.scorecard.contradictionCount)} subValue="skor klaim < 45" tone={result.narratives.scorecard.contradictionCount ? 'negative' : 'positive'} />
              <KpiMetric label="Unverified Claims" value={String(result.narratives.scorecard.unverifiedCount)} subValue="perlu bukti tambahan" tone="warning" />
              <KpiMetric label="Claims Assessed" value={String(assembled.claims.length)} subValue="klaim tercatat" tone="neutral" />
            </div>
            <FinancialBarChart
              title="Claim Consistency Scores"
              subtitle="Per klaim manajemen (financial 45% · operational 35% · temporal 20%, dinormalisasi atas dimensi tersedia)."
              categories={result.narratives.assessments.map((a) => a.category.slice(0, 22))}
              series={[{ name: 'Score', values: result.narratives.assessments.map((a) => a.overallScore), colorBySign: true }]}
              emptyMessage="INSUFFICIENT DATA — belum ada klaim yang dapat dinilai."
              height={210}
            />
            <div className="mt-4 overflow-auto">
              <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Narrative Divergence Matrix</div>
              <table className="w-full text-[11px]">
                <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Management Narrative</th><th className="p-2 text-left">Financial Evidence</th><th className="p-2 text-left">Operational / External Evidence</th><th className="p-2 text-center">Verdict</th></tr></thead>
                <tbody>
                  {result.narratives.assessments.length === 0 && <tr><td colSpan={4} className="p-2 text-[var(--wt-muted)]">Belum ada klaim manajemen tercatat. Tambahkan di bawah dengan dokumen sumber.</td></tr>}
                  {result.narratives.assessments.map((a) => (
                    <tr key={a.claimId} className="border-b border-[var(--wt-border)]">
                      <td className="p-2 max-w-[320px]"><div className="text-[var(--wt-text)]">{a.statement}</div><div className="font-mono text-[10px] text-[var(--wt-muted)]">{a.category}</div></td>
                      <td className="p-2 text-[var(--wt-muted)]">{a.financialEvidence}{a.financialScore != null ? ` · skor ${a.financialScore}` : ''}</td>
                      <td className="p-2 text-[var(--wt-muted)]">{a.operationalEvidence}{a.operationalScore != null ? ` · skor ${a.operationalScore}` : ''}</td>
                      <td className="p-2 text-center"><StatusTextBadge label={a.verdict} tone={a.verdict === 'CONSISTENT' ? 'positive' : a.verdict === 'DIVERGING' ? 'negative' : 'warning'} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Tambah Klaim Manajemen (Management Narrative)" subtitle="Klaim disimpan verbatim dengan dokumen sumber — sistem tidak mengarang pernyataan manajemen.">
            <form onSubmit={handleAddClaim} className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
              <label className="md:col-span-3">Pernyataan asli<textarea required rows={2} className="wt-input w-full mt-1 !text-xs" value={claimForm.statement} onChange={(e) => setClaimForm({ ...claimForm, statement: e.target.value })} placeholder="Kutipan pernyataan manajemen…" /></label>
              <label>Kategori<select className="wt-input w-full mt-1 !text-xs" value={claimForm.category} onChange={(e) => setClaimForm({ ...claimForm, category: e.target.value })}>{CLAIM_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
              <label>Pembicara<input className="wt-input w-full mt-1 !text-xs" value={claimForm.speaker} onChange={(e) => setClaimForm({ ...claimForm, speaker: e.target.value })} /></label>
              <label>Tanggal publikasi<input required type="date" className="wt-input w-full mt-1 !text-xs" value={claimForm.publicationDate} onChange={(e) => setClaimForm({ ...claimForm, publicationDate: e.target.value })} /></label>
              <label className="md:col-span-3">Dokumen sumber<input required className="wt-input w-full mt-1 !text-xs" value={claimForm.sourceDocument} onChange={(e) => setClaimForm({ ...claimForm, sourceDocument: e.target.value })} placeholder="mis. Public expose / earnings presentation / annual report" /></label>
              <div className="md:col-span-3">
                <button type="submit" className="px-3 py-2 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]">Simpan klaim & nilai divergensinya</button>
              </div>
            </form>
          </Panel>
        </div>
      )}

      {/* ================= PANEL 4 THESIS ================= */}
      {panel === 'thesis' && (
        <div className="space-y-4">
          <Panel title="Thesis Survival Simulator Dashboard" subtitle="Status ditentukan aturan transparan dari kondisi supporting/weakening/invalidation yang terpicu bukti. Survival Index adalah estimasi model belum terkalibrasi — bukan probabilitas objektif.">
            {assembled.theses.length === 0 && (
              <div className="text-[11px] text-[var(--wt-muted)] border border-[var(--wt-border)] rounded-xl px-3 py-3">
                Belum ada investment thesis untuk {effectiveSymbol}. Buat thesis dengan kondisi terukur di bawah — kata kunci kondisi dicocokkan ke event timeline.
              </div>
            )}
            {assembled.theses.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {assembled.theses.map((t) => (
                  <button key={t.id} type="button" onClick={() => setSelectedThesisId(t.id)}
                    className={`px-2.5 py-1 rounded-lg border text-[10px] ${selectedThesis?.id === t.id ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>
                    {t.title.slice(0, 52)}
                  </button>
                ))}
              </div>
            )}
            {selectedThesis && (() => {
              const ev = result.thesisEvaluations.find((e) => e.thesisId === selectedThesis.id);
              const hist = [...(selectedThesis.history ?? []), ...(thesisHistory[selectedThesis.id] ?? [])];
              return (
                <div className="rounded-xl border border-[var(--wt-border)] p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[var(--wt-text)]">{selectedThesis.title}</div>
                      <div className="text-[11px] text-[var(--wt-muted)] mt-0.5 max-w-[640px]">{selectedThesis.statement} {selectedThesis.horizon ? `· Horizon: ${selectedThesis.horizon}` : ''}</div>
                    </div>
                    {ev && <StatusTextBadge label={ev.status} tone={thesisTone(ev.status)} />}
                  </div>
                  {ev && (
                    <>
                      <div className="text-[11px] text-[var(--wt-muted)] mt-2">{ev.explanation}</div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-3 text-[11px]">
                        <div className="rounded-lg border border-[var(--wt-positive)]/30 bg-[var(--wt-positive)]/5 px-2.5 py-2">
                          <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Supporting terpenuhi ({ev.supportingMet.length})</div>
                          {ev.supportingMet.length ? ev.supportingMet.map((s) => <div key={s} className="text-[var(--wt-text)] mt-0.5">✓ {s}</div>) : <div className="text-[var(--wt-muted)] mt-0.5">—</div>}
                        </div>
                        <div className="rounded-lg border border-[var(--wt-warning)]/30 bg-[var(--wt-warning)]/5 px-2.5 py-2">
                          <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Weakening terpicu ({ev.weakeningTriggered.length})</div>
                          {ev.weakeningTriggered.length ? ev.weakeningTriggered.map((s) => <div key={s} className="text-[var(--wt-text)] mt-0.5">! {s}</div>) : <div className="text-[var(--wt-muted)] mt-0.5">—</div>}
                        </div>
                        <div className="rounded-lg border border-[var(--wt-negative)]/30 bg-[var(--wt-negative)]/5 px-2.5 py-2">
                          <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Invalidation terpicu ({ev.invalidationTriggered.length})</div>
                          {ev.invalidationTriggered.length ? ev.invalidationTriggered.map((s) => <div key={s} className="text-[var(--wt-text)] mt-0.5">✕ {s}</div>) : <div className="text-[var(--wt-muted)] mt-0.5">—</div>}
                        </div>
                      </div>
                      {ev.evidenceUsed.length > 0 && <div className="text-[10px] text-[var(--wt-muted)] mt-2">Evidence terpakai: {ev.evidenceUsed.join(' · ')}</div>}
                      <div className="mt-3">
                        <FinancialLineChart
                          title="Thesis Survival Index Evolution (estimasi model, belum terkalibrasi)"
                          labels={[...hist.map((h) => String(h.date).slice(0, 10)), 'Kini']}
                          series={[{ name: 'Survival Index', values: [...hist.map((h) => h.index), ev.survivalIndex] }]}
                          emptyMessage="INSUFFICIENT DATA — belum ada histori penilaian."
                          height={190}
                        />
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <button type="button" onClick={() => handleReassessThesis(selectedThesis.id)} className="px-3 py-1.5 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]">Reassess & catat histori</button>
                        <span className="text-[10px] text-[var(--wt-muted)]">Confidence: {ev.confidence} (berbasis jumlah kondisi ter-evaluasi)</span>
                      </div>
                    </>
                  )}
                </div>
              );
            })()}
          </Panel>

          <Panel title="Thesis Builder" subtitle="Tulis kondisi per baris. Kata kunci bermakna (≥4 huruf) dari label dicocokkan ke judul/jenis event pada timeline.">
            <form onSubmit={handleSaveThesis} className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
              <label>Judul thesis<input required className="wt-input w-full mt-1 !text-xs" value={thesisForm.title} onChange={(e) => setThesisForm({ ...thesisForm, title: e.target.value })} placeholder="mis. Ekspansi tambang meningkatkan volume & margin" /></label>
              <label>Horizon<input className="wt-input w-full mt-1 !text-xs" value={thesisForm.horizon} onChange={(e) => setThesisForm({ ...thesisForm, horizon: e.target.value })} /></label>
              <label className="md:col-span-2">Pernyataan thesis<input required className="wt-input w-full mt-1 !text-xs" value={thesisForm.statement} onChange={(e) => setThesisForm({ ...thesisForm, statement: e.target.value })} /></label>
              <label>Supporting conditions (per baris)<textarea rows={3} className="wt-input w-full mt-1 !text-xs" value={thesisForm.supporting} onChange={(e) => setThesisForm({ ...thesisForm, supporting: e.target.value })} placeholder={'pengadaan alat berat terealisasi\nizin operasional terbit'} /></label>
              <label>Weakening conditions (per baris)<textarea rows={3} className="wt-input w-full mt-1 !text-xs" value={thesisForm.weakening} onChange={(e) => setThesisForm({ ...thesisForm, weakening: e.target.value })} placeholder={'gangguan operasional berulang'} /></label>
              <label>Invalidation conditions (per baris)<textarea rows={2} className="wt-input w-full mt-1 !text-xs" value={thesisForm.invalidation} onChange={(e) => setThesisForm({ ...thesisForm, invalidation: e.target.value })} placeholder={'produksi menurun struktural'} /></label>
              <div className="md:col-span-2">
                <button type="submit" className="px-3 py-2 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]">Simpan thesis & nilai survival-nya</button>
              </div>
            </form>
          </Panel>
        </div>
      )}

      {/* ================= PANEL 5 CONTAGION ================= */}
      {panel === 'contagion' && (
        <Panel title="Cross-Company Event Transmission Report" subtitle="Propagasi berbasis graf + aturan channel. Kedekatan node bukan bukti dampak aktual — semua transmisi adalah potensi yang memerlukan verifikasi per perusahaan.">
          <label className="text-[11px] text-[var(--wt-muted)] block mb-2">Event sumber
            <select className="wt-input w-full max-w-[640px] mt-1 !text-xs" value={effectiveContagionId ?? ''} onChange={(e) => setContagionEventId(e.target.value)}>
              {result.events.map((e) => <option key={e.id} value={e.id}>{e.title.slice(0, 90)} ({e.kind})</option>)}
            </select>
          </label>
          {result.transmissions.length === 0 ? (
            <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA — tidak ada entitas terhubung dari event ini pada graf saat ini.</div>
          ) : (
            <div className="overflow-auto">
              <table className="w-full text-[11px]">
                <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Perusahaan Terdampak (potensial)</th><th className="p-2 text-left">Arah Dampak</th><th className="p-2 text-left">Channel</th><th className="p-2 text-center">Hop</th><th className="p-2 text-right">Confidence</th><th className="p-2 text-left">Evidence Path</th></tr></thead>
                <tbody>
                  {result.transmissions.map((t, i) => (
                    <tr key={i} className="border-b border-[var(--wt-border)] cursor-pointer hover:bg-[var(--wt-blue-soft)]" onClick={() => openNodeDrawer(t.entityKey)}>
                      <td className="p-2 font-semibold text-[var(--wt-text)]">{t.entityName}<div className="font-mono text-[10px] text-[var(--wt-muted)]">{t.path.join(' → ')}</div></td>
                      <td className="p-2"><StatusTextBadge label={t.direction} tone={t.direction === 'Positive Potential' ? 'positive' : t.direction === 'Negative Potential' ? 'negative' : t.direction === 'Mixed' ? 'warning' : 'neutral'} /></td>
                      <td className="p-2 text-[var(--wt-muted)]">{t.channels.join(' · ')}</td>
                      <td className="p-2 text-center font-mono">{t.hops}</td>
                      <td className="p-2 font-mono text-right">{t.confidence != null ? `${Math.round(t.confidence * 100)}%` : '—'}</td>
                      <td className="p-2 text-[var(--wt-muted)] max-w-[280px]">{t.evidencePath}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4 text-[11px]">
            <div className="rounded-xl border border-[var(--wt-positive)]/30 bg-[var(--wt-positive)]/5 p-3">
              <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Potential Beneficiaries</div>
              {result.implications.beneficiaries.length ? result.implications.beneficiaries.map((b, i) => <div key={i} className="text-[var(--wt-text)] mt-1">{b}</div>) : <div className="text-[var(--wt-muted)] mt-1">—</div>}
            </div>
            <div className="rounded-xl border border-[var(--wt-negative)]/30 bg-[var(--wt-negative)]/5 p-3">
              <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Potential Exposure</div>
              {result.implications.exposures.length ? result.implications.exposures.map((b, i) => <div key={i} className="text-[var(--wt-text)] mt-1">{b}</div>) : <div className="text-[var(--wt-muted)] mt-1">—</div>}
            </div>
            <div className="rounded-xl border border-dashed border-[var(--wt-border)] p-3">
              <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Unverified Hypotheses</div>
              {result.implications.hypotheses.length ? result.implications.hypotheses.map((b, i) => <div key={i} className="text-[var(--wt-text)] mt-1">{b}</div>) : <div className="text-[var(--wt-muted)] mt-1">—</div>}
            </div>
          </div>
        </Panel>
      )}

      {/* ---------- Unified Evidence Timeline ---------- */}
      <Panel title="Unified Evidence Timeline" subtitle="Seluruh perkembangan penting (event, validitas relasi, klaim manajemen) dalam satu kronologi.">
        <div className="space-y-1 max-h-[360px] overflow-y-auto pr-1">
          {result.timeline.length === 0 && <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA — belum ada evidence tercatat pada rentang ini.</div>}
          {result.timeline.map((t, i) => (
            <div key={i} className="flex items-center gap-2 text-[11px]">
              <span className="font-mono text-[10px] text-[var(--wt-muted)] w-24 shrink-0">{t.date || '—'}</span>
              <StatusTextBadge label={t.kind} tone="info" />
              <span className="text-[var(--wt-text)] truncate">{t.label}</span>
              <span className="text-[10px] text-[var(--wt-muted)] truncate ml-auto">{t.detail}</span>
            </div>
          ))}
        </div>
      </Panel>

      {/* ---------- Research Conclusion ---------- */}
      <Panel title="Research Conclusion" subtitle="Sintesis deterministik lintas-engine. Bukan rekomendasi investasi.">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11px]">
          <ConclusionBlock q="What Happened?" a={result.conclusion.whatHappened} />
          <ConclusionBlock q="Why Does It Matter?" a={result.conclusion.whyItMatters} />
          <div className="rounded-xl border border-[var(--wt-border)] p-3">
            <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Who Is Affected?</div>
            {result.conclusion.whoAffected.length ? result.conclusion.whoAffected.map((x) => <div key={x} className="text-[var(--wt-text)] mt-1">{x}</div>) : <div className="text-[var(--wt-muted)] mt-1">IN­SUFFICIENT DATA</div>}
          </div>
          <div className="grid grid-rows-2 gap-3">
            <div className="rounded-xl border border-[var(--wt-border)] p-3">
              <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">What Should Investors Monitor?</div>
              {result.conclusion.whatToMonitor.map((x, i) => <div key={i} className="text-[var(--wt-text)] mt-1">{x}</div>)}
            </div>
            <div className="rounded-xl border border-[var(--wt-negative)]/30 bg-[var(--wt-negative)]/5 p-3">
              <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">What Could Invalidate This Interpretation?</div>
              {result.conclusion.whatCouldInvalidate.length ? result.conclusion.whatCouldInvalidate.map((x, i) => <div key={i} className="text-[var(--wt-text)] mt-1">{x}</div>) : <div className="text-[var(--wt-muted)] mt-1">—</div>}
            </div>
          </div>
        </div>
        <div className="text-[10px] text-[var(--wt-muted)] mt-3">
          Sumber: {result.provenance.source} | Metode: {result.provenance.method} | Periode: {result.provenance.period} | {result.generatedAt} | Mode: {result.dataMode}
        </div>
        <div className="flex flex-wrap gap-1.5 pt-1.5">
          {result.guards.map((g) => <StatusTextBadge key={g} label={g} tone="warning" />)}
        </div>
      </Panel>

      {drawer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button type="button" aria-label="Tutup detail" className="absolute inset-0 bg-black/40" onClick={() => setDrawer(null)} />
          <div className="relative w-full max-w-[420px] h-full overflow-y-auto bg-[var(--wt-surface)] border-l border-[var(--wt-border)] p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">{drawer.kind}</div>
                <div className="text-[13px] font-semibold text-[var(--wt-text)] mt-0.5">{drawer.title}</div>
              </div>
              <button type="button" onClick={() => setDrawer(null)} className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-muted)]"><X className="w-4 h-4" /></button>
            </div>
            <div className="mt-3 space-y-2">
              {drawer.lines.map(([kLabel, v]) => (
                <div key={kLabel} className="rounded-lg border border-[var(--wt-border)] px-2.5 py-2">
                  <div className="text-[10px] font-mono uppercase text-[var(--wt-muted)]">{kLabel}</div>
                  <div className="text-[11px] text-[var(--wt-text)] mt-0.5 break-words">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ConclusionBlock({ q, a }: { q: string; a: string }) {
  return (
    <div className="rounded-xl border border-[var(--wt-border)] p-3">
      <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">{q}</div>
      <div className="text-[var(--wt-text)] mt-1 leading-relaxed">{a}</div>
    </div>
  );
}

function RelationshipGraphSvg({
  graph,
  rootKey,
  onNodeClick,
}: {
  graph: ReturnType<typeof buildCorporateGraph>;
  rootKey: string;
  onNodeClick: (key: string) => void;
}) {
  const W = 920;
  const H = 420;
  const byDepth = new Map<number, typeof graph.nodes>();
  for (const n of graph.nodes) byDepth.set(n.depth, [...(byDepth.get(n.depth) ?? []), n]);
  const pos = new Map<string, { x: number; y: number }>();
  const maxDepth = Math.max(1, ...graph.nodes.map((n) => n.depth));
  for (const [dep, arr] of byDepth.entries()) {
    arr.forEach((n, i) => {
      const x = maxDepth === 0 ? W / 2 : 90 + (dep / maxDepth) * (W - 180);
      const y = ((i + 1) * H) / (arr.length + 1);
      pos.set(n.key, { x, y });
    });
  }
  const edgeColor = (cls: string) => (cls === 'VERIFIED' ? '#0E9F6E' : cls === 'INDICATED' ? '#D97706' : '#64748B');
  const typeColor = (t: string) =>
    t === 'LISTED_COMPANY' ? '#0284C7' : t === 'DIRECTOR' || t === 'COMMISSIONER' ? '#7C3AED'
      : t === 'SHAREHOLDER' || t === 'SUBSIDIARY' ? '#0891B2'
        : t === 'CONTRACTOR' || t === 'SUPPLIER' || t === 'CUSTOMER' ? '#0E9F6E' : '#64748B';

  if (graph.nodes.length <= 1) {
    return <div className="text-[11px] text-[var(--wt-muted)] border border-[var(--wt-border)] rounded-xl px-3 py-4">INSUFFICIENT DATA — graf hanya berisi emiten root pada filter/kedalaman ini. Tambahkan relasi bervidence di bawah.</div>;
  }
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-elevated)]" role="img" aria-label="Corporate relationship graph">
        {graph.edges.map((e, i) => {
          const a = pos.get(e.source);
          const b = pos.get(e.target);
          if (!a || !b) return null;
          return (
            <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={edgeColor(e.classification)} strokeWidth={e.classification === 'VERIFIED' ? 2 : 1.2}
              strokeDasharray={e.classification === 'HYPOTHESIS' ? '4 3' : undefined} opacity={0.8}>
              <title>{`${e.relationType} · ${e.classification} · confidence ${e.confidence ?? '—'}`}</title>
            </line>
          );
        })}
        {graph.nodes.map((n) => {
          const p = pos.get(n.key)!;
          const isRoot = n.key === rootKey;
          return (
            <g key={n.key} transform={`translate(${p.x},${p.y})`} className="cursor-pointer" onClick={() => onNodeClick(n.key)}>
              <circle r={isRoot ? 20 : 14} fill={typeColor(n.type)} fillOpacity={0.92} stroke="#fff" strokeWidth={1.2} />
              <text textAnchor="middle" dy={isRoot ? 4 : 3} fontSize={isRoot ? 10 : 8} fill="#fff" fontWeight={700}>
                {isRoot ? n.key.slice(0, 6) : n.type.slice(0, 2)}
              </text>
              <text textAnchor="middle" dy={isRoot ? 34 : 26} fontSize={9} fill="var(--wt-text)">
                {n.name.length > 30 ? `${n.name.slice(0, 30)}…` : n.name}
              </text>
              <title>{`${n.type}: ${n.name} (depth ${n.depth}, degree ${n.degree})`}</title>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap gap-3 mt-1.5 text-[10px] text-[var(--wt-muted)] font-mono">
        <span><span style={{ color: '#0E9F6E' }}>—</span> VERIFIED</span>
        <span><span style={{ color: '#D97706' }}>—</span> INDICATED</span>
        <span>┄ HYPOTHESIS (inferensi — bukan fakta)</span>
        <span>klik node untuk profil relasi</span>
      </div>
    </div>
  );
}
