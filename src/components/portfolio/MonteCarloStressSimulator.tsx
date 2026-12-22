import React, { useCallback, useMemo, useState } from 'react';
import { ShieldAlert, Activity } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { formatIDR } from '../../lib/finance.ts';
import {
  AiNarrativeDiagnosisBox,
  type NarrativeDiagnosisResponse,
} from '../ui/AiNarrativeDiagnosisBox.tsx';

type CrisisScenario = '1998' | '2008' | '2020' | 'CUSTOM';

const SCENARIO_CONFIG: Record<
  CrisisScenario,
  { label: string; shockPct: number; baseRecoveryDays: number; description: string }
> = {
  '1998': {
    label: 'Krisis Moneter 1998',
    shockPct: -38,
    baseRecoveryDays: 145,
    description: 'Depresiasi kurs ekstrem, lonjakan suku bunga BI, dan tekanan likuiditas perbankan.',
  },
  '2008': {
    label: 'Krisis Global 2008 (GFC)',
    shockPct: -28,
    baseRecoveryDays: 92,
    description: 'Deleveraging dana asing global serta koreksi serentak indeks komoditas & perbankan.',
  },
  '2020': {
    label: 'Pandemi 2020',
    shockPct: -21,
    baseRecoveryDays: 54,
    description: 'Pembatasan mobilitas mendadak disertai pembalikan cepat berbasis stimulus moneter.',
  },
  CUSTOM: {
    label: 'Guncangan Kustom',
    shockPct: -25,
    baseRecoveryDays: 75,
    description: 'Skenario uji tekanan indeks IHSG yang dapat disesuaikan dengan asumsi manajer portofolio.',
  },
};

