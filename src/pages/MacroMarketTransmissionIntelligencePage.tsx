import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Cable, DollarSign, Droplets, GitBranch, Globe2 } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { fetchJson } from '../lib/apiClient.ts';
import type { EChartsCoreOption } from '../lib/echartsLoader.ts';
import { Panel, KpiMetric, StatusTextBadge, EChartBox } from '../components/ui/TerminalPrimitives.tsx';
import { buildYearFinancials } from '../lib/financialDnaIntelligence.ts';
import { buildRegimeTimeline } from '../lib/marketCommandOverview.ts';
import { COMMODITY_OPTIONS, type CommodityId } from '../lib/economicOpportunityIntelligence.ts';
import {
  MACRO_VARIABLES,
  buildCatalystTimeline,
  buildFairValueTornado,
  buildIssuerMacroProfile,
  buildMacroMarketTransmission,
  buildMacroScenarioFan,
  liquidityRegimeLabel,
  type IssuerMacroFinancials,
  type MacroVariableId,
} from '../lib/macroMarketTransmission.ts';

const ENGINES = [
  { id: 'fan', label: 'Macro-to-Equity Scenario Fan', icon: Globe2 },
  { id: 'catalyst', label: 'Catalyst Propagation Timeline', icon: GitBranch },
  { id: 'liquidity', label: 'Market Liquidity Regime', icon: Droplets },
  { id: 'fairvalue', label: 'Fair Value Sensitivity Tornado', icon: DollarSign },
] as const;

type EngineId = (typeof ENGINES)[number]['id'];

const CYAN = '#25D9F8';
const BLUE = '#477BFF';
const VIOLET = '#A78BFA';
const EMERALD = '#21D6A3';
const AMBER = '#FFBD59';
const CORAL = '#FF647C';

