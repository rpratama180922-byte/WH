import React, { useMemo, useState } from 'react';
import { Bot, Play, Pause, ShieldCheck, TrendingUp, Zap } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { formatIDR } from '../../lib/finance.ts';

interface TradingAgent {
  id: string;
  name: string;
  strategy: string;
  status: 'AKTIF' | 'JEDA';
  winRate: number;
  totalReturn: number;
  sharpeRatio: number;
  activeSymbol: string;
}

const INITIAL_AGENTS: TradingAgent[] = [
  {
    id: 'agent-1',
    name: 'Agen Momentum Blue-Chip BEI',
    strategy: 'RSI 14 + Persilangan MACD pada konstituen LQ45',
    status: 'AKTIF',
    winRate: 68.4,
    totalReturn: 24.8,
    sharpeRatio: 2.14,
    activeSymbol: 'BBCA',
  },
  {
    id: 'agent-2',
    name: 'Agen Mean Reversion Perbankan',
    strategy: 'Pantulan Bollinger Band (2 SD) dengan filter likuiditas',
    status: 'AKTIF',
    winRate: 72.1,
    totalReturn: 19.5,
    sharpeRatio: 1.88,
    activeSymbol: 'BBRI',
  },
  {
    id: 'agent-3',
    name: 'Agen Breakout Komoditas & Energi',
    strategy: 'Lonjakan Volume + Penembusan Tertinggi 52 Minggu',
    status: 'JEDA',
    winRate: 59.2,
    totalReturn: 31.2,
    sharpeRatio: 1.45,
    activeSymbol: 'ADRO',
  },
];

export const AutonomousAgentPanel: React.FC = () => {
  const { stocks } = useTerminal();
  const [agents, setAgents] = useState<TradingAgent[]>(INITIAL_AGENTS);

  const stockMap = useMemo(() => {
    const m = new Map<string, (typeof stocks)[number]>();
    for (const s of stocks) m.set(s.symbol.toUpperCase(), s);
    return m;
  }, [stocks]);

  const toggleAgentStatus = (id: string) => {
    setAgents((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, status: a.status === 'AKTIF' ? 'JEDA' : 'AKTIF' } : a
      )
    );
  };

  const activeCount = agents.filter((a) => a.status === 'AKTIF').length;

  return (
    <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--wt-border)]">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-blue-text)]/25 flex items-center justify-center text-[var(--wt-blue-text)] shrink-0">
            <Bot className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-heading text-sm font-semibold text-[var(--wt-text)] flex flex-wrap items-center gap-2">
              <span>Mesin Agen Trading Algoritmik Otonom</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] font-mono border border-[var(--wt-blue-text)]/25">
                Multi-Agen Qlib BEI
              </span>
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Pemantauan sinyal strategi kuantitatif otomatis terhadap feed harga &amp; indikator teknikal BEI.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold bg-[var(--wt-positive)]/12 text-[var(--wt-positive)] border border-[var(--wt-positive)]/35 self-start sm:self-auto">
          {activeCount} dari {agents.length} Agen Aktif
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="wt-bento-tile p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--wt-positive)]/12 border border-[var(--wt-positive)]/35 flex items-center justify-center text-[var(--wt-positive)] shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">Imbal Hasil Strategi Gabungan</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-positive)]">
              +25,16% <span className="text-[11px] text-[var(--wt-muted)] font-sans">YTD</span>
            </div>
          </div>
        </div>

        <div className="wt-bento-tile p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-blue-text)]/25 flex items-center justify-center text-[var(--wt-blue-text)] shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">Latensi Pemrosesan Sinyal</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-blue-text)]">
              14 ms <span className="text-[11px] text-[var(--wt-muted)] font-sans">Feed BEI</span>
            </div>
          </div>
        </div>

        <div className="wt-bento-tile p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--wt-elevated)] border border-[var(--wt-border)] flex items-center justify-center text-[var(--wt-positive)] shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">Penjaga Batas Stop-Loss</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--wt-text)]">
              Aktif <span className="text-[11px] text-[var(--wt-muted)] font-sans">Maks DD 3,5%</span>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <h4 className="text-[11px] font-semibold text-[var(--wt-muted)] uppercase tracking-wider">
          Daftar Agen Eksekusi Kuantitatif
        </h4>
        {agents.map((agent) => {
          const st = stockMap.get(agent.activeSymbol);
          return (
            <div
              key={agent.id}
              className="p-3.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-11 h-10 rounded-lg flex items-center justify-center font-mono text-xs font-bold border shrink-0 ${
                    agent.status === 'AKTIF'
                      ? 'bg-[var(--wt-positive)]/12 text-[var(--wt-positive)] border-[var(--wt-positive)]/35'
                      : 'bg-[var(--wt-elevated)] text-[var(--wt-muted)] border-[var(--wt-border)]'
                  }`}
                >
                  {agent.activeSymbol}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h5 className="font-semibold text-[var(--wt-text)] text-xs sm:text-[13px]">
                      {agent.name}
                    </h5>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                        agent.status === 'AKTIF'
                          ? 'bg-[var(--wt-positive)]/12 text-[var(--wt-positive)] border-[var(--wt-positive)]/35'
                          : 'bg-[var(--wt-warning)]/12 text-[var(--wt-warning)] border-[var(--wt-warning)]/35'
                      }`}
                    >
                      {agent.status}
                    </span>
                    {st && (
                      <span className="text-[10.5px] font-mono text-[var(--wt-muted)] tabular-nums">
                        Harga: {formatIDR(st.close)} ({st.changePct >= 0 ? `+${st.changePct.toFixed(2)}%` : `${st.changePct.toFixed(2)}%`})
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--wt-muted)] mt-0.5">{agent.strategy}</p>
                </div>
              </div>

              <div className="flex items-center justify-between md:justify-end gap-5">
                <div className="text-right">
                  <div className="text-[10px] text-[var(--wt-muted)] uppercase">Win Rate</div>
                  <div className="font-mono tabular-nums text-xs font-bold text-[var(--wt-text)]">
                    {agent.winRate}%
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-[var(--wt-muted)] uppercase">Return</div>
                  <div className="font-mono tabular-nums text-xs font-bold text-[var(--wt-positive)]">
                    +{agent.totalReturn}%
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-[var(--wt-muted)] uppercase">Sharpe</div>
                  <div className="font-mono tabular-nums text-xs font-bold text-[var(--wt-blue-text)]">
                    {agent.sharpeRatio}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleAgentStatus(agent.id)}
                  className="wt-btn-secondary !h-8 !w-8 !p-0 flex items-center justify-center"
                  title={agent.status === 'AKTIF' ? 'Jeda Agen' : 'Aktifkan Agen'}
                  aria-label={agent.status === 'AKTIF' ? `Jeda ${agent.name}` : `Aktifkan ${agent.name}`}
                >
                  {agent.status === 'AKTIF' ? (
                    <Pause className="w-3.5 h-3.5 text-[var(--wt-warning)]" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-[var(--wt-positive)]" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
