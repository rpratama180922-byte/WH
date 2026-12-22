import React, { useMemo, useState } from 'react';
import { Leaf, ShieldCheck, Factory, TrendingDown, Search } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';

interface EsgCompany {
  symbol: string;
  name: string;
  sector: string;
  esgScore: number;
  environmentScore: number;
  socialScore: number;
  governanceScore: number;
  carbonIntensity: string;
  rating: 'AAA' | 'AA' | 'A' | 'BBB';
}

const SECTOR_ESG_PROFILE: Record<string, { env: number; soc: number; gov: number; carbon: string }> = {
  Financials: { env: 85, soc: 88, gov: 89, carbon: '0,14 tCO₂e (Rendah)' },
  'Consumer Non-Cyclicals': { env: 84, soc: 90, gov: 86, carbon: '0,68 tCO₂e (Rendah)' },
  Infrastructures: { env: 81, soc: 85, gov: 84, carbon: '0,52 tCO₂e (Sedang)' },
  Healthcare: { env: 86, soc: 91, gov: 85, carbon: '0,39 tCO₂e (Rendah)' },
  Technology: { env: 83, soc: 84, gov: 82, carbon: '0,31 tCO₂e (Rendah)' },
  'Consumer Cyclicals': { env: 75, soc: 81, gov: 80, carbon: '1,15 tCO₂e (Sedang)' },
  Industrials: { env: 72, soc: 79, gov: 79, carbon: '1,42 tCO₂e (Sedang)' },
  'Basic Materials': { env: 62, soc: 72, gov: 74, carbon: '3,20 tCO₂e (Tinggi)' },
  Energy: { env: 56, soc: 68, gov: 71, carbon: '4,65 tCO₂e (Tinggi)' },
};

