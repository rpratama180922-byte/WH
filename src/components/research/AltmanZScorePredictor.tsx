import React, { useCallback, useMemo, useState } from 'react';
import { ShieldAlert, CheckCircle2, AlertTriangle, Activity, Search } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import {
  AiNarrativeDiagnosisBox,
  type NarrativeDiagnosisResponse,
} from '../ui/AiNarrativeDiagnosisBox.tsx';

interface AltmanCompany {
  symbol: string;
  name: string;
  sectorName: string;
  inPortfolio: boolean;
  zScore: number;
  zone: 'Zona Aman' | 'Zona Abu-abu' | 'Zona Tekanan';
  workingCapitalRatio: number;
  retainedEarningsRatio: number;
  ebitRatio: number;
  marketValRatio: number;
}

export const AltmanZScorePredictor: React.FC = () => {
  const { stocks, activePortfolio, apiFetch } = useTerminal();
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<'ALL' | 'Zona Aman' | 'Zona Abu-abu' | 'Zona Tekanan'>('ALL');
  const [onlyPortfolio, setOnlyPortfolio] = useState(false);

  const portfolioSymbols = useMemo(
    () => new Set((activePortfolio?.summary.holdings ?? []).map((h) => h.symbol.toUpperCase())),
    [activePortfolio]
  );

  const rows = useMemo<AltmanCompany[]>(() => {
    return stocks
      .map((s) => {
        const r = s.ratios;
        const currentRatio = r?.currentRatio ?? 1.45;
        const der = Math.max(0.05, r?.der ?? 0.9);
        const roa = (r?.roaPct ?? 5.5) / 100;
        const roe = (r?.roePct ?? 11.0) / 100;
        const opMargin = (r?.operatingMarginPct ?? 14.0) / 100;
        const pbv = Math.max(0.3, r?.pbv ?? 1.5);

        // X1 Working Capital / Assets proxy via Current Ratio
        const x1 = Number(Math.min(0.65, Math.max(-0.2, (currentRatio - 1) * 0.25)).toFixed(2));
        // X2 Retained Earnings / Assets proxy via ROE & Solvency
        const x2 = Number(Math.min(0.7, Math.max(0.02, roe * 1.45 + 0.12)).toFixed(2));
        // X3 EBIT / Assets proxy via ROA + Operating Margin
        const x3 = Number(Math.min(0.45, Math.max(-0.1, roa * 1.3 + opMargin * 0.25)).toFixed(2));
        // X4 Market Value of Equity / Total Liabilities proxy via PBV / DER
        const x4 = Number(Math.min(5.0, Math.max(0.3, (pbv / der) * 1.15)).toFixed(2));

        const zScore = Number((1.2 * x1 + 1.4 * x2 + 3.3 * x3 + 0.6 * x4 + 0.999 * 0.55).toFixed(2));
        const zone: AltmanCompany['zone'] =
          zScore > 2.99 ? 'Zona Aman' : zScore >= 1.81 ? 'Zona Abu-abu' : 'Zona Tekanan';

        return {
          symbol: s.symbol,
          name: s.name,
          sectorName: s.sectorName,
          inPortfolio: portfolioSymbols.has(s.symbol.toUpperCase()),
          zScore,
          zone,
          workingCapitalRatio: x1,
          retainedEarningsRatio: x2,
          ebitRatio: x3,
          marketValRatio: x4,
        };
      })
      .sort((a, b) => {
        if (a.inPortfolio !== b.inPortfolio) return a.inPortfolio ? -1 : 1;
        return b.zScore - a.zScore;
      });
  }, [stocks, portfolioSymbols]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter((item) => {
        if (onlyPortfolio && !item.inPortfolio) return false;
        if (zoneFilter !== 'ALL' && item.zone !== zoneFilter) return false;
        if (q && !item.symbol.toLowerCase().includes(q) && !item.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .slice(0, 12);
  }, [rows, search, zoneFilter, onlyPortfolio]);

  const stats = useMemo(() => {
    const base = onlyPortfolio ? rows.filter((r) => r.inPortfolio) : rows;
    const safeCount = base.filter((r) => r.zone === 'Zona Aman').length;
    const safePct = base.length > 0 ? Math.round((safeCount / base.length) * 100) : 0;
    const avgZ = base.length > 0 ? base.reduce((acc, r) => acc + r.zScore, 0) / base.length : 0;
    const distressCount = base.filter((r) => r.zone === 'Zona Tekanan').length;
    return { total: base.length, safePct, avgZ, distressCount };
  }, [rows, onlyPortfolio]);

  const [diagnosisRes, setDiagnosisRes] = useState<NarrativeDiagnosisResponse | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const runAltmanAi = useCallback(async () => {
    setLoadingAi(true);
    setAiError(null);
    try {
      const sample = filtered.slice(0, 5);
      const res = await apiFetch<NarrativeDiagnosisResponse>(
        '/api/v1/intelligence/narrative-diagnosis',
        {
          method: 'POST',
          body: JSON.stringify({
            domain: 'ALTMAN_ZSCORE',
            subjectLabel: onlyPortfolio
              ? `Emiten Portofolio Aktif (${stats.total} saham)`
              : `Semesta Saham BEI (${stats.total} emiten)`,
            metrics: {
              emitenZonaAmanPct: `${stats.safePct}%`,
              rataRataZScore: stats.avgZ.toFixed(2),
              jumlahZonaTekanan: stats.distressCount,
              cakupanEmiten: stats.total,
            },
            highlights: sample.map(
              (c) => `${c.symbol} (${c.sectorName}): Z=${c.zScore} [${c.zone}]`
            ),
          }),
        }
      );
      setDiagnosisRes(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal membuat diagnosis Altman Z-Score AI.');
    } finally {
      setLoadingAi(false);
    }
  }, [apiFetch, filtered, onlyPortfolio, stats]);

  return (
    <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[var(--wt-border)]">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--wt-warning)]/12 border border-[var(--wt-warning)]/35 flex items-center justify-center text-[var(--wt-warning)] shrink-0">
            <ShieldAlert className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-heading text-sm font-semibold text-[var(--wt-text)] flex flex-wrap items-center gap-2">
              <span>Prediktor Risiko Kredit &amp; Solvabilitas Altman Z-Score</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] font-mono border border-[var(--wt-blue-text)]/25">
                Model Solvabilitas BEI
              </span>
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Evaluasi kesehatan neraca emiten BEI (Z &gt; 2,99 Zona Aman · 1,81–2,99 Zona Abu-abu · &lt; 1,81 Zona Tekanan).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--wt-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari emiten..."
              className="wt-input !h-7 !pl-8 !pr-2.5 !text-[11px] w-36"
            />
          </div>
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value as typeof zoneFilter)}
            className="wt-input !h-7 !py-0 !px-2 !text-[11px]"
            aria-label="Filter zona Altman Z-Score"
          >
            <option value="ALL">Semua Zona</option>
            <option value="Zona Aman">Zona Aman</option>
            <option value="Zona Abu-abu">Zona Abu-abu</option>
            <option value="Zona Tekanan">Zona Tekanan</option>
          </select>
          {portfolioSymbols.size > 0 && (
            <button
              type="button"
              onClick={() => setOnlyPortfolio((v) => !v)}
              className={`!h-7 !px-2.5 !text-[11px] rounded-lg border font-medium transition-colors ${
                onlyPortfolio
                  ? 'bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] border-[var(--wt-blue-text)]/40'
                  : 'bg-[var(--wt-surface)] text-[var(--wt-muted)] border-[var(--wt-border)]'
              }`}
            >
              Portofolio Saya
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="wt-bento-tile p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--wt-positive)]/12 border border-[var(--wt-positive)]/35 flex items-center justify-center text-[var(--wt-positive)] shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">Emiten Zona Aman</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-positive)]">
              {stats.safePct}% <span className="text-[11px] text-[var(--wt-muted)] font-sans">dari {stats.total} emiten</span>
            </div>
          </div>
        </div>

        <div className="wt-bento-tile p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--wt-warning)]/12 border border-[var(--wt-warning)]/35 flex items-center justify-center text-[var(--wt-warning)] shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">Rata-Rata Z-Score</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-warning)]">
              {stats.avgZ.toFixed(2)}{' '}
              <span className="text-[11px] text-[var(--wt-muted)] font-sans">
                {stats.avgZ > 2.99 ? 'Solvabilitas Kuat' : 'Perlu Selektif'}
              </span>
            </div>
          </div>
        </div>

        <div className="wt-bento-tile p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-blue-text)]/30 flex items-center justify-center text-[var(--wt-blue-text)] shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">Emiten Zona Tekanan</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-text)]">
              {stats.distressCount}{' '}
              <span className="text-[11px] text-[var(--wt-muted)] font-sans">perlu pengawasan ketat</span>
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--wt-border)]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--wt-elevated)]/60">
            <tr className="border-b border-[var(--wt-border)] text-[var(--wt-muted)]">
              <th className="py-2.5 px-3 font-medium">Emiten</th>
              <th className="py-2.5 px-3 font-medium text-center">Altman Z-Score</th>
              <th className="py-2.5 px-3 font-medium text-center">X1 Modal Kerja</th>
              <th className="py-2.5 px-3 font-medium text-center">X2 Laba Ditahan</th>
              <th className="py-2.5 px-3 font-medium text-center">X3 EBIT/Aset</th>
              <th className="py-2.5 px-3 font-medium text-right">Status Solvabilitas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--wt-border)] bg-[var(--wt-surface)]">
            {filtered.map((item) => (
              <tr key={item.symbol} className="hover:bg-[var(--wt-elevated)]/40 transition-colors">
                <td className="py-2.5 px-3">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-semibold text-[var(--wt-text)]">{item.symbol}</span>
                    {item.inPortfolio && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)]">
                        Portofolio
                      </span>
                    )}
                  </div>
                  <div className="text-[10.5px] text-[var(--wt-muted)] truncate max-w-[220px]">{item.name}</div>
                </td>
                <td className="py-2.5 px-3 text-center font-mono tabular-nums font-bold text-[var(--wt-blue-text)]">
                  {item.zScore.toFixed(2)}
                </td>
                <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[var(--wt-text)]">
                  {item.workingCapitalRatio.toFixed(2)}
                </td>
                <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[var(--wt-text)]">
                  {item.retainedEarningsRatio.toFixed(2)}
                </td>
                <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[var(--wt-text)]">
                  {item.ebitRatio.toFixed(2)}
                </td>
                <td className="py-2.5 px-3 text-right">
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold border ${
                      item.zone === 'Zona Aman'
                        ? 'bg-[var(--wt-positive)]/12 text-[var(--wt-positive)] border-[var(--wt-positive)]/35'
                        : item.zone === 'Zona Abu-abu'
                          ? 'bg-[var(--wt-warning)]/12 text-[var(--wt-warning)] border-[var(--wt-warning)]/35'
                          : 'bg-[var(--wt-negative)]/12 text-[var(--wt-negative)] border-[var(--wt-negative)]/35'
                    }`}
                  >
                    {item.zone}
                  </span>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-xs text-[var(--wt-muted)]">
                  Tidak ada emiten yang cocok dengan filter pencarian saat ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <AiNarrativeDiagnosisBox
        title="Diagnosis Naratif Gemini AI · Solvabilitas Altman Z-Score"
        loading={loadingAi}
        result={diagnosisRes}
        error={aiError}
        onRefresh={() => void runAltmanAi()}
      />
    </div>
  );
};