function fmtPct(v: number | null | undefined): string {
  return v == null ? 'INSUFFICIENT DATA' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`;
}
function fmtNum(v: number | null | undefined): string {
  return v == null ? 'INSUFFICIENT DATA' : v.toLocaleString('id-ID', { maximumFractionDigits: 0 });
}

export function MacroMarketTransmissionIntelligencePage() {
  const { stocks, overview } = useTerminal();
  const navigate = useNavigate();
  const [engine, setEngine] = useState<EngineId>('fan');
  const [issuerSymbol, setIssuerSymbol] = useState<string>('');
  const [variableId, setVariableId] = useState<MacroVariableId>('USDIDR');
  const [commodityId, setCommodityId] = useState<CommodityId>('CRUDE');
  const [shockPct, setShockPct] = useState<number>(0);
  const [periodDays, setPeriodDays] = useState<string>('250');
  const [quotes, setQuotes] = useState<any[]>([]);
  const [benchmarks, setBenchmarks] = useState<any | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [breadthPayload, setBreadthPayload] = useState<any | null>(null);
  const [indexBars, setIndexBars] = useState<any[]>([]);
  const [detail, setDetail] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [catalystIdx, setCatalystIdx] = useState<number>(0);

  const d = useMemo(
    () => buildMacroMarketTransmission({ stocks, overview, quotes, benchmarks, calendarEvents }),
    [stocks, overview, quotes, benchmarks, calendarEvents]
  );
  const o = d.overview;

  const issuerOptions = useMemo(
    () => [...stocks].sort((a, b) => (b.tradingValue ?? 0) - (a.tradingValue ?? 0)).slice(0, 100),
    [stocks]
  );
  const effectiveIssuer = issuerSymbol && stocks.some((s) => s.symbol === issuerSymbol)
    ? issuerSymbol
    : (issuerOptions[0]?.symbol ?? '');
  const issuerStock = stocks.find((s) => s.symbol === effectiveIssuer) ?? null;
  const issuerSector = issuerStock?.sectorName ?? 'Lainnya';
  const issuerIndustry = (issuerStock as any)?.industryName ?? null;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    const forceQ = refreshTick > 0 ? '?refresh=1' : '';
    Promise.allSettled([
      fetchJson<any>(`/api/market/global-macro${forceQ}`),
      fetchJson<any>('/api/market/economic-calendar'),
      fetchJson<any>('/api/market/breadth-history?days=250&universe=250'),
      fetchJson<any>(`/api/market/indices/${encodeURIComponent('^JKSE')}/history`),
    ]).then(([macro, cal, breadth, idx]) => {
      if (!alive) return;
      if (macro.status === 'fulfilled') {
        const v: any = macro.value;
        setQuotes(Array.isArray(v?.quotes) ? v.quotes : Array.isArray(v) ? v : []);
        setBenchmarks(v?.benchmarks ?? null);
      }
      if (cal.status === 'fulfilled') {
        const v: any = cal.value;
        setCalendarEvents(Array.isArray(v?.events) ? v.events : []);
      }
      if (breadth.status === 'fulfilled') setBreadthPayload(breadth.value);
      else setError('Histori likuiditas/breadth mengalami gangguan sementara.');
      if (idx.status === 'fulfilled') {
        const v: any = idx.value;
        setIndexBars(Array.isArray(v?.bars) ? v.bars : []);
      }
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [refreshTick]);

  useEffect(() => {
    if (!effectiveIssuer) return;
    let alive = true;
    fetchJson<any>(`/api/market/stocks/${encodeURIComponent(effectiveIssuer)}`)
      .then((v) => { if (alive) setDetail(v); })
      .catch(() => { if (alive) setDetail(null); });
    return () => { alive = false; };
  }, [effectiveIssuer, refreshTick]);

  const variable = MACRO_VARIABLES.find((v) => v.id === variableId) ?? MACRO_VARIABLES[2];
  const quoteFor = (symbol: string) => quotes.find((q) => q.symbol === symbol) ?? null;

  const issuerFinancials = useMemo<IssuerMacroFinancials>(() => {
    const statements = (detail?.financials?.statements ?? detail?.statements ?? []) as any[];
    const ratios = (detail?.financials?.ratios ?? detail?.ratios ?? []) as any[];
    const years = buildYearFinancials(statements, ratios);
    const latest = years[years.length - 1];
    if (!latest) {
      return { operatingMarginPct: (issuerStock as any)?.ratios?.operatingMarginPct ?? null, cashConversion: null, netDebt: null, netIncome: null, ebitProxyFactor: 1 };
    }
    const ebitda = latest.operatingProfit != null && latest.depreciation != null ? latest.operatingProfit + latest.depreciation : latest.operatingProfit;
    const cashConv = latest.fcf != null && ebitda ? Math.min(1.5, Math.max(0, latest.fcf / Math.abs(ebitda))) : null;
    return {
      operatingMarginPct: latest.operatingMarginPct,
      cashConversion: cashConv,
      netDebt: latest.totalDebt != null && latest.cash != null ? latest.totalDebt - latest.cash : null,
      netIncome: latest.netIncome,
      ebitProxyFactor: latest.operatingProfit != null && ebitda ? latest.operatingProfit / ebitda : 1,
    };
  }, [detail, issuerStock]);

  const fan = useMemo(
    () => buildMacroScenarioFan({ variableId, sector: issuerSector, industry: issuerIndustry, commodityId, financials: issuerFinancials }),
    [variableId, issuerSector, issuerIndustry, commodityId, issuerFinancials]
  );
  const atShock = fan?.atShock(shockPct) ?? null;

  const observedShocks = useMemo(() => {
    const usdChange = quoteFor('USDIDR=X')?.changePct ?? null;
    const commOption = COMMODITY_OPTIONS.find((c) => c.id === commodityId);
    const commChange = commOption?.providerSymbol ? (quoteFor(commOption.providerSymbol)?.changePct ?? null) : null;
    return [
      { variableId: 'USDIDR' as MacroVariableId, label: 'USD/IDR', shock: usdChange != null ? Number(usdChange) : null, basis: 'Perubahan USDIDR=X terobservasi (global-macro)' },
      { variableId: 'COMMODITY' as MacroVariableId, label: `Komoditas (${commOption?.label ?? commodityId})`, shock: commChange != null ? Number(commChange) : null, basis: commOption?.available ? 'Perubahan harga komoditas terobservasi (global-macro)' : `${commOption?.label} tidak tersedia di provider` },
      { variableId: 'GROWTH' as MacroVariableId, label: 'Pertumbuhan (proksi IHSG)', shock: overview?.indices?.[0]?.changePct != null ? Number(overview.indices[0].changePct) : null, basis: 'Proksi perubahan IHSG snapshot — BUKAN pertumbuhan PDB' },
      { variableId: 'RATES' as MacroVariableId, label: 'Suku bunga', shock: null, basis: 'Seri BI Rate tidak tersedia pada context existing' },
      { variableId: 'INFLATION' as MacroVariableId, label: 'Inflasi', shock: null, basis: 'Seri inflasi tidak tersedia pada context existing' },
    ];
  }, [quotes, commodityId, overview]);

  const issuerProfile = useMemo(
    () => buildIssuerMacroProfile({ sector: issuerSector, industry: issuerIndustry, observedShocks, financials: issuerFinancials, commodityId }),
    [issuerSector, issuerIndustry, observedShocks, issuerFinancials, commodityId]
  );

  const regime = useMemo(() => buildRegimeTimeline(indexBars, 250), [indexBars]);
  const regimeByDate = useMemo(() => new Map(regime.points.map((p) => [p.date, p.regime])), [regime]);

  const catalystEvent = calendarEvents[Math.min(catalystIdx, Math.max(0, calendarEvents.length - 1))] ?? null;
  const catalystTimeline = useMemo(() => {
    const sectorStocks = stocks.filter((s) => (s.sectorName ?? '') === issuerSector);
    const sectorAvg = sectorStocks.length ? sectorStocks.reduce((a, s) => a + ((s.changePct ?? 0)), 0) / sectorStocks.length : null;
    const observed = observedShocks.find((s) => s.variableId === variableId);
    const fanForObs = buildMacroScenarioFan({ variableId, sector: issuerSector, industry: issuerIndustry, commodityId, financials: issuerFinancials });
    return buildCatalystTimeline({
      eventTitle: catalystEvent?.title ?? 'Tidak ada event kalender terpilih',
      eventDate: catalystEvent?.date ?? null,
      variableLabel: observed?.label ?? variable.label,
      observedChangePct: observed?.shock ?? null,
      sector: issuerSector,
      sectorAvgChangePct: sectorAvg,
      issuerSymbol: effectiveIssuer,
      issuerChangePct: issuerStock?.changePct ?? null,
      impactAtObserved: observed?.shock != null && fanForObs ? fanForObs.atShock(observed.shock) : null,
      basis: fanForObs?.coeff?.basis ?? 'Koefisien tidak terdefinisi untuk sektor ini.',
    });
  }, [catalystEvent, observedShocks, variableId, issuerSector, issuerIndustry, commodityId, issuerFinancials, stocks, effectiveIssuer, issuerStock, variable]);

  const liquidityHeatmap = useMemo(() => {
    const cutoffDays = Number(periodDays) || 250;
    const sectors: any[] = breadthPayload?.sectorLiquidity ?? [];
    const dates: string[] = breadthPayload?.sectorLiquidity?.[0]?.points?.map((p: any) => p.date) ?? [];
    const slicedDates = dates.slice(-Math.ceil(cutoffDays / 5));
    const rows = sectors.map((s: any) => ({
      sector: s.sector,
      cells: (s.points as any[]).filter((p: any) => slicedDates.includes(p.date)).map((p: any) => ({
        date: p.date,
        share: p.tvSharePct,
        turnover: p.turnoverPct,
        regime: regimeByDate.get(p.date) ?? null,
      })),
    })).filter((r) => r.cells.length > 0);
    const latestShares = rows.map((r) => ({ sector: r.sector, share: r.cells[r.cells.length - 1]?.share ?? null, turnover: r.cells[r.cells.length - 1]?.turnover ?? null }));
    return { dates: slicedDates, rows, latestShares };
  }, [breadthPayload, periodDays, regimeByDate]);

  const fairValue = useMemo(() => {
    const statements = (detail?.financials?.statements ?? detail?.statements ?? []) as any[];
    const ratios = (detail?.financials?.ratios ?? detail?.ratios ?? []) as any[];
    const years = buildYearFinancials(statements, ratios);
    const latest = years[years.length - 1];
    const growth = (issuerStock as any)?.ratios?.revenueGrowthPct != null ? Number((issuerStock as any).ratios.revenueGrowthPct) / 100 : (latest?.revenueGrowthPct ?? null);
    return buildFairValueTornado({
      freeCashFlow: latest?.fcf ?? (issuerStock as any)?.ratios?.freeCashFlow ?? null,
      sharesOutstanding: (issuerStock as any)?.sharesOutstanding ?? null,
      netDebt: latest && latest.totalDebt != null && latest.cash != null ? latest.totalDebt - latest.cash : null,
      growthRate: growth ?? 0.08,
      sector: issuerSector,
      industry: issuerIndustry,
      commodityId,
    });
  }, [detail, issuerStock, issuerSector, issuerIndustry, commodityId]);

  const fanOption = useMemo<EChartsCoreOption>(() => {
    if (!fan) return {} as EChartsCoreOption;
    const pts = fan.points;
    const bandBase = pts.map((p) => p.ebitdaLowPct ?? 0);
    const bandRange = pts.map((p) => (p.ebitdaHighPct != null && p.ebitdaLowPct != null ? p.ebitdaHighPct - p.ebitdaLowPct : 0));
    return {
      tooltip: {
        trigger: 'axis',
        formatter: (params: any) => {
          const arr = Array.isArray(params) ? params : [params];
          const shock = arr[0]?.axisValue;
          const lines = arr.filter((x: any) => x.seriesName !== 'EBITDA band base').map((x: any) => `${x.marker}${x.seriesName}: <b>${x.value}%</b>`);
          return `<b>Shock ${shock}${variable.unit}</b><br/>${lines.join('<br/>')}`;
        },
      },
      legend: { textStyle: { color: '#8FA3BF' }, top: 0 },
      xAxis: { type: 'value', name: `${variable.label} shock (${variable.unit})`, nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: '#8FA3BF' }, axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.12)' } } },
      yAxis: { type: 'value', name: 'Dampak finansial %', axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono', formatter: '{value}%' }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.12)' } }, nameTextStyle: { color: '#8FA3BF' } },
      series: [
        { name: 'EBITDA band base', type: 'line', stack: 'band', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { opacity: 0 }, silent: true, data: bandBase },
        { name: 'EBITDA uncertainty (koefisien ×0.5–1.5)', type: 'line', stack: 'band', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: AMBER, opacity: 0.18 }, data: bandRange },
        { name: 'Revenue %', type: 'line', smooth: true, symbol: 'circle', symbolSize: 5, lineStyle: { color: CYAN, width: 2 }, itemStyle: { color: CYAN }, data: pts.map((p) => [p.shock, p.revenuePct]) },
        { name: 'EBITDA %', type: 'line', smooth: true, symbol: 'circle', symbolSize: 5, lineStyle: { color: EMERALD, width: 2.4 }, itemStyle: { color: EMERALD }, data: pts.map((p) => [p.shock, p.ebitdaPct]) },
        { name: 'Fair Value %', type: 'line', smooth: true, symbol: 'circle', symbolSize: 5, lineStyle: { color: VIOLET, width: 2.4 }, itemStyle: { color: VIOLET }, data: pts.map((p) => [p.shock, p.fairValuePct]) },
        { name: 'Shock terpilih', type: 'line', silent: true, symbol: 'diamond', symbolSize: 12, lineStyle: { opacity: 0 }, itemStyle: { color: AMBER }, data: [[shockPct, fan.atShock(shockPct).fairValuePct ?? 0]] },
      ],
    } as EChartsCoreOption;
  }, [fan, variable, shockPct]);

  const heatmapOption = useMemo<EChartsCoreOption>(() => {
    const rows = liquidityHeatmap.rows;
    const dates = liquidityHeatmap.dates;
    const data: any[] = [];
    rows.forEach((r, yi) => {
      r.cells.forEach((cell) => {
        const xi = dates.indexOf(cell.date);
        if (xi < 0) return;
        data.push({ value: [xi, yi, cell.share], name: r.sector, raw: { ...cell, sector: r.sector } });
      });
    });
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => {
          const raw = p?.data?.raw;
          if (!raw) return '';
          return `<b>${raw.sector}</b> · ${raw.date}<br/>Share trading value: ${raw.share}%<br/>Turnover proxy: ${raw.turnover != null ? `${raw.turnover}%` : 'INSUFFICIENT DATA'}<br/>Regime IHSG: ${raw.regime ?? 'INSUFFICIENT DATA'}`;
        },
      },
      grid: { left: 130, right: 70, top: 30, bottom: 52 },
      xAxis: {
        type: 'category', data: dates.map((d) => d.slice(5)),
        axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono', interval: 2 },
        splitArea: { show: false },
      },
      yAxis: {
        type: 'category', inverse: true, data: rows.map((r) => r.sector),
        axisLabel: { color: '#E6EDF7', fontFamily: 'JetBrains Mono', fontSize: 9 },
        splitArea: { show: false },
      },
      visualMap: {
        min: 0, max: Math.max(10, ...rows.flatMap((r) => r.cells.map((c) => c.share))), calculable: true, orient: 'horizontal', left: 'center', bottom: 0,
        textStyle: { color: '#8FA3BF' },
        inRange: { color: ['#0B1322', '#134E4A', '#25D9F8'] },
      },
      series: [{
        type: 'heatmap',
        label: { show: true, fontSize: 7.5, color: '#E6EDF7', fontFamily: 'JetBrains Mono', formatter: (p: any) => (p.value[2] == null ? '—' : Number(p.value[2]).toFixed(1)) },
        emphasis: { itemStyle: { borderColor: '#E6EDF7', borderWidth: 1 } },
        data,
      }],
    } as EChartsCoreOption;
  }, [liquidityHeatmap]);

  const tornadoOption = useMemo<EChartsCoreOption>(() => {
    const rows = [...fairValue.rows].sort((a, b) => (a.rangePct ?? 0) - (b.rangePct ?? 0));
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => {
          const raw = p?.data?.raw;
          if (!raw) return '';
          return `<b>${raw.parameter}</b><br/>Downside FV: ${raw.downsideFV ?? '—'}<br/>Base FV: ${raw.baseFV ?? '—'}<br/>Upside FV: ${raw.upsideFV ?? '—'}<br/>Rentang: ${raw.rangePct ?? '—'}% · ${raw.changeApplied}`;
        },
      },
      xAxis: { type: 'value', name: 'Fair value per saham (Rp)', axisLabel: { color: '#8FA3BF', fontFamily: 'JetBrains Mono', formatter: (v: number) => fmtNum(v) }, splitLine: { lineStyle: { color: 'rgba(71,123,255,0.12)' } }, nameTextStyle: { color: '#8FA3BF' } },
      yAxis: { type: 'category', inverse: true, data: rows.map((r) => r.parameter), axisLabel: { color: '#E6EDF7', fontSize: 10 } },
      series: [
        {
          name: 'Downside offset', type: 'bar', stack: 'fv',
          itemStyle: { color: 'transparent' },
          emphasis: { disabled: true },
          data: rows.map((r) => r.downsideFV ?? 0),
        },
        {
          name: 'Rentang fair value',
          type: 'bar', stack: 'fv',
          itemStyle: { borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: '#E6EDF7', fontFamily: 'JetBrains Mono', formatter: (p: any) => `${p.data?.raw?.rangePct ?? '—'}%` },
          data: rows.map((r) => ({
            value: r.downsideFV != null && r.upsideFV != null ? Math.max(0, r.upsideFV - r.downsideFV) : 0,
            itemStyle: { color: (r.rangePct ?? 0) >= 20 ? CORAL : (r.rangePct ?? 0) >= 10 ? AMBER : '#477BFF' },
            raw: r,
          })),
        },
      ],
    } as EChartsCoreOption;
  }, [fairValue.rows]);

  return (
    <div className="space-y-4" data-testid="macro-market-transmission-intelligence">
      <Panel title="Macro & Market Transmission Intelligence" subtitle="Satu halaman terpadu M01: scenario fan, catalyst propagation, liquidity regime, fair-value sensitivity. (Orkestrasi terintegrasi; tanpa duplikasi engine existing).">
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            <KpiMetric label="Global Macro Regime" value={o.globalMacroRegime} subValue={benchmarks?.us10yPct != null ? `UST 10Y ${Number(benchmarks.us10yPct).toFixed(2)}% · ${o.commodityExposure}` : `${quotes.length} quote makro aktif`} tone={o.globalMacroRegime.includes('RISK-ON') ? 'positive' : o.globalMacroRegime.includes('RISK-OFF') ? 'negative' : 'neutral'} />
            <KpiMetric label="Indonesia Macro Regime" value={regime.current?.regime ?? o.indonesiaMacroRegime} subValue={regime.current ? `BI ${Number(benchmarks?.biRatePct ?? 5.75).toFixed(2)}% · certainty ${regime.current.certainty ?? '—'}%` : 'Makro RI & IHSG aktif'} tone={regime.current?.regime === 'Bullish' ? 'positive' : regime.current?.regime === 'Bearish' || regime.current?.regime === 'High Volatility' ? 'negative' : 'neutral'} />
            <KpiMetric label="Dislocations" value={String(o.crossAssetDislocations)} subValue="Spread sektor > 1.2% vs IHSG" tone={o.crossAssetDislocations > 0 ? 'warning' : 'positive'} />
            <KpiMetric label="Active Catalysts" value={String(calendarEvents.length || o.activeCatalysts)} subValue="Agenda ekonomi & komoditas" tone={(calendarEvents.length || o.activeCatalysts) ? 'positive' : 'warning'} />
            <KpiMetric label="Liquidity Condition" value={o.liquidityCondition} subValue="Pangsa trading value OHLCV BEI" tone="neutral" />
          </div>

          <div className="rounded-xl border border-[var(--wt-gold-border)] bg-[var(--wt-surface)] p-3">
            <div className="flex flex-wrap items-end gap-2 mb-2">
              <div className="text-xs font-semibold text-[var(--wt-text)] mr-auto">Integrated Intelligence — {effectiveIssuer} ({issuerSector})</div>
              <label className="text-[10px] font-mono text-[var(--wt-muted)]">Issuer
                <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block min-w-[190px]" value={effectiveIssuer} onChange={(e) => setIssuerSymbol(e.target.value)}>
                  {!issuerOptions.some((s) => s.symbol === effectiveIssuer) && effectiveIssuer && <option value={effectiveIssuer}>{effectiveIssuer}</option>}
                  {issuerOptions.map((s) => <option key={s.symbol} value={s.symbol}>{s.symbol} — {String(s.name).slice(0, 28)}</option>)}
                </select>
              </label>
              <button type="button" onClick={() => navigate(`/equity-research/valuation?symbol=${encodeURIComponent(effectiveIssuer)}`)} className="px-2.5 py-1.5 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]">
                Buka Valuation Studio
              </button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
              <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Dominant macro driver: </span><span className="text-[var(--wt-text)]">{issuerProfile.dominantDriver ?? 'INSUFFICIENT DATA'}</span></div>
              <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Net transmission effect: </span><span className="text-[var(--wt-text)]">{issuerProfile.netTransmissionEffectPct != null ? `${issuerProfile.netTransmissionEffectPct}% (ΔFV model)` : 'INSUFFICIENT DATA'}</span></div>
              <div><span className="font-mono text-[10px] uppercase" style={{ color: EMERALD }}>Positive exposure: </span><span className="text-[var(--wt-text)]">{issuerProfile.positiveExposure.join(' · ') || '—'}</span></div>
              <div><span className="font-mono text-[10px] uppercase" style={{ color: CORAL }}>Negative exposure: </span><span className="text-[var(--wt-text)]">{issuerProfile.negativeExposure.join(' · ') || '—'}</span></div>
              <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Estimated financial impact: </span><span className="text-[var(--wt-text)]">{issuerProfile.estimatedFinancialImpact}</span></div>
              <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Fair value sensitivity: </span><span className="text-[var(--wt-text)]">{issuerProfile.fairValueSensitivityPct != null ? `${issuerProfile.fairValueSensitivityPct}%` : 'INSUFFICIENT DATA'}</span></div>
              <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Evidence quality: </span><span className="text-[var(--wt-text)]">{issuerProfile.evidenceQuality}</span></div>
              <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Invalidation trigger: </span><span className="text-[var(--wt-text)]">{issuerProfile.invalidationTrigger}</span></div>
            </div>
          </div>

          <div className="text-[10px] text-[var(--wt-muted)]">Sumber: {d.provenance.source} | Metode: {d.provenance.method} | Periode: {d.provenance.period} | {d.generatedAt}</div>
          <div className="flex flex-wrap gap-2">{d.guards.map((g) => <StatusTextBadge key={g} label={g} tone="warning" />)}</div>
          <div className="flex flex-wrap gap-2">{ENGINES.map((e) => { const I = e.icon; const a = engine === e.id; return <button key={e.id} type="button" onClick={() => setEngine(e.id)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] ${a ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}><I className="w-3.5 h-3.5" />{e.label}</button>; })}</div>
          {(loading || error) && <div className="text-[10px] font-mono text-[var(--wt-muted)]">{loading ? 'Memuat seri makro/likuiditas…' : ''}{error ?? ''} <button type="button" className="underline" onClick={() => setRefreshTick((t) => t + 1)}>Refresh</button></div>}
        </div>
      </Panel>

      <Panel title={ENGINES.find((e) => e.id === engine)?.label ?? 'Engine'} subtitle="Area kerja internal (satu halaman).">
        <div className="p-4 overflow-auto space-y-3">
          {engine === 'fan' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-[10px] font-mono text-[var(--wt-muted)]">Variabel makro
                  <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block min-w-[190px]" value={variableId} onChange={(e) => { const v = e.target.value as MacroVariableId; setVariableId(v); setShockPct(MACRO_VARIABLES.find((x) => x.id === v)?.presets.BASE ?? 0); }}>
                    {MACRO_VARIABLES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                  </select>
                </label>
                {variableId === 'COMMODITY' && (
                  <label className="text-[10px] font-mono text-[var(--wt-muted)]">Komoditas
                    <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block min-w-[180px]" value={commodityId} onChange={(e) => setCommodityId(e.target.value as CommodityId)}>
                      {COMMODITY_OPTIONS.map((c) => <option key={c.id} value={c.id}>{c.label}{c.available ? '' : ' — tidak tersedia'}</option>)}
                    </select>
                  </label>
                )}
                <div>
                  <div className="text-[10px] font-mono text-[var(--wt-muted)] mb-0.5">Skenario</div>
                  <div className="flex gap-1.5">
                    {(Object.keys(variable.presets) as Array<keyof typeof variable.presets>).map((p) => (
                      <button key={p} type="button" onClick={() => setShockPct(variable.presets[p])}
                        className={`px-2 py-1 rounded-md border text-[10px] font-mono ${shockPct === variable.presets[p] ? 'border-[var(--wt-gold-border)] text-[var(--wt-text)] bg-[var(--wt-blue-soft)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>
                        {p} ({variable.presets[p] > 0 ? '+' : ''}{variable.presets[p]})
                      </button>
                    ))}
                  </div>
                </div>
                <label className="text-[10px] font-mono text-[var(--wt-muted)]">Shock: <span className="text-[var(--wt-text)] font-bold">{shockPct > 0 ? '+' : ''}{shockPct}{variable.unit}</span>
                  <input type="range" min={variable.range[0]} max={variable.range[1]} step={variableId === 'RATES' || variableId === 'INFLATION' || variableId === 'GROWTH' ? 0.25 : 1} value={shockPct}
                    onChange={(e) => setShockPct(Number(e.target.value))} className="block w-[240px] mt-1 accent-[#25D9F8]" />
                </label>
              </div>

              {!fan ? (
                <div className="rounded-xl border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/5 px-3 py-3 text-[11px] text-[var(--wt-text)]">
                  INSUFFICIENT DATA — tidak ada koefisien hipotesis untuk {variable.label} pada sektor {issuerSector}. Model tidak mengarang sensitivitas.
                </div>
              ) : (
                <>
                  <EChartBox
                    option={fanOption}
                    height={340}
                    loading={loading}
                    empty={fan.points.length === 0}
                    emptyMessage="INSUFFICIENT DATA — model skenario tidak termuat."
                    exportFilename="macro-scenario-fan"
                    allowSvgExport
                  />
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
                    <KpiMetric label="Revenue Δ" value={fmtPct(atShock?.revenuePct)} subValue="estimasi model" tone={(atShock?.revenuePct ?? 0) >= 0 ? 'positive' : 'negative'} />
                    <KpiMetric label="EBITDA Δ" value={fmtPct(atShock?.ebitdaPct)} subValue="estimasi model" tone={(atShock?.ebitdaPct ?? 0) >= 0 ? 'positive' : 'negative'} />
                    <KpiMetric label="Net Income Δ" value={fmtPct(atShock?.netIncomePct)} subValue="pajak asumsi 22%" tone={(atShock?.netIncomePct ?? 0) >= 0 ? 'positive' : 'negative'} />
                    <KpiMetric label="FCF Δ" value={fmtPct(atShock?.fcfPct)} subValue={issuerFinancials.cashConversion != null ? 'cash conv. terukur' : 'butuh konversi kas'} tone={(atShock?.fcfPct ?? 0) >= 0 ? 'positive' : 'negative'} />
                    <KpiMetric label="Fair Value Δ" value={fmtPct(atShock?.fairValuePct)} subValue="model skenario" tone={(atShock?.fairValuePct ?? 0) >= 0 ? 'positive' : 'negative'} />
                  </div>
                  <div className="text-[10px] text-[var(--wt-muted)] leading-relaxed">
                    Basis koefisien: {fan.coeff?.basis ?? 'INSUFFICIENT DATA'} Pita ketidakpastian = koefisien ×0.5–×1.5 (rentang asumsi model, bukan distribusi probabilitas). {fan.methodology}
                  </div>
                </>
              )}

              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                <div className="text-xs font-semibold text-[var(--wt-text)] px-3 pt-2">Macro-to-Equity Transmission (engine existing — snapshot)</div>
                <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Sector</th><th className="p-2 text-left">Macro Driver</th><th className="p-2 text-left">Observed Proxy</th><th className="p-2 text-left">Transmission Path</th><th className="p-2 text-left">Confidence</th></tr></thead>
                  <tbody>{d.macroTransmission.map((r) => (<tr key={r.sector} className="border-b border-[var(--wt-border)]"><td className="p-2">{r.sector}</td><td className="p-2 text-[var(--wt-muted)]">{r.macroDriver}</td><td className="p-2 font-mono">{r.observedProxy}</td><td className="p-2 text-[var(--wt-muted)]">{r.transmission}</td><td className="p-2">{r.confidence}</td></tr>))}</tbody></table>
              </div>
            </div>
          )}

          {engine === 'catalyst' && (
            <div className="space-y-3">
              <label className="text-[10px] font-mono text-[var(--wt-muted)] block">Katalis (event kalender ekonomi)
                <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block w-full max-w-[640px]" value={catalystIdx} onChange={(e) => setCatalystIdx(Number(e.target.value))}>
                  {calendarEvents.length === 0 && <option value={0}>INSUFFICIENT DATA — kalender belum termuat</option>}
                  {calendarEvents.map((e: any, i: number) => <option key={String(e.id ?? i)} value={i}>{String(e.date ?? '—').slice(0, 10)} · {String(e.title ?? 'Event')} ({e.status ?? '-'})</option>)}
                </select>
              </label>
              <div className="flex items-stretch gap-1 overflow-x-auto pb-1">
                {catalystTimeline.map((s, i) => (
                  <React.Fragment key={s.stage}>
                    <div className="min-w-[168px] flex-1 rounded-xl border p-3" style={{ borderColor: i === catalystTimeline.length - 1 ? '#FF647C' : '#22304F', background: '#111A2B' }}>
                      <div className="text-[9px] font-mono uppercase" style={{ color: i === 0 ? '#A78BFA' : i === catalystTimeline.length - 1 ? '#FF647C' : '#25D9F8' }}>{s.stage}</div>
                      <div className="text-[11px] font-semibold text-[var(--wt-text)] mt-1 leading-snug">{s.title}</div>
                      <div className="text-[10px] text-[var(--wt-muted)] mt-1 leading-snug">{s.detail}</div>
                      <div className="text-[9px] font-mono text-[var(--wt-muted)] mt-1.5">Evidence: {s.evidence} · Confidence: {s.confidence}</div>
                      <div className="text-[9px] text-[var(--wt-warning)] mt-0.5">{s.lagNote}</div>
                    </div>
                    {i < catalystTimeline.length - 1 && <div className="self-center text-[var(--wt-muted)] shrink-0">→</div>}
                  </React.Fragment>
                ))}
              </div>
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                <div className="text-xs font-semibold text-[var(--wt-text)] px-3 pt-2">Cross-Asset Dislocation (engine existing — draf/legacy)</div>
                <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Asset Pair</th><th className="p-2 text-left">Relation / Spread</th><th className="p-2 text-left">Z-Score</th><th className="p-2 text-left">Hedge Ratio</th><th className="p-2 text-left">Status</th></tr></thead>
                  <tbody>{d.dislocations.map((r) => (<tr key={r.pair} className="border-b border-[var(--wt-border)]"><td className="p-2">{r.pair}</td><td className="p-2 font-mono">{r.relation}</td><td className="p-2">{r.zScore}</td><td className="p-2">{r.hedgeRatio}</td><td className="p-2"><StatusTextBadge label={r.status} tone="warning" /></td></tr>))}</tbody></table>
                <div className="px-3 pb-2 text-[10px] text-[var(--wt-muted)]">Untuk dislocation statistik penuh (rolling Z terukur) gunakan Cross-Market Intelligence Center — panel itu memakai histori berpasangan yang sama dengan metodologi yang diungkapkan di sana.</div>
              </div>
            </div>
          )}

          {engine === 'liquidity' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-[10px] font-mono text-[var(--wt-muted)]">Periode heatmap
                  <select className="wt-input !py-1 !px-2 !text-[11px] font-mono mt-0.5 block" value={periodDays} onChange={(e) => setPeriodDays(e.target.value)}>
                    <option value="90">±90 sesi (sampel 5-sesi)</option><option value="180">±180 sesi</option><option value="250">250 sesi</option>
                  </select>
                </label>
                <span className="text-[10px] font-mono text-[var(--wt-muted)] pb-1">
                  Sel = pangsa trading value sektor per tanggal sampel · tooltip memuat turnover proxy & regime IHSG · sumber: agregasi server market_prices (universe likuid teratas, membership sektor saat ini)
                </span>
              </div>
              <EChartBox
                option={heatmapOption}
                height={380}
                loading={loading}
                error={error}
                empty={liquidityHeatmap.rows.length === 0}
                emptyMessage="INSUFFICIENT DATA — histori trading value per sektor tidak tersedia."
                exportFilename="liquidity-regime-heatmap"
                allowSvgExport
              />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                {liquidityHeatmap.latestShares.slice(0, 4).map((s) => (
                  <KpiMetric key={s.sector} label={s.sector} value={`${s.share ?? 'INSUFFICIENT DATA'}% share`} subValue={liquidityRegimeLabel({ tvSharePct: s.share, turnoverPct: s.turnover, breadthPctAboveSma50: regime.current?.regime === 'Bullish' ? 60 : null })} tone="neutral" />
                ))}
                {liquidityHeatmap.latestShares.length === 0 && <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA</div>}
              </div>
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                <div className="text-xs font-semibold text-[var(--wt-text)] px-3 pt-2">Liquidity Regime (engine existing — snapshot)</div>
                <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Sector</th><th className="p-2 text-left">Metric</th><th className="p-2 text-left">Value</th><th className="p-2 text-left">Regime</th><th className="p-2 text-left">Note</th></tr></thead>
                  <tbody>{d.liquidity.map((r) => (<tr key={r.sector} className="border-b border-[var(--wt-border)]"><td className="p-2">{r.sector}</td><td className="p-2 text-[var(--wt-muted)]">{r.metric}</td><td className="p-2 font-mono">{r.value}</td><td className="p-2"><StatusTextBadge label={r.regime} tone="warning" /></td><td className="p-2 text-[var(--wt-muted)]">{r.note}</td></tr>))}</tbody></table>
              </div>
            </div>
          )}

          {engine === 'fairvalue' && (
            <div className="space-y-3">
              {fairValue.status !== 'VALID' ? (
                <div className="rounded-xl border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/5 px-3 py-3 text-[11px] text-[var(--wt-text)]">
                  INSUFFICIENT DATA — valuasi DCF tidak dapat dijalankan untuk {effectiveIssuer}: {fairValue.reason ?? 'input tidak lengkap.'} Buka Valuation Studio untuk model lengkap dengan proyeksi 3-statements.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-[var(--wt-muted)]">Base fair value (DCF existing <span className="font-mono">calculateDCF</span>):</span>
                    <span className="font-mono text-[13px] font-bold" style={{ color: CYAN }}>Rp{fmtNum(fairValue.baseFV)}</span>
                    <span className="font-mono text-[10px] text-[var(--wt-muted)]">per saham {effectiveIssuer}</span>
                    <button type="button" onClick={() => navigate(`/equity-research/valuation?symbol=${encodeURIComponent(effectiveIssuer)}`)} className="ml-auto px-2.5 py-1 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]">
                      Drill ke Valuation Studio
                    </button>
                  </div>
                  <EChartBox
                    option={tornadoOption}
                    height={340}
                    loading={loading}
                    empty={fairValue.rows.length === 0}
                    emptyMessage="INSUFFICIENT DATA — sensitifitas tidak terhitung."
                    exportFilename="fair-value-sensitivity-tornado"
                    allowSvgExport
                  />
                  <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                    <table className="w-full text-[11px]">
                      <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Parameter</th><th className="p-2 text-right">Downside FV</th><th className="p-2 text-right">Base FV</th><th className="p-2 text-right">Upside FV</th><th className="p-2 text-right">Rentang</th><th className="p-2 text-left">Perubahan yang diterapkan</th></tr></thead>
                      <tbody>
                        {fairValue.rows.map((r) => (
                          <tr key={r.parameter} className="border-b border-[var(--wt-border)]">
                            <td className="p-2 text-[var(--wt-text)]">{r.parameter}</td>
                            <td className="p-2 text-right font-mono" style={{ color: CORAL }}>{fmtNum(r.downsideFV)}</td>
                            <td className="p-2 text-right font-mono">{fmtNum(r.baseFV)}</td>
                            <td className="p-2 text-right font-mono" style={{ color: EMERALD }}>{fmtNum(r.upsideFV)}</td>
                            <td className="p-2 text-right font-mono">{r.rangePct != null ? `${r.rangePct}%` : '—'}</td>
                            <td className="p-2 text-[var(--wt-muted)]">{r.changeApplied}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="text-[10px] text-[var(--wt-muted)] leading-relaxed">
                    Asumsi dasar: {fairValue.assumptions.join(' · ')}. Tornado memakai engine DCF existing (`calculateDCF`) dengan satu parameter diubah per baris — bukan model valuasi baru. Rentang adalah sensitivitas skenario, bukan distribusi probabilitas.
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </Panel>

      <Panel title="Integrated Market Opportunity Assessment" subtitle="Gabungan transparan (tanpa skor opaq). Bukan sinyal beli/jual otomatis.">
        <div className="p-4 overflow-auto">
          <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Symbol</th><th className="p-2 text-left">Sector</th><th className="p-2 text-left">Macro Transmission</th><th className="p-2 text-left">Catalyst</th><th className="p-2 text-left">Dislocation</th><th className="p-2 text-left">Liquidity</th><th className="p-2 text-left">Valuation</th><th className="p-2 text-right">Priority (proxy)</th><th className="p-2 text-left">Confidence</th></tr></thead>
            <tbody>{d.integrated.map((r) => (<tr key={r.symbol} className="border-b border-[var(--wt-border)] cursor-pointer hover:bg-[var(--wt-blue-soft)]" onClick={() => setIssuerSymbol(r.symbol)}><td className="p-2 font-mono">{r.symbol}</td><td className="p-2">{r.sector}</td><td className="p-2">{r.macroTransmission}</td><td className="p-2">{r.catalyst}</td><td className="p-2">{r.dislocation}</td><td className="p-2">{r.liquidity}</td><td className="p-2">{r.valuationImplication}</td><td className="p-2 text-right font-mono">{r.researchPriority.toFixed(1)}</td><td className="p-2">{r.confidence}</td></tr>))}</tbody></table>
          <div className="mt-3 text-[10px] text-[var(--wt-muted)]">Evidence/provenance: {d.provenance.source}. Gunakan Cross-Market Intel / Economic Intel / Opportunity Hub untuk detail engine existing; halaman ini mengorkestrasi tampilan lintas-engine tanpa membuat pipeline data palsu. Klik baris untuk menjadikan issuer aktif.</div>
        </div>
      </Panel>
    </div>
  );
}