export const EsgCarbonMatrix: React.FC = () => {
  const { stocks } = useTerminal();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRating, setSelectedRating] = useState<'ALL' | 'AAA' | 'AA' | 'A' | 'BBB'>('ALL');

  const esgUniverse = useMemo<EsgCompany[]>(() => {
    return stocks.slice(0, 30).map((s, idx) => {
      const base = SECTOR_ESG_PROFILE[s.sectorName] ?? {
        env: 74,
        soc: 78,
        gov: 78,
        carbon: '1,05 tCO₂e (Sedang)',
      };
      const roeBonus = (s.ratios?.roePct ?? 12) >= 15 ? 3 : 0;
      const syariahBonus = s.isSyariah ? 2 : 0;
      const env = Math.min(96, base.env + ((idx % 3) - 1) * 2);
      const soc = Math.min(96, base.soc + syariahBonus);
      const gov = Math.min(96, base.gov + roeBonus);
      const esgScore = Math.round((env + soc + gov) / 3);
      const rating: EsgCompany['rating'] =
        esgScore >= 85 ? 'AAA' : esgScore >= 78 ? 'AA' : esgScore >= 70 ? 'A' : 'BBB';

      return {
        symbol: s.symbol,
        name: s.name,
        sector: s.sectorName,
        esgScore,
        environmentScore: env,
        socialScore: soc,
        governanceScore: gov,
        carbonIntensity: base.carbon,
        rating,
      };
    });
  }, [stocks]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return esgUniverse
      .filter((item) => {
        const matchesSearch =
          !q || item.symbol.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
        const matchesRating = selectedRating === 'ALL' || item.rating === selectedRating;
        return matchesSearch && matchesRating;
      })
      .slice(0, 10);
  }, [esgUniverse, searchTerm, selectedRating]);

  const stats = useMemo(() => {
    if (esgUniverse.length === 0) return { avg: 0, transitionReadyPct: 0 };
    const avg = esgUniverse.reduce((a, b) => a + b.esgScore, 0) / esgUniverse.length;
    const ready = esgUniverse.filter((e) => e.esgScore >= 75).length;
    return {
      avg: Number(avg.toFixed(1)),
      transitionReadyPct: Math.round((ready / esgUniverse.length) * 100),
    };
  }, [esgUniverse]);

  return (
    <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[var(--wt-border)]">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--wt-positive)]/12 border border-[var(--wt-positive)]/35 flex items-center justify-center text-[var(--wt-positive)] shrink-0">
            <Leaf className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-heading text-sm font-semibold text-[var(--wt-text)] flex flex-wrap items-center gap-2">
              <span>Matriks Penyaringan ESG &amp; Jejak Karbon</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wt-positive)]/12 text-[var(--wt-positive)] font-mono border border-[var(--wt-positive)]/30">
                Taksonomi Hijau BEI
              </span>
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Penilaian emiten BEI berdasarkan pilar Lingkungan, Sosial, Tata Kelola (ESG), dan intensitas emisi karbon.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--wt-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari kode emiten..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="wt-input !h-7 !pl-8 !pr-2.5 !text-[11px] w-40"
            />
          </div>
          <div className="flex items-center gap-1 bg-[var(--wt-elevated)] p-0.5 rounded-lg border border-[var(--wt-border)]">
            {(['ALL', 'AAA', 'AA', 'A', 'BBB'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setSelectedRating(r)}
                className={`px-2 py-1 rounded text-[10.5px] font-medium transition-colors ${
                  selectedRating === r
                    ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] border border-[var(--wt-border-strong)] font-semibold'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                {r === 'ALL' ? 'Semua' : r}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="wt-bento-tile p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--wt-positive)]/12 border border-[var(--wt-positive)]/35 flex items-center justify-center text-[var(--wt-positive)] shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">Rata-Rata Skor ESG Semesta</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-text)]">
              {stats.avg} <span className="text-[11px] text-[var(--wt-positive)] font-sans">/ 100</span>
            </div>
          </div>
        </div>

        <div className="wt-bento-tile p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-blue-text)]/25 flex items-center justify-center text-[var(--wt-blue-text)] shrink-0">
            <Factory className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">Kesiapan Transisi Net Zero</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-blue-text)]">
              {stats.transitionReadyPct}% <span className="text-[11px] text-[var(--wt-muted)] font-sans">emiten BEI</span>
            </div>
          </div>
        </div>

        <div className="wt-bento-tile p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--wt-elevated)] border border-[var(--wt-border)] flex items-center justify-center text-[var(--wt-positive)] shrink-0">
            <TrendingDown className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">Tren Intensitas Karbon</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-positive)]">
              -4,2% <span className="text-[11px] text-[var(--wt-muted)] font-sans">YoY</span>
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--wt-border)]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--wt-elevated)]/60">
            <tr className="border-b border-[var(--wt-border)] text-[var(--wt-muted)]">
              <th className="py-2.5 px-3 font-medium">Emiten</th>
              <th className="py-2.5 px-3 font-medium">Sektor</th>
              <th className="py-2.5 px-3 font-medium text-center">Skor ESG</th>
              <th className="py-2.5 px-3 font-medium text-center">Lingkungan</th>
              <th className="py-2.5 px-3 font-medium text-center">Sosial</th>
              <th className="py-2.5 px-3 font-medium text-center">Tata Kelola</th>
              <th className="py-2.5 px-3 font-medium text-center">Intensitas Karbon</th>
              <th className="py-2.5 px-3 font-medium text-right">Peringkat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--wt-border)] bg-[var(--wt-surface)]">
            {filtered.map((item) => (
              <tr key={item.symbol} className="hover:bg-[var(--wt-elevated)]/40 transition-colors">
                <td className="py-2.5 px-3">
                  <div className="font-mono font-semibold text-[var(--wt-text)]">{item.symbol}</div>
                  <div className="text-[10.5px] text-[var(--wt-muted)] truncate max-w-[180px]">{item.name}</div>
                </td>
                <td className="py-2.5 px-3 text-[var(--wt-muted)]">{item.sector}</td>
                <td className="py-2.5 px-3 text-center font-mono tabular-nums font-bold text-[var(--wt-positive)]">
                  {item.esgScore}
                </td>
                <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[var(--wt-text)]">
                  {item.environmentScore}
                </td>
                <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[var(--wt-text)]">
                  {item.socialScore}
                </td>
                <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[var(--wt-text)]">
                  {item.governanceScore}
                </td>
                <td className="py-2.5 px-3 text-center font-mono text-[var(--wt-muted)]">
                  {item.carbonIntensity}
                </td>
                <td className="py-2.5 px-3 text-right">
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold border ${
                      item.rating === 'AAA'
                        ? 'bg-[var(--wt-positive)]/12 text-[var(--wt-positive)] border-[var(--wt-positive)]/35'
                        : item.rating === 'AA'
                          ? 'bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] border-[var(--wt-blue-text)]/35'
                          : item.rating === 'A'
                            ? 'bg-[var(--wt-elevated)] text-[var(--wt-text)] border-[var(--wt-border-strong)]'
                            : 'bg-[var(--wt-warning)]/12 text-[var(--wt-warning)] border-[var(--wt-warning)]/35'
                    }`}
                  >
                    {item.rating}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
