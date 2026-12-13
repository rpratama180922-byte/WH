import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BarChart3,
  Coins,
  Compass,
  Filter,
  Layers,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { EChartBox, Panel, SectionHeader } from '../ui/TerminalPrimitives.tsx';
import { SemanticLegendBadge } from '../ui/SemanticLegend.tsx';
import { getChartTokens, type SemanticLegendKey } from '../../lib/designTokens.ts';
import { formatCompactIDR, formatIDR, formatPct } from '../../lib/finance.ts';
import type { StockSummary } from '../../context/TerminalContext.tsx';
import type { AttributionInputRow } from './FioriExecutiveAnalyticsDeck.tsx';

export interface ExecutiveInsightCard {
  id: string;
  category: 'VALUATION' | 'RISK' | 'INCOME' | 'SECTOR' | 'QUALITY' | 'PORTFOLIO';
  categoryLabel: string;
  legendType: SemanticLegendKey;
  title: string;
  headlineMetric: string;
  summary: string;
  actionLabel: string;
  actionTo: string;
}

interface AlignedPoint {
  date: string;
  portfolioIdx: number;
  ihsgIdx?: number;
  benchmarkIdx?: number;
  drawdownPct?: number;
}

export function FinanceInsightsAndVizDeck({
  stocks,
  attributionRows,
  alignedSeries,
  portfolioSummary,
  riskMetrics,
  usdIdrRate,
  isDark,
  onSelectSymbol,
}: {
  stocks: StockSummary[];
  attributionRows: AttributionInputRow[];
  alignedSeries: AlignedPoint[];
  portfolioSummary?: {
    totalValue: number;
    equityValue: number;
    cashBalance: number;
    netExternalCashflow: number;
    realizedPnl: number;
    unrealizedPnl: number;
    dividendIncome: number;
    totalReturnPct: number | null;
  };
  riskMetrics: {
    annualizedVolatilityPct: number;
    maxDrawdownPct: number;
    sharpeRatio: number | null;
    beta: number | null;
  };
  usdIdrRate: number | null;
  isDark: boolean;
  onSelectSymbol?: (symbol: string) => void;
}) {
  const [insightFilter, setInsightFilter] = useState<'ALL' | ExecutiveInsightCard['category']>('ALL');
  const [sectorMetricMode, setSectorMetricMode] = useState<'roe_yield' | 'return_cap'>('roe_yield');

  const ct = getChartTokens(isDark);

  // 1. Compute rich sector finance aggregates across all 116+ Emiten Tbk
  const sectorFinanceRows = useMemo(() => {
    const map = new Map<
      string,
      {
        sector: string;
        count: number;
        totalCap: number;
        weightedRetNum: number;
        roeVals: number[];
        yieldVals: number[];
        perVals: number[];
        pbvVals: number[];
        adv: number;
        dec: number;
      }
    >();

    for (const s of stocks) {
      const key = s.sectorName || 'Lainnya';
      const cur = map.get(key) ?? {
        sector: key,
        count: 0,
        totalCap: 0,
        weightedRetNum: 0,
        roeVals: [],
        yieldVals: [],
        perVals: [],
        pbvVals: [],
        adv: 0,
        dec: 0,
      };
      const cap = Math.max(1e9, s.marketCap ?? 0);
      cur.count += 1;
      cur.totalCap += cap;
      cur.weightedRetNum += cap * s.changePct;
      if (s.changePct > 0.01) cur.adv += 1;
      else if (s.changePct < -0.01) cur.dec += 1;
      if (s.ratios?.roePct != null && Number.isFinite(s.ratios.roePct) && Math.abs(s.ratios.roePct) < 120) {
        cur.roeVals.push(s.ratios.roePct);
      }
      if (s.ratios?.dividendYieldPct != null && s.ratios.dividendYieldPct >= 0 && s.ratios.dividendYieldPct <= 25) {
        cur.yieldVals.push(s.ratios.dividendYieldPct);
      }
      if (s.ratios?.per != null && s.ratios.per > 0 && s.ratios.per < 80) {
        cur.perVals.push(s.ratios.per);
      }
      if (s.ratios?.pbv != null && s.ratios.pbv > 0 && s.ratios.pbv < 25) {
        cur.pbvVals.push(s.ratios.pbv);
      }
      map.set(key, cur);
    }

    const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

    return Array.from(map.values())
      .map((r) => ({
        sector: r.sector,
        shortSector: r.sector.length > 16 ? `${r.sector.slice(0, 15)}…` : r.sector,
        count: r.count,
        totalCapT: Number((r.totalCap / 1e12).toFixed(1)),
        weightedChangePct: r.totalCap > 0 ? Number((r.weightedRetNum / r.totalCap).toFixed(2)) : 0,
        avgRoePct: Number(avg(r.roeVals).toFixed(1)),
        avgYieldPct: Number(avg(r.yieldVals).toFixed(2)),
        avgPer: Number(avg(r.perVals).toFixed(1)),
        avgPbv: Number(avg(r.pbvVals).toFixed(2)),
        adv: r.adv,
        dec: r.dec,
      }))
      .sort((a, b) => b.totalCapT - a.totalCapT);
  }, [stocks]);

  // 2. Compute 10 Dynamic Multi-Dimensional Executive Insights
  const insights = useMemo<ExecutiveInsightCard[]>(() => {
    const cards: ExecutiveInsightCard[] = [];
    const holdingSymbols = new Set(attributionRows.map((h) => h.symbol));

    // (1) Undervalued High-Quality Screener Pick across 116+ stocks
    const qualityValue = stocks
      .filter(
        (s) =>
          (s.ratios?.per ?? 99) > 2 &&
          (s.ratios?.per ?? 99) <= 13 &&
          (s.ratios?.roePct ?? 0) >= 14 &&
          (s.ratios?.pbv ?? 99) <= 2.8
      )
      .sort((a, b) => (b.ratios?.roePct ?? 0) - (a.ratios?.roePct ?? 0));

    if (qualityValue.length > 0) {
      const topPick = qualityValue[0];
      const names = qualityValue
        .slice(0, 4)
        .map((s) => s.symbol)
        .join(', ');
      cards.push({
        id: 'insight-quality-value',
        category: 'VALUATION',
        categoryLabel: 'Valuasi & Margin',
        legendType: 'assumption',
        title: `${qualityValue.length} Emiten Kualitas Tinggi di Valuasi Diskon`,
        headlineMetric: `${topPick.symbol} · PER ${topPick.ratios?.per?.toFixed(1)}x · ROE ${topPick.ratios?.roePct?.toFixed(1)}%`,
        summary: `Pemindaian ${stocks.length} perusahaan terbuka BEI menemukan emiten berprofitabilitas ROE ≥ 14% dengan PER ≤ 13x dan PBV ≤ 2,8x, dipimpin oleh ${names}.`,
        actionLabel: `Bedah Valuasi ${topPick.symbol}`,
        actionTo: `/valuation?symbol=${topPick.symbol}`,
      });
    }

    // (2) Dividend Income Powerhouse
    const highDiv = stocks
      .filter((s) => (s.ratios?.dividendYieldPct ?? 0) >= 4.5 && (s.ratios?.dividendYieldPct ?? 0) <= 20)
      .sort((a, b) => (b.ratios?.dividendYieldPct ?? 0) - (a.ratios?.dividendYieldPct ?? 0));
    const portDivYield =
      attributionRows.length > 0
        ? attributionRows.reduce((acc, h) => {
            const st = stocks.find((x) => x.symbol === h.symbol);
            return acc + ((st?.ratios?.dividendYieldPct ?? 0) * h.weightPct) / 100;
          }, 0)
        : 0;
    const estAnnualDiv = ((portfolioSummary?.equityValue ?? 0) * portDivYield) / 100;
    cards.push({
      id: 'insight-dividend-income',
      category: 'INCOME',
      categoryLabel: 'Dividen & Arus Kas',
      legendType: 'live',
      title: 'Proyeksi Pendapatan Pasif & Pemimpin Dividen BEI',
      headlineMetric:
        portDivYield > 0
          ? `Yield Portofolio ${portDivYield.toFixed(2)}% (~${formatCompactIDR(estAnnualDiv)}/thn)`
          : `${highDiv.length} Emiten Yield ≥ 4,5%`,
      summary:
        highDiv.length > 0
          ? `Sebanyak ${highDiv.length} emiten Tbk menawarkan imbal hasil dividen di atas 4,5%, dipimpin ${highDiv
              .slice(0, 3)
              .map((d) => `${d.symbol} (${d.ratios?.dividendYieldPct?.toFixed(1)}%)`)
              .join(', ')}.`
          : 'Pantau kalender cum-date dividen interim dan final emiten BEI untuk menjaga arus kas masuk portofolio.',
      actionLabel: 'Buka Kalender Dividen',
      actionTo: '/dividends',
    });

    // (3) Portfolio Concentration & HHI Diagnostic
    const hhi = attributionRows.reduce((s, r) => s + r.weightPct * r.weightPct, 0);
    const topHolding = [...attributionRows].sort((a, b) => b.weightPct - a.weightPct)[0];
    const sectorWeightMap = new Map<string, number>();
    for (const h of attributionRows) {
      sectorWeightMap.set(h.sectorName, (sectorWeightMap.get(h.sectorName) ?? 0) + h.weightPct);
    }
    const topSectorAlloc = Array.from(sectorWeightMap.entries()).sort((a, b) => b[1] - a[1])[0];
    const isConcentrated = (topHolding?.weightPct ?? 0) > 25 || (topSectorAlloc?.[1] ?? 0) > 45;
    cards.push({
      id: 'insight-concentration-hhi',
      category: 'RISK',
      categoryLabel: 'Konsentrasi & Risiko',
      legendType: isConcentrated ? 'risk' : 'live',
      title: isConcentrated ? 'Konsentrasi Portofolio Perlu Penyeimbangan' : 'Struktur Diversifikasi Portofolio Terjaga',
      headlineMetric: `HHI ${Math.round(hhi).toLocaleString('id-ID')} · Top ${topHolding ? `${topHolding.symbol} ${topHolding.weightPct.toFixed(1)}%` : '—'}`,
      summary: topSectorAlloc
        ? `Eksposur sektor terbesar berada pada ${topSectorAlloc[0]} sebesar ${topSectorAlloc[1].toFixed(1)}%. ${
            isConcentrated
              ? 'Pertimbangkan rotasi sebagian ke sektor defensif seperti Kesehatan, Konsumen Primer, atau Infrastruktur untuk menekan volatilitas.'
              : 'Sebaran bobot antar saham dan sektor masih berada dalam zona terkendali sesuai prinsip manajemen risiko.'
          }`
        : 'Tambahkan minimal 5 emiten lintas sektor untuk mengaktifkan diagnostik konsentrasi Herfindahl-Hirschman Index.',
      actionLabel: 'Audit Risiko & Optimasi',
      actionTo: '/risk',
    });

    // (4) Risk-Adjusted Efficiency (Sharpe & Max Drawdown)
    const sharpe = riskMetrics.sharpeRatio;
    const maxDd = riskMetrics.maxDrawdownPct;
    const vol = riskMetrics.annualizedVolatilityPct;
    cards.push({
      id: 'insight-risk-efficiency',
      category: 'RISK',
      categoryLabel: 'Efisiensi Risiko',
      legendType: sharpe !== null && sharpe < 0.4 ? 'risk' : 'quant',
      title:
        sharpe !== null && sharpe >= 1
          ? 'Efisiensi Imbal Hasil Terhadap Risiko Unggul'
          : 'Pantau Volatilitas & Kedalaman Drawdown',
      headlineMetric: `Sharpe ${sharpe !== null ? sharpe.toFixed(2) : '—'} · Vol ${vol.toFixed(1)}% · MaxDD ${formatPct(maxDd, 1)}`,
      summary: `Dengan beta historis ${riskMetrics.beta !== null ? riskMetrics.beta.toFixed(2) : '—'} terhadap IHSG, setiap 1% volatilitas tahunan menghasilkan efisiensi risiko ${
        sharpe !== null ? (sharpe >= 1 ? 'sangat baik di atas ambang 1,0' : sharpe >= 0.5 ? 'moderat dan masih dapat ditingkatkan' : 'rendah dibanding SBN bebas risiko') : 'yang sedang dikalkulasi'
      }.`,
      actionLabel: 'Jalankan Stress Test',
      actionTo: '/risk',
    });

    // (5) Sector Rotation & Market Breadth across 11 IDX-IC sectors
    const advTotal = stocks.filter((s) => s.changePct > 0.01).length;
    const decTotal = stocks.filter((s) => s.changePct < -0.01).length;
    const breadthRatio = stocks.length > 0 ? (advTotal / stocks.length) * 100 : 50;
    const bestSector = [...sectorFinanceRows].sort((a, b) => b.weightedChangePct - a.weightedChangePct)[0];
    const worstSector = [...sectorFinanceRows].sort((a, b) => a.weightedChangePct - b.weightedChangePct)[0];
    if (bestSector && worstSector) {
      cards.push({
        id: 'insight-sector-rotation',
        category: 'SECTOR',
        categoryLabel: 'Rotasi Sektor IDX-IC',
        legendType: 'live',
        title: `Rotasi Sektor: ${bestSector.sector} Memimpin Pasar`,
        headlineMetric: `Breadth ${advTotal} Naik / ${decTotal} Turun (${breadthRatio.toFixed(0)}%)`,
        summary: `Sektor ${bestSector.sector} mencatatkan rata-rata tertimbang ${formatPct(bestSector.weightedChangePct)} (rerata ROE ${bestSector.avgRoePct}%), sementara ${worstSector.sector} terkoreksi ${formatPct(worstSector.weightedChangePct)}.`,
        actionLabel: 'Buka Intelijen Sektor',
        actionTo: '/sectors',
      });
    }

    // (6) 52-Week Support Opportunities (Mean Reversion Watch)
    const nearSupport = stocks
      .filter((s) => {
        if (!s.low52w || !s.high52w || s.high52w <= s.low52w) return false;
        const pos = ((s.close - s.low52w) / (s.high52w - s.low52w)) * 100;
        return pos <= 25 && (s.ratios?.roePct ?? 0) >= 10;
      })
      .sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0));

    if (nearSupport.length > 0) {
      cards.push({
        id: 'insight-52w-support',
        category: 'VALUATION',
        categoryLabel: 'Zona Support 52 Minggu',
        legendType: 'benchmark',
        title: `${nearSupport.length} Emiten Profitabel di Kuartil Bawah 52W`,
        headlineMetric: `Pantau ${nearSupport.slice(0, 3).map((s) => s.symbol).join(', ')}`,
        summary: `Emiten ber-ROE ≥ 10% ini diperdagangkan pada 25% terbawah rentang 52 minggu — kandidat menarik untuk ditelaah margin of safety dan sinyal akumulasi volume.`,
        actionLabel: 'Pindai di Smart Money Lab',
        actionTo: '/smart-money-lab',
      });
    }

    // (7) Earnings Growth Leaders
    const growthLeaders = stocks
      .filter((s) => (s.ratios?.netIncomeGrowthPct ?? 0) >= 15 && (s.ratios?.roePct ?? 0) >= 12)
      .sort((a, b) => (b.ratios?.netIncomeGrowthPct ?? 0) - (a.ratios?.netIncomeGrowthPct ?? 0));
    if (growthLeaders.length > 0) {
      const topG = growthLeaders[0];
      cards.push({
        id: 'insight-growth-leaders',
        category: 'QUALITY',
        categoryLabel: 'Pertumbuhan Laba',
        legendType: 'quant',
        title: `Akselerasi Laba: ${growthLeaders.length} Emiten Tumbuh ≥ 15% YoY`,
        headlineMetric: `${topG.symbol} +${topG.ratios?.netIncomeGrowthPct?.toFixed(1)}% Laba`,
        summary: `Momentum pertumbuhan laba bersih terkuat di katalog BEI tercatat pada ${growthLeaders
          .slice(0, 4)
          .map((g) => `${g.symbol} (+${g.ratios?.netIncomeGrowthPct?.toFixed(0)}%)`)
          .join(', ')} dengan ROE solid di atas 12%.`,
        actionLabel: 'Buka Multi-Factor Screener',
        actionTo: '/screener',
      });
    }

    // (8) Cash Buffer & Deployment Readiness
    const totalVal = portfolioSummary?.totalValue ?? 0;
    const cashPct = totalVal > 0 ? ((portfolioSummary?.cashBalance ?? 0) / totalVal) * 100 : 0;
    cards.push({
      id: 'insight-cash-liquidity',
      category: 'PORTFOLIO',
      categoryLabel: 'Kas RDN & Likuiditas',
      legendType: 'assumption',
      title:
        cashPct > 25
          ? 'Cadangan Kas RDN Tinggi — Siap Deploy Bertahap'
          : cashPct < 5
            ? 'Buffer Kas RDN Tipis — Siapkan Cadangan Peluang'
            : 'Proporsi Kas RDN Berada di Zona Optimal (5%–25%)',
      headlineMetric: `Kas ${formatCompactIDR(portfolioSummary?.cashBalance ?? 0)} (${cashPct.toFixed(1)}%)`,
      summary:
        cashPct > 25
          ? 'Alokasi kas di atas 25% dapat memperlambat compounding jangka panjang; pertimbangkan strategi DCA ke emiten inti bervaluasi wajar.'
          : cashPct < 5
            ? 'Porsi kas sangat tipis mengurangi fleksibilitas saat koreksi pasar; pertimbangkan akumulasi dividen tunai atau rebalancing bertahap.'
            : 'Likuiditas RDN cukup ideal untuk memanfaatkan peluang koreksi pasar tanpa mengorbankan produktivitas modal ekuitas.',
      actionLabel: 'Simulasi Alokasi Multi-Industri',
      actionTo: '/portfolio-simulation',
    });

    // (9) Portfolio Quality vs Market Benchmark
    const portStocks = stocks.filter((s) => holdingSymbols.has(s.symbol));
    const portAvgRoe =
      portStocks.length > 0
        ? portStocks.reduce((acc, s) => acc + (s.ratios?.roePct ?? 0), 0) / portStocks.length
        : 0;
    const marketAvgRoe =
      stocks.length > 0
        ? stocks.filter((s) => s.ratios?.roePct != null).reduce((acc, s) => acc + (s.ratios?.roePct ?? 0), 0) /
          Math.max(1, stocks.filter((s) => s.ratios?.roePct != null).length)
        : 0;
    cards.push({
      id: 'insight-quality-vs-market',
      category: 'QUALITY',
      categoryLabel: 'Kualitas Fundamental',
      legendType: 'ai',
      title:
        portAvgRoe >= marketAvgRoe
          ? 'Kualitas ROE Portofolio Mengungguli Rerata Pasar BEI'
          : 'Kualitas ROE Portofolio di Bawah Rerata Universe BEI',
      headlineMetric: `ROE Portofolio ${portAvgRoe.toFixed(1)}% vs BEI ${marketAvgRoe.toFixed(1)}%`,
      summary: `Berdasarkan ${stocks.length} emiten terdaftar, portofolio Anda mencatatkan selisih profitabilitas ekuitas ${
        portAvgRoe >= marketAvgRoe ? '+' : ''
      }${(portAvgRoe - marketAvgRoe).toFixed(1)} poin persentase terhadap rata-rata pasar.`,
      actionLabel: 'Buka Research Workbench',
      actionTo: '/research-workbench/overview',
    });

    // (10) FX Sensitivity & Export/Import Macro Lens
    if (usdIdrRate && usdIdrRate > 1000) {
      const syariahCount = stocks.filter((s) => s.isSyariah).length;
      cards.push({
        id: 'insight-macro-fx-universe',
        category: 'SECTOR',
        categoryLabel: 'Makro & Nilai Tukar',
        legendType: 'benchmark',
        title: 'Sensitivitas Kurs USD/IDR & Cakupan Emiten Tbk',
        headlineMetric: `USD/IDR Rp ${usdIdrRate.toLocaleString('id-ID', { maximumFractionDigits: 0 })} · ${stocks.length} Emiten`,
        summary: `Katalog aktif mencakup ${stocks.length} perusahaan terbuka BEI (${syariahCount} saham Syariah ISSI). Penguatan USD umumnya menopang emiten eksportir komoditas (Energi & Barang Baku) sekaligus menuntut kewaspadaan pada emiten berbahan baku impor.`,
        actionLabel: `Jelajahi ${stocks.length} Perusahaan Terbuka`,
        actionTo: '/stocks',
      });
    }

    return cards;
  }, [stocks, attributionRows, portfolioSummary, riskMetrics, sectorFinanceRows, usdIdrRate]);

  const visibleInsights = useMemo(
    () => (insightFilter === 'ALL' ? insights : insights.filter((c) => c.category === insightFilter)),
    [insights, insightFilter]
  );

  // 3. Chart A: Equity Cashflow & Attribution Waterfall Bridge
  const waterfallOption = useMemo(() => {
    const invested = Math.max(0, portfolioSummary?.netExternalCashflow ?? 0);
    const realized = portfolioSummary?.realizedPnl ?? 0;
    const divs = portfolioSummary?.dividendIncome ?? 0;
    const unrealized = portfolioSummary?.unrealizedPnl ?? 0;
    const total = portfolioSummary?.totalValue ?? invested + realized + divs + unrealized;

    const steps = [
      { label: 'Modal Bersih', val: invested, isTotal: true },
      { label: 'Realized P/L', val: realized, isTotal: false },
      { label: 'Dividen Tunai', val: divs, isTotal: false },
      { label: 'Unrealized P/L', val: unrealized, isTotal: false },
      { label: 'Total Ekuitas', val: total, isTotal: true },
    ];

    let running = 0;
    const baseData: number[] = [];
    const barData: Array<{ value: number; itemStyle: { color: string; borderRadius: number[] } }> = [];

    for (const st of steps) {
      if (st.isTotal) {
        baseData.push(0);
        barData.push({
          value: Number((st.val / 1e6).toFixed(2)),
          itemStyle: { color: ct.series[0], borderRadius: [4, 4, 0, 0] },
        });
        running = st.val;
      } else {
        const startVal = st.val >= 0 ? running : running + st.val;
        baseData.push(Number((Math.max(0, startVal) / 1e6).toFixed(2)));
        barData.push({
          value: Number((Math.abs(st.val) / 1e6).toFixed(2)),
          itemStyle: {
            color: st.val >= 0 ? ct.positive : ct.negative,
            borderRadius: [4, 4, 0, 0],
          },
        });
        running += st.val;
      }
    }

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        borderWidth: 1,
        textStyle: { color: ct.text, fontSize: 11 },
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const idx = (arr[0] as { dataIndex?: number } | undefined)?.dataIndex ?? 0;
          const st = steps[idx];
          if (!st) return '';
          return `<div style="font-weight:600;margin-bottom:2px">${st.label}</div><div>${formatIDR(st.val, !st.isTotal)}</div>`;
        },
      },
      grid: { left: 54, right: 18, top: 24, bottom: 28 },
      xAxis: {
        type: 'category',
        data: steps.map((s) => s.label),
        axisLabel: { color: ct.muted, fontSize: 10 },
        axisLine: { lineStyle: { color: ct.axisLine } },
      },
      yAxis: {
        type: 'value',
        name: 'Rp Juta',
        nameTextStyle: { color: ct.muted, fontSize: 10 },
        axisLabel: { color: ct.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      series: [
        {
          name: 'Base',
          type: 'bar',
          stack: 'bridge',
          silent: true,
          itemStyle: { borderColor: 'transparent', color: 'transparent' },
          data: baseData,
        },
        {
          name: 'Kontribusi',
          type: 'bar',
          stack: 'bridge',
          barMaxWidth: 34,
          data: barData,
          label: {
            show: true,
            position: 'top',
            color: ct.muted,
            fontSize: 9.5,
            formatter: (p: { dataIndex?: number }) => {
              const st = steps[p.dataIndex ?? 0];
              if (!st) return '';
              return formatCompactIDR(st.val);
            },
          },
        },
      ],
    };
  }, [portfolioSummary, ct]);

  // 4. Chart B: Valuation Quadrant Scatter (PBV vs ROE across 116+ Emiten Tbk)
  const quadrantOption = useMemo(() => {
    const holdingSet = new Set(attributionRows.map((h) => h.symbol));
    const marketPts: Array<{ value: [number, number, number]; name: string; sector: string; per: number | null }> = [];
    const portPts: Array<{ value: [number, number, number]; name: string; sector: string; per: number | null }> = [];

    for (const s of stocks) {
      const pbv = s.ratios?.pbv;
      const roe = s.ratios?.roePct;
      if (pbv == null || roe == null || !Number.isFinite(pbv) || !Number.isFinite(roe)) continue;
      if (pbv <= 0 || pbv > 10 || roe < -15 || roe > 55) continue;
      const capT = Math.max(1, (s.marketCap ?? 1e12) / 1e12);
      const item = {
        value: [Number(pbv.toFixed(2)), Number(roe.toFixed(1)), Number(capT.toFixed(1))] as [number, number, number],
        name: s.symbol,
        sector: s.sectorName,
        per: s.ratios?.per ?? null,
      };
      if (holdingSet.has(s.symbol)) portPts.push(item);
      else marketPts.push(item);
    }

    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        borderWidth: 1,
        textStyle: { color: ct.text, fontSize: 11 },
        formatter: (p: { data?: { name?: string; sector?: string; per?: number | null; value?: [number, number, number] } }) => {
          const d = p.data;
          if (!d?.value) return '';
          return `<div style="font-weight:600">${d.name} (${d.sector})</div>
            <div>PBV: <b>${d.value[0]}x</b> · ROE: <b>${d.value[1]}%</b></div>
            <div>PER: <b>${d.per !== null && d.per !== undefined ? `${d.per.toFixed(1)}x` : '—'}</b> · Kap: <b>Rp ${d.value[2]} T</b></div>`;
        },
      },
      legend: {
        top: 0,
        left: 4,
        textStyle: { color: ct.muted, fontSize: 10 },
        itemWidth: 10,
        itemHeight: 10,
      },
      grid: { left: 46, right: 20, top: 38, bottom: 34 },
      xAxis: {
        type: 'value',
        name: 'PBV (x)',
        nameLocation: 'middle',
        nameGap: 20,
        nameTextStyle: { color: ct.muted, fontSize: 10 },
        min: 0,
        max: 8,
        axisLabel: { color: ct.muted, fontSize: 10, formatter: '{value}x' },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: 'ROE (%)',
        nameTextStyle: { color: ct.muted, fontSize: 10 },
        min: -5,
        max: 45,
        axisLabel: { color: ct.muted, fontSize: 10, formatter: '{value}%' },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      series: [
        {
          name: 'Universe BEI',
          type: 'scatter',
          data: marketPts,
          symbolSize: (val: number[]) => Math.max(8, Math.min(22, 7 + Math.sqrt(val[2] || 1) * 0.9)),
          itemStyle: { color: ct.series[0], opacity: 0.55 },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { type: 'dashed', color: ct.muted, opacity: 0.45 },
            data: [{ xAxis: 2.2 }, { yAxis: 14 }],
          },
        },
        {
          name: 'Portofolio Anda',
          type: 'scatter',
          data: portPts,
          symbolSize: (val: number[]) => Math.max(14, Math.min(28, 12 + Math.sqrt(val[2] || 1))),
          itemStyle: { color: ct.positive, borderColor: ct.surface, borderWidth: 1.5, opacity: 0.95 },
          labelLayout: { hideOverlap: true },
          label: {
            show: true,
            position: 'top',
            formatter: '{b}',
            color: ct.text,
            fontSize: 10,
            fontWeight: 600,
          },
        },
      ],
    };
  }, [stocks, attributionRows, ct]);

  // 5. Chart C: Sector ROE & Dividend Yield vs Return Dual-Axis
  const sectorFinanceOption = useMemo(() => {
    const top11 = sectorFinanceRows.slice(0, 11);
    const categories = top11.map((r) => r.shortSector);

    if (sectorMetricMode === 'roe_yield') {
      return {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'cross' },
          backgroundColor: ct.tooltipBg,
          borderColor: ct.tooltipBorder,
          borderWidth: 1,
          textStyle: { color: ct.text, fontSize: 11 },
        },
        legend: {
          top: 0,
          left: 4,
          textStyle: { color: ct.muted, fontSize: 10 },
        },
        grid: { left: 44, right: 44, top: 42, bottom: 52 },
        xAxis: {
          type: 'category',
          data: categories,
          axisLabel: { color: ct.muted, fontSize: 9.5, rotate: 24 },
          axisLine: { lineStyle: { color: ct.axisLine } },
        },
        yAxis: [
          {
            type: 'value',
            name: 'ROE (%)',
            nameTextStyle: { color: ct.muted, fontSize: 10 },
            axisLabel: { color: ct.muted, fontSize: 10, formatter: '{value}%' },
            splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
          },
          {
            type: 'value',
            name: 'Yield (%)',
            nameTextStyle: { color: ct.muted, fontSize: 10 },
            axisLabel: { color: ct.muted, fontSize: 10, formatter: '{value}%' },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: 'Rerata ROE (%)',
            type: 'bar',
            barMaxWidth: 20,
            data: top11.map((r) => r.avgRoePct),
            itemStyle: { color: ct.series[0], borderRadius: [4, 4, 0, 0] },
          },
          {
            name: 'Rerata Div. Yield (%)',
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            symbolSize: 7,
            data: top11.map((r) => r.avgYieldPct),
            lineStyle: { width: 2.2, color: ct.positive },
            itemStyle: { color: ct.positive },
          },
        ],
      };
    }

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        borderWidth: 1,
        textStyle: { color: ct.text, fontSize: 11 },
      },
      legend: {
        top: 0,
        left: 4,
        textStyle: { color: ct.muted, fontSize: 10 },
      },
      grid: { left: 48, right: 46, top: 42, bottom: 52 },
      xAxis: {
        type: 'category',
        data: categories,
        axisLabel: { color: ct.muted, fontSize: 9.5, rotate: 24 },
        axisLine: { lineStyle: { color: ct.axisLine } },
      },
      yAxis: [
        {
          type: 'value',
          name: 'Kap (Rp T)',
          nameTextStyle: { color: ct.muted, fontSize: 10 },
          axisLabel: { color: ct.muted, fontSize: 10 },
          splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
        },
        {
          type: 'value',
          name: '1H (%)',
          nameTextStyle: { color: ct.muted, fontSize: 10 },
          axisLabel: { color: ct.muted, fontSize: 10, formatter: '{value}%' },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Kapitalisasi (Rp T)',
          type: 'bar',
          barMaxWidth: 20,
          data: top11.map((r) => r.totalCapT),
          itemStyle: { color: ct.series[3], borderRadius: [4, 4, 0, 0] },
        },
        {
          name: 'Perubahan 1H (%)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 7,
          data: top11.map((r) => r.weightedChangePct),
          lineStyle: { width: 2.2, color: ct.warning },
          itemStyle: { color: ct.warning },
        },
      ],
    };
  }, [sectorFinanceRows, sectorMetricMode, ct]);

  // 6. Chart D: Underwater Drawdown Profile (Portfolio vs IHSG)
  const underwaterOption = useMemo(() => {
    let peakP = -Infinity;
    let peakB = -Infinity;
    const dates: string[] = [];
    const ddP: number[] = [];
    const ddB: number[] = [];

    for (const pt of alignedSeries) {
      const benchVal = pt.ihsgIdx ?? pt.benchmarkIdx ?? 100;
      if (pt.portfolioIdx > peakP) peakP = pt.portfolioIdx;
      if (benchVal > peakB) peakB = benchVal;
      dates.push(pt.date);
      ddP.push(peakP > 0 ? Number((((pt.portfolioIdx - peakP) / peakP) * 100).toFixed(2)) : 0);
      ddB.push(peakB > 0 ? Number((((benchVal - peakB) / peakB) * 100).toFixed(2)) : 0);
    }

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        borderWidth: 1,
        textStyle: { color: ct.text, fontSize: 11 },
      },
      legend: {
        top: 0,
        left: 4,
        textStyle: { color: ct.muted, fontSize: 10 },
      },
      grid: { left: 46, right: 16, top: 38, bottom: 26 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { color: ct.muted, fontSize: 10 },
        axisLine: { lineStyle: { color: ct.axisLine } },
      },
      yAxis: {
        type: 'value',
        max: 0,
        axisLabel: { color: ct.muted, fontSize: 10, formatter: '{value}%' },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      series: [
        {
          name: 'Drawdown Portofolio (%)',
          type: 'line',
          showSymbol: false,
          data: ddP,
          lineStyle: { width: 2, color: ct.negative },
          areaStyle: { color: ct.negative, opacity: 0.16 },
        },
        {
          name: 'Drawdown IHSG (%)',
          type: 'line',
          showSymbol: false,
          data: ddB,
          lineStyle: { width: 1.5, type: 'dashed', color: ct.warning },
        },
      ],
    };
  }, [alignedSeries, ct]);

  return (
    <div className="space-y-4" data-testid="finance-insights-viz-deck">
      {/* Multi-Dimensional Executive Insight Hub */}
      <Panel>
        <SectionHeader
          title="Pusat Insight Eksekutif & Sinyal Keuangan Multi-Dimensi"
          subtitle="Analisis otomatis lintas valuasi, dividen, konsentrasi risiko, rotasi 11 sektor IDX-IC, kualitas ROE, dan likuiditas RDN."
          meta={[`${visibleInsights.length} Insight Aktif`, `${stocks.length} Emiten Tbk Dipindai`]}
          actions={
            <div className="flex flex-wrap items-center gap-1">
              <Filter className="w-3 h-3 text-[var(--wt-muted)] mr-0.5 hidden sm:inline" aria-hidden="true" />
              {(
                [
                  ['ALL', 'Semua'],
                  ['VALUATION', 'Valuasi'],
                  ['RISK', 'Risiko'],
                  ['INCOME', 'Dividen'],
                  ['SECTOR', 'Sektor'],
                  ['QUALITY', 'Kualitas'],
                  ['PORTFOLIO', 'Kas'],
                ] as const
              ).map(([catKey, catLabel]) => (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setInsightFilter(catKey)}
                  className={`h-6 px-2 rounded-md border text-[10.5px] font-medium transition-colors ${
                    insightFilter === catKey
                      ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-soft)] text-[var(--wt-blue)] font-semibold'
                      : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                  }`}
                >
                  {catLabel}
                </button>
              ))}
            </div>
          }
        />

        <div className="p-3 sm:p-3.5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {visibleInsights.map((card) => (
            <div
              key={card.id}
              className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 hover:bg-[var(--wt-elevated)]/75 hover:border-[var(--wt-blue)]/45 p-3 flex flex-col justify-between gap-2.5 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <SemanticLegendBadge type={card.legendType} label={card.categoryLabel} compact />
                  <Lightbulb className="w-3.5 h-3.5 text-[var(--wt-blue)]/75 shrink-0" aria-hidden="true" />
                </div>
                <h3 className="font-heading text-xs sm:text-[13px] font-semibold text-[var(--wt-text)] leading-snug">
                  {card.title}
                </h3>
                <div className="font-mono tabular-nums text-[11px] font-semibold text-[var(--wt-blue)]">
                  {card.headlineMetric}
                </div>
                <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed">{card.summary}</p>
              </div>
              <div className="pt-2 border-t border-[var(--wt-border)]/70 flex items-center justify-end">
                <Link
                  to={card.actionTo}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--wt-blue)] hover:underline"
                >
                  <span>{card.actionLabel}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {/* 2x2 Institutional Finance Visualization Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Viz 1: Equity Value Waterfall Bridge */}
        <Panel className="lg:col-span-6 overflow-hidden">
          <SectionHeader
            title="Jembatan Nilai Ekuitas & Arus Kas Portofolio"
            subtitle="Dekomposisi dari modal bersih disetor, laba terealisasi, dividen tunai, hingga unrealized P/L."
            actions={<SemanticLegendBadge type="live" label="Arus Kas Aktual" compact />}
          />
          <div className="p-2.5">
            <EChartBox
              option={waterfallOption}
              height={255}
              fullscreenTitle="Jembatan Nilai Ekuitas & Arus Kas Portofolio"
            />
          </div>
        </Panel>

        {/* Viz 2: Valuation Quadrant Map (PBV vs ROE) */}
        <Panel className="lg:col-span-6 overflow-hidden">
          <SectionHeader
            title="Peta Kuadran Valuasi BEI (PBV vs ROE)"
            subtitle="Kiri-atas menandai zona Kualitas Tinggi dengan Valuasi Diskon (PBV < 2,2x & ROE > 14%)."
            actions={<SemanticLegendBadge type="assumption" label="Rasio & Kuadran Nilai" compact />}
          />
          <div className="p-2.5">
            <EChartBox
              option={quadrantOption}
              height={255}
              fullscreenTitle="Peta Kuadran Valuasi PBV vs ROE Emiten BEI"
              onChartClick={(params) => {
                const sym = (params as { data?: { name?: string } })?.data?.name;
                if (sym && onSelectSymbol) onSelectSymbol(sym);
              }}
            />
          </div>
        </Panel>

        {/* Viz 3: Sector Fundamental & Dividend Comparison */}
        <Panel className="lg:col-span-7 overflow-hidden">
          <SectionHeader
            title="Perbandingan Keuangan 11 Sektor IDX-IC"
            subtitle="Bandingkan profitabilitas ROE, dividend yield, kapitalisasi pasar, dan performa lintas sektor."
            actions={
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSectorMetricMode('roe_yield')}
                  className={`h-6 px-2 rounded border text-[10.5px] font-medium ${
                    sectorMetricMode === 'roe_yield'
                      ? 'border-[var(--wt-blue)] bg-[var(--wt-blue-soft)] text-[var(--wt-blue)] font-semibold'
                      : 'border-[var(--wt-border)] text-[var(--wt-muted)]'
                  }`}
                >
                  ROE &amp; Dividen
                </button>
                <button
                  type="button"
                  onClick={() => setSectorMetricMode('return_cap')}
                  className={`h-6 px-2 rounded border text-[10.5px] font-medium ${
                    sectorMetricMode === 'return_cap'
                      ? 'border-[var(--wt-blue)] bg-[var(--wt-blue-soft)] text-[var(--wt-blue)] font-semibold'
                      : 'border-[var(--wt-border)] text-[var(--wt-muted)]'
                  }`}
                >
                  Kap &amp; Return 1H
                </button>
              </div>
            }
          />
          <div className="p-2.5">
            <EChartBox
              option={sectorFinanceOption}
              height={265}
              fullscreenTitle="Perbandingan Keuangan 11 Sektor IDX-IC"
            />
          </div>
        </Panel>

        {/* Viz 4: Underwater Drawdown Profile vs IHSG */}
        <Panel className="lg:col-span-5 overflow-hidden">
          <SectionHeader
            title="Profil Drawdown Portofolio vs IHSG"
            subtitle="Kedalaman koreksi puncak-ke-lembah historis untuk menilai ketahanan modal."
            actions={<SemanticLegendBadge type="risk" label="Kedalaman Risiko" compact />}
          />
          <div className="p-2.5">
            <EChartBox
              option={underwaterOption}
              height={265}
              fullscreenTitle="Profil Underwater Drawdown Portofolio vs IHSG"
            />
          </div>
        </Panel>
      </div>
    </div>
  );
}