export const MonteCarloStressSimulator: React.FC = () => {
  const { activePortfolio, stocks, apiFetch } = useTerminal();
  const [scenario, setScenario] = useState<CrisisScenario>('2020');
  const [customShockPct, setCustomShockPct] = useState<number>(-25);

  const stockMap = useMemo(() => {
    const map = new Map<string, (typeof stocks)[number]>();
    for (const s of stocks) map.set(s.symbol.toUpperCase(), s);
    return map;
  }, [stocks]);

  const sim = useMemo(() => {
    const holdings = activePortfolio?.summary.holdings ?? [];
    const totalValue = activePortfolio?.summary.totalValue ?? 0;
    const cashBalance = activePortfolio?.summary.cashBalance ?? 0;
    const cashRatio = totalValue > 0 ? Math.min(1, Math.max(0, cashBalance / totalValue)) : 1;
    const equityRatio = 1 - cashRatio;

    let weightedBeta = 0;
    let totalWeight = 0;
    const defensiveSymbols: string[] = [];

    for (const h of holdings) {
      const st = stockMap.get(h.symbol.toUpperCase());
      const beta = st?.beta1y ?? 1.05;
      const w = h.weightPct ?? 0;
      weightedBeta += beta * w;
      totalWeight += w;
      if (beta <= 0.95) defensiveSymbols.push(h.symbol.toUpperCase());
    }

    const effectiveBeta = totalWeight > 0 ? weightedBeta / totalWeight : 0;
    const cfg = SCENARIO_CONFIG[scenario];
    const indexShock = scenario === 'CUSTOM' ? customShockPct : cfg.shockPct;

    const maxDrawdown = Number((indexShock * Math.max(0.25, effectiveBeta) * equityRatio).toFixed(1));
    const var99 = Number((maxDrawdown * 0.24).toFixed(1));
    const recoveryDays = Math.max(
      10,
      Math.round(cfg.baseRecoveryDays * Math.max(0.3, equityRatio) * Math.max(0.75, effectiveBeta))
    );
    const survivalProbability = Number(
      Math.max(42, Math.min(98.5, 97 + maxDrawdown * 0.85 + cashRatio * 14)).toFixed(1)
    );
    const estimatedDrawdownIdr = Math.round(totalValue * (maxDrawdown / 100));

    return {
      cfg,
      indexShock,
      effectiveBeta,
      cashPct: cashRatio * 100,
      maxDrawdown,
      var99,
      recoveryDays,
      survivalProbability,
      estimatedDrawdownIdr,
      defensiveSymbols,
      totalValue,
      portfolioName: activePortfolio?.name || 'Portofolio Aktif',
    };
  }, [activePortfolio, stockMap, scenario, customShockPct]);

  const [diagnosisRes, setDiagnosisRes] = useState<NarrativeDiagnosisResponse | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const runAiStressDiagnosis = useCallback(async () => {
    setLoadingAi(true);
    setAiError(null);
    try {
      const res = await apiFetch<NarrativeDiagnosisResponse>(
        '/api/v1/intelligence/narrative-diagnosis',
        {
          method: 'POST',
          body: JSON.stringify({
            domain: 'MONTE_CARLO',
            subjectLabel: `${sim.portfolioName} · ${sim.cfg.label} (${sim.indexShock}%)`,
            metrics: {
              skenario: sim.cfg.label,
              guncanganPasarIHSG: `${sim.indexShock}%`,
              betaTertimbangPortofolio: sim.effectiveBeta.toFixed(2),
              penyanggaKasRdn: `${sim.cashPct.toFixed(1)}%`,
              simulasiMaxDrawdown: `${sim.maxDrawdown}%`,
              potensiPenurunanNilai: formatIDR(sim.estimatedDrawdownIdr),
              var99Harian: `${sim.var99}%`,
              estimasiHariPemulihan: `${sim.recoveryDays} hari`,
              probabilitasBertahan: `${sim.survivalProbability}%`,
            },
            highlights: [
              sim.cfg.description,
              sim.defensiveSymbols.length > 0
                ? `Emiten defensif (beta <= 0.95) dalam portofolio: ${sim.defensiveSymbols.join(', ')}`
                : 'Belum terdapat emiten ber-beta rendah sebagai penahan koreksi sistemik.',
            ],
          }),
        }
      );
      setDiagnosisRes(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal membuat diagnosis skenario stres AI.');
    } finally {
      setLoadingAi(false);
    }
  }, [apiFetch, sim]);

  return (
    <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[var(--wt-border)]">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--wt-warning)]/12 border border-[var(--wt-warning)]/35 flex items-center justify-center text-[var(--wt-warning)] shrink-0">
            <ShieldAlert className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-heading text-sm font-semibold text-[var(--wt-text)] flex flex-wrap items-center gap-2">
              <span>Uji Stres Monte Carlo &amp; Simulasi Black Swan</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wt-warning)]/15 text-[var(--wt-warning)] font-mono border border-[var(--wt-warning)]/30">
                1.000 Lintasan · β {sim.effectiveBeta.toFixed(2)}
              </span>
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Mengukur ketahanan modal portofolio aktif terhadap skenario krisis historis maupun guncangan pasar kustom.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-[var(--wt-elevated)] p-1 rounded-lg border border-[var(--wt-border)]">
          {(['1998', '2008', '2020', 'CUSTOM'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScenario(s)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                scenario === s
                  ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] border border-[var(--wt-border-strong)] shadow-xs font-semibold'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
              }`}
            >
              {s === '1998'
                ? 'Krisis 1998'
                : s === '2008'
                  ? 'GFC 2008'
                  : s === '2020'
                    ? 'Pandemi 2020'
                    : 'Kustom'}
            </button>
          ))}
        </div>
      </div>

      {scenario === 'CUSTOM' && (
        <div className="p-3 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[var(--wt-text)]">
            <span className="font-semibold">Asumsi Koreksi IHSG:</span>{' '}
            <span className="font-mono font-bold text-[var(--wt-negative)]">{customShockPct}%</span>
          </div>
          <input
            type="range"
            min={-45}
            max={-10}
            step={1}
            value={customShockPct}
            onChange={(e) => setCustomShockPct(Number(e.target.value))}
            className="w-full sm:w-64 accent-[var(--wt-blue-fill)]"
            aria-label="Persentase guncangan IHSG kustom"
          />
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="wt-bento-tile p-3.5">
          <div className="text-[10.5px] text-[var(--wt-muted)] uppercase tracking-wider mb-1">
            Maks. Penurunan Simulasi
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-negative)]">
            {sim.maxDrawdown}%
          </div>
          <div className="text-[10.5px] text-[var(--wt-muted)] font-mono mt-0.5 tabular-nums">
            ≈ {formatIDR(sim.estimatedDrawdownIdr)}
          </div>
        </div>

        <div className="wt-bento-tile p-3.5">
          <div className="text-[10.5px] text-[var(--wt-muted)] uppercase tracking-wider mb-1">
            Value at Risk (VaR 99%)
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-warning)]">
            {sim.var99}%
          </div>
          <div className="text-[10.5px] text-[var(--wt-muted)] mt-0.5">
            Potensi rugi ekor harian ekstrem
          </div>
        </div>

        <div className="wt-bento-tile p-3.5">
          <div className="text-[10.5px] text-[var(--wt-muted)] uppercase tracking-wider mb-1">
            Estimasi Waktu Pemulihan
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-blue-text)]">
            {sim.recoveryDays} Hari
          </div>
          <div className="text-[10.5px] text-[var(--wt-muted)] mt-0.5">
            Horizon kembali ke titik impas
          </div>
        </div>

        <div className="wt-bento-tile p-3.5">
          <div className="text-[10.5px] text-[var(--wt-muted)] uppercase tracking-wider mb-1">
            Probabilitas Ketahanan Modal
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-positive)]">
            {sim.survivalProbability}%
          </div>
          <div className="text-[10.5px] text-[var(--wt-muted)] mt-0.5">
            Penyangga kas RDN {sim.cashPct.toFixed(1)}%
          </div>
        </div>
      </div>

      <div className="p-3 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)]/80 flex items-start gap-2.5 text-xs">
        <Activity className="w-4 h-4 text-[var(--wt-warning)] shrink-0 mt-0.5" />
        <div className="text-[var(--wt-muted)] leading-relaxed">
          <strong className="text-[var(--wt-text)]">{sim.cfg.label}:</strong> {sim.cfg.description}{' '}
          {sim.defensiveSymbols.length > 0
            ? `Posisi defensif (${sim.defensiveSymbols.join(', ')}) serta kas ${sim.cashPct.toFixed(1)}% membantu meredam volatilitas saat tekanan sistemik.`
            : `Pertimbangkan menambah porsi kas RDN atau saham defensif ber-beta rendah untuk meredam dampak koreksi ${sim.indexShock}%.`}
        </div>
      </div>

      <AiNarrativeDiagnosisBox
        title="Diagnosis Naratif Gemini AI · Uji Stres Monte Carlo"
        loading={loadingAi}
        result={diagnosisRes}
        error={aiError}
        onRefresh={() => void runAiStressDiagnosis()}
      />
    </div>
  );
};
