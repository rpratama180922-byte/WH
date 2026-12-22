import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  TrendingUp,
  RefreshCw,
} from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { formatIDR } from '../../lib/finance.ts';
import {
  AiNarrativeDiagnosisBox,
  type NarrativeDiagnosisResponse,
} from '../ui/AiNarrativeDiagnosisBox.tsx';

interface PrescriptionItem {
  id: string;
  title: string;
  severity: 'warning' | 'success' | 'info';
  detail: string;
  impact: string;
}

export const AiPortfolioRiskDoctor: React.FC = () => {
  const { activePortfolio, stocks, settings, apiFetch } = useTerminal();

  const stockMap = useMemo(() => {
    const map = new Map<string, (typeof stocks)[number]>();
    for (const s of stocks) map.set(s.symbol.toUpperCase(), s);
    return map;
  }, [stocks]);

  const diagnostics = useMemo(() => {
    const summary = activePortfolio?.summary;
    const holdings = summary?.holdings ?? [];
    const totalValue = summary?.totalValue ?? 0;
    const cashBalance = summary?.cashBalance ?? 0;
    const cashPct = totalValue > 0 ? (cashBalance / totalValue) * 100 : 100;

    // Sector aggregation
    const sectorWeights = new Map<string, number>();
    let topHolding = { symbol: '—', weightPct: 0 };
    let weightedBeta = 0;
    let totalEquityWeight = 0;
    let projectedDividendIdr = 0;

    for (const h of holdings) {
      const sym = h.symbol.toUpperCase();
      const stock = stockMap.get(sym);
      const sec = h.sectorName || stock?.sectorName || 'Lainnya';
      const w = h.weightPct ?? 0;
      sectorWeights.set(sec, (sectorWeights.get(sec) ?? 0) + w);
      if (w > topHolding.weightPct) {
        topHolding = { symbol: sym, weightPct: w };
      }
      const beta = stock?.beta1y ?? 1.05;
      weightedBeta += beta * w;
      totalEquityWeight += w;

      const divYield = stock?.ratios?.dividendYieldPct ?? 0;
      projectedDividendIdr += ((h.marketValue ?? 0) * Math.max(0, divYield)) / 100;
    }

    let topSector = { name: 'Belum ada posisi', weightPct: 0 };
    for (const [sec, w] of sectorWeights.entries()) {
      if (w > topSector.weightPct) topSector = { name: sec, weightPct: w };
    }

    const effectiveBeta = totalEquityWeight > 0 ? weightedBeta / totalEquityWeight : 0;
    const equityRatio = totalValue > 0 ? Math.max(0, totalValue - cashBalance) / totalValue : 0;
    const dailyVolPct = Number((0.92 * Math.max(0.4, effectiveBeta) * Math.max(0.2, equityRatio)).toFixed(2));
    const var95Idr = Math.round(totalValue * (dailyVolPct / 100) * 1.645);
    const portfolioYieldPct = totalValue > 0 ? (projectedDividendIdr / totalValue) * 100 : 0;

    // Health score calculation grounded in portfolio metrics & IPS
    let healthScore = holdings.length === 0 ? 74 : 88;
    if (topHolding.weightPct > settings.riskMaxSingleStockPct) healthScore -= 14;
    else if (topHolding.weightPct > settings.riskMaxSingleStockPct * 0.85) healthScore -= 6;
    if (topSector.weightPct > settings.riskMaxSectorPct) healthScore -= 12;
    if (holdings.length > 0 && holdings.length < 3) healthScore -= 8;
    if (cashPct < 3) healthScore -= 5;
    if (portfolioYieldPct >= 3.5) healthScore += 4;
    if (holdings.length >= 4 && topSector.weightPct <= settings.riskMaxSectorPct) healthScore += 4;
    healthScore = Math.max(25, Math.min(99, Math.round(healthScore)));

    const prescriptions: PrescriptionItem[] = [];
    if (holdings.length === 0) {
      prescriptions.push({
        id: 'empty-holdings',
        title: 'Portofolio Masih Berbasis Kas Penuh',
        severity: 'info',
        detail: `Saat ini kas RDN berada di ${formatIDR(cashBalance)} (100% portofolio). Anda dapat menambahkan posisi bertahap sesuai mandat batas tunggal ${settings.riskMaxSingleStockPct}%.`,
        impact: 'Siap Alokasi',
      });
    } else {
      if (topSector.weightPct > settings.riskMaxSectorPct) {
        prescriptions.push({
          id: 'sector-cap',
          title: `Konsentrasi Sektor ${topSector.name} Melebihi Batas IPS`,
          severity: 'warning',
          detail: `Eksposur sektor ${topSector.name} mencapai ${topSector.weightPct.toFixed(1)}% (batas IPS ${settings.riskMaxSectorPct}%). Pertimbangkan diversifikasi ke sektor non-siklikal atau infrastruktur.`,
          impact: 'Risiko Tinggi',
        });
      } else {
        prescriptions.push({
          id: 'sector-balanced',
          title: `Sebaran Sektor Terjaga (${topSector.name} ${topSector.weightPct.toFixed(1)}%)`,
          severity: 'success',
          detail: `Tidak ada sektor yang melampaui ambang batas IPS ${settings.riskMaxSectorPct}%, menjaga ketahanan terhadap rotasi sektoral BEI.`,
          impact: 'Mandat Patuh',
        });
      }

      if (topHolding.weightPct > settings.riskMaxSingleStockPct) {
        prescriptions.push({
          id: 'single-stock-cap',
          title: `Bobot Emiten ${topHolding.symbol} Melampaui Batas Tunggal`,
          severity: 'warning',
          detail: `Posisi ${topHolding.symbol} berbobot ${topHolding.weightPct.toFixed(1)}% dari nilai portofolio (batas maksimum ${settings.riskMaxSingleStockPct}%). Lakukan rebalancing parsial saat reli harga.`,
          impact: 'Perlu Rebalance',
        });
      } else {
        prescriptions.push({
          id: 'single-stock-safe',
          title: `Konsentrasi Saham Terbesar Terkendali (${topHolding.symbol})`,
          severity: 'success',
          detail: `Bobot terbesar pada ${topHolding.symbol} (${topHolding.weightPct.toFixed(1)}%) masih di bawah plafon risiko ${settings.riskMaxSingleStockPct}%.`,
          impact: 'Aman',
        });
      }

      prescriptions.push({
        id: 'cash-buffer',
        title: cashPct < 5 ? 'Penyangga Kas RDN Tipis' : 'Efisiensi Penyangga Kas RDN Optimal',
        severity: cashPct < 5 ? 'warning' : 'info',
        detail:
          cashPct < 5
            ? `Kas RDN tersisa ${cashPct.toFixed(1)}% (${formatIDR(cashBalance)}). Pertimbangkan menyisihkan minimal 5%–10% untuk fleksibilitas pembelian saat koreksi pasar.`
            : `Kas RDN berada di ${cashPct.toFixed(1)}% (${formatIDR(cashBalance)}), memberikan ruang taktis untuk akumulasi atau reinvestasi dividen.`,
        impact: cashPct < 5 ? 'Likuiditas Ketat' : 'Likuiditas Sehat',
      });
    }

    const statusLabel =
      healthScore >= 80 ? 'Kokoh & Terdiversifikasi' : healthScore >= 60 ? 'Moderat & Perlu Penyesuaian' : 'Konsentrasi Tinggi';

    return {
      portfolioName: activePortfolio?.name || 'Portofolio Aktif',
      holdingsCount: holdings.length,
      totalValue,
      cashBalance,
      cashPct,
      topHolding,
      topSector,
      dailyVolPct,
      var95Idr,
      projectedDividendIdr,
      portfolioYieldPct,
      healthScore,
      statusLabel,
      prescriptions,
    };
  }, [activePortfolio, stockMap, settings]);

  const [diagnosisRes, setDiagnosisRes] = useState<NarrativeDiagnosisResponse | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const fetchAiDiagnosis = useCallback(async () => {
    setLoadingAi(true);
    setAiError(null);
    try {
      const res = await apiFetch<NarrativeDiagnosisResponse>(
        '/api/v1/intelligence/narrative-diagnosis',
        {
          method: 'POST',
          body: JSON.stringify({
            domain: 'RISK_DOCTOR',
            subjectLabel: `${diagnostics.portfolioName} (${diagnostics.holdingsCount} emiten BEI)`,
            metrics: {
              skorKesehatan: `${diagnostics.healthScore}/100`,
              nilaiPortofolio: formatIDR(diagnostics.totalValue),
              kasRdnPct: `${diagnostics.cashPct.toFixed(1)}%`,
              sahamTerbesar: `${diagnostics.topHolding.symbol} (${diagnostics.topHolding.weightPct.toFixed(1)}%)`,
              sektorTerbesar: `${diagnostics.topSector.name} (${diagnostics.topSector.weightPct.toFixed(1)}%)`,
              var95Harian: formatIDR(diagnostics.var95Idr),
              volatilitasHarianPct: `${diagnostics.dailyVolPct}%`,
              proyeksiDividenTahunan: formatIDR(diagnostics.projectedDividendIdr),
              imbalHasilDividenPct: `${diagnostics.portfolioYieldPct.toFixed(2)}%`,
            },
            highlights: diagnostics.prescriptions.map((p) => `${p.title}: ${p.detail}`),
          }),
        }
      );
      setDiagnosisRes(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal memuat diagnosis Gemini AI.');
    } finally {
      setLoadingAi(false);
    }
  }, [apiFetch, diagnostics]);

  useEffect(() => {
    if (activePortfolio) {
      void fetchAiDiagnosis();
    }
  }, [activePortfolio?.id]); // initial run per selected portfolio

  return (
    <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--wt-border)]">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-blue-text)]/25 flex items-center justify-center text-[var(--wt-blue-text)] shrink-0">
            <Cpu className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-heading text-sm font-semibold text-[var(--wt-text)] flex flex-wrap items-center gap-2">
              <span>AI Portfolio Risk Doctor &amp; Diagnosis Kesehatan</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] font-mono border border-[var(--wt-blue-text)]/25">
                {diagnostics.holdingsCount} Posisi Aktif
              </span>
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Pemindaian metrik konsentrasi sektor BEI, Value at Risk (VaR 95%), penyangga kas RDN, dan proyeksi dividen berbasis data portofolio aktual.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchAiDiagnosis()}
          disabled={loadingAi}
          className="wt-btn-primary !h-8 !px-3 !text-xs flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingAi ? 'animate-spin' : ''}`} />
          <span>{loadingAi ? 'Menganalisis...' : 'Pindai Ulang AI'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="wt-bento-tile p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-[10.5px] font-medium text-[var(--wt-muted)] uppercase tracking-wider mb-1">
              Skor Kesehatan Portofolio
            </div>
            <div
              className={`text-3xl font-bold font-mono tabular-nums flex items-baseline gap-1.5 ${
                diagnostics.healthScore >= 80
                  ? 'text-[var(--wt-positive)]'
                  : diagnostics.healthScore >= 60
                    ? 'text-[var(--wt-warning)]'
                    : 'text-[var(--wt-negative)]'
              }`}
            >
              {diagnostics.healthScore}
              <span className="text-sm text-[var(--wt-muted)]">/100</span>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[var(--wt-border)] flex items-center justify-between text-[11px] text-[var(--wt-muted)]">
            <span>
              Status: <strong className="text-[var(--wt-text)]">{diagnostics.statusLabel}</strong>
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--wt-positive)]" />
          </div>
        </div>

        <div className="wt-bento-tile p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-[10.5px] font-medium text-[var(--wt-muted)] uppercase tracking-wider mb-1">
              Value at Risk Harian (VaR 95%)
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-warning)]">
              {formatIDR(diagnostics.var95Idr)}
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[var(--wt-border)] flex items-center justify-between text-[11px] text-[var(--wt-muted)]">
            <span>
              Volatilitas Harian: <strong className="font-mono text-[var(--wt-text)]">{diagnostics.dailyVolPct}%</strong>
            </span>
            <Activity className="w-3.5 h-3.5 text-[var(--wt-warning)]" />
          </div>
        </div>

        <div className="wt-bento-tile p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-[10.5px] font-medium text-[var(--wt-muted)] uppercase tracking-wider mb-1">
              Proyeksi Dividen Tahunan
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-blue-text)]">
              {formatIDR(diagnostics.projectedDividendIdr)}
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[var(--wt-border)] flex items-center justify-between text-[11px] text-[var(--wt-muted)]">
            <span>
              Yield Portofolio:{' '}
              <strong className="font-mono text-[var(--wt-positive)]">
                {diagnostics.portfolioYieldPct.toFixed(2)}%
              </strong>
            </span>
            <TrendingUp className="w-3.5 h-3.5 text-[var(--wt-positive)]" />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <h4 className="text-[11px] font-semibold text-[var(--wt-muted)] uppercase tracking-wider">
          Temuan Mandat &amp; Rekomendasi Portofolio
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {diagnostics.prescriptions.map((item) => (
            <div
              key={item.id}
              className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                item.severity === 'warning'
                  ? 'bg-[var(--wt-warning)]/8 border-[var(--wt-warning)]/35'
                  : item.severity === 'success'
                    ? 'bg-[var(--wt-positive)]/8 border-[var(--wt-positive)]/35'
                    : 'bg-[var(--wt-blue-soft)]/50 border-[var(--wt-blue-text)]/25'
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {item.severity === 'warning' ? (
                  <AlertTriangle className="w-4 h-4 text-[var(--wt-warning)]" />
                ) : item.severity === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-[var(--wt-positive)]" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-[var(--wt-blue-text)]" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h5 className="text-xs font-semibold text-[var(--wt-text)] leading-snug">{item.title}</h5>
                  <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-[var(--wt-surface)] border border-[var(--wt-border)] text-[var(--wt-muted)] shrink-0">
                    {item.impact}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--wt-muted)] leading-relaxed">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <AiNarrativeDiagnosisBox
        title="Diagnosis Naratif Gemini AI · Risk Doctor"
        loading={loadingAi}
        result={diagnosisRes}
        error={aiError}
        onRefresh={() => void fetchAiDiagnosis()}
      />
    </div>
  );
};
