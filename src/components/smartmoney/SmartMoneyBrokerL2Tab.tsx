import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Upload, Trash2, AlertCircle, CheckCircle2, FileSpreadsheet, FlaskConical } from 'lucide-react';
import {
  MetricStrip,
  Panel,
  SectionHeader,
  StatusTextBadge,
} from '../ui/TerminalPrimitives.tsx';
import { SemanticLegendBadge } from '../ui/SemanticLegend.tsx';
import { formatCompactIDR, formatIDR } from '../../lib/finance.ts';
import type { SmartMoneyStockAnalysis } from './smartMoneyTypes.ts';

interface SmartMoneyBrokerL2TabProps {
  symbol: string;
  availableSymbols: Array<{ symbol: string; name: string }>;
  onSelectSymbol: (sym: string) => void;
  stockAnalysis: SmartMoneyStockAnalysis | null;
  onImportBrokerCsv: (symbol: string, csv: string) => Promise<void>;
  onClearBrokerFlow: (symbol: string) => Promise<void>;
  onImportOrderFlowCsv: (symbol: string, csv: string) => Promise<void>;
  onClearOrderFlow: (symbol: string) => Promise<void>;
}

const SAMPLE_BROKER_CSV_FORMAT = [
  'date,broker_code,buy_value,sell_value,buy_volume,sell_volume',
  '2026-12-01,AK,14500000000,1800000000,1450000,180000',
  '2026-12-01,ZP,9200000000,2400000000,920000,240000',
  '2026-12-01,YP,1200000000,8600000000,120000,860000',
  '2026-12-02,AK,11800000000,900000000,1180000,90000',
  '2026-12-02,BK,7400000000,1100000000,740000,110000',
].join('\n');

const SAMPLE_L2_CSV_FORMAT = [
  'bidVolume,askVolume,buyInitiatedVolume,sellInitiatedVolume,bidPrice,askPrice',
  '45000,18000,32000,11000,9850,9875',
  '52000,21000,38000,14500,9875,9900',
].join('\n');

function buildCalibratedTestScenario(
  scenario: 'ACCUMULATION' | 'DISTRIBUTION' | 'NEUTRAL',
  refPrice: number
): { brokerCsv: string; l2Csv: string } {
  const px = Math.max(50, Math.round(refPrice || 2500));
  const tick = px < 200 ? 1 : px < 500 ? 2 : px < 2000 ? 5 : px < 5000 ? 10 : 25;
  const volUnit = Math.max(10_000, Math.round(12_000_000_000 / px / 100) * 100);
  const d1 = '2026-12-08';
  const d2 = '2026-12-09';
  const d3 = '2026-12-10';

  if (scenario === 'ACCUMULATION') {
    return {
      brokerCsv: [
        'date,broker_code,buy_value,sell_value,buy_volume,sell_volume',
        `${d1},AK,${Math.round(volUnit * 1.4 * px)},${Math.round(volUnit * 0.15 * px)},${Math.round(volUnit * 1.4)},${Math.round(volUnit * 0.15)}`,
        `${d1},ZP,${Math.round(volUnit * 0.95 * px)},${Math.round(volUnit * 0.2 * px)},${Math.round(volUnit * 0.95)},${Math.round(volUnit * 0.2)}`,
        `${d1},YP,${Math.round(volUnit * 0.22 * px)},${Math.round(volUnit * 1.15 * px)},${Math.round(volUnit * 0.22)},${Math.round(volUnit * 1.15)}`,
        `${d2},AK,${Math.round(volUnit * 1.25 * px)},${Math.round(volUnit * 0.12 * px)},${Math.round(volUnit * 1.25)},${Math.round(volUnit * 0.12)}`,
        `${d2},BK,${Math.round(volUnit * 0.85 * px)},${Math.round(volUnit * 0.18 * px)},${Math.round(volUnit * 0.85)},${Math.round(volUnit * 0.18)}`,
        `${d2},PD,${Math.round(volUnit * 0.15 * px)},${Math.round(volUnit * 0.9 * px)},${Math.round(volUnit * 0.15)},${Math.round(volUnit * 0.9)}`,
        `${d3},AK,${Math.round(volUnit * 1.55 * px)},${Math.round(volUnit * 0.1 * px)},${Math.round(volUnit * 1.55)},${Math.round(volUnit * 0.1)}`,
        `${d3},KZ,${Math.round(volUnit * 0.72 * px)},${Math.round(volUnit * 0.15 * px)},${Math.round(volUnit * 0.72)},${Math.round(volUnit * 0.15)}`,
      ].join('\n'),
      l2Csv: [
        'bidVolume,askVolume,buyInitiatedVolume,sellInitiatedVolume,bidPrice,askPrice',
        `${Math.round(volUnit * 0.65)},${Math.round(volUnit * 0.22)},${Math.round(volUnit * 0.48)},${Math.round(volUnit * 0.14)},${px - tick},${px}`,
        `${Math.round(volUnit * 0.72)},${Math.round(volUnit * 0.25)},${Math.round(volUnit * 0.54)},${Math.round(volUnit * 0.16)},${px},${px + tick}`,
      ].join('\n'),
    };
  }

  if (scenario === 'DISTRIBUTION') {
    return {
      brokerCsv: [
        'date,broker_code,buy_value,sell_value,buy_volume,sell_volume',
        `${d1},AK,${Math.round(volUnit * 0.14 * px)},${Math.round(volUnit * 1.5 * px)},${Math.round(volUnit * 0.14)},${Math.round(volUnit * 1.5)}`,
        `${d1},BK,${Math.round(volUnit * 0.18 * px)},${Math.round(volUnit * 1.1 * px)},${Math.round(volUnit * 0.18)},${Math.round(volUnit * 1.1)}`,
        `${d1},YP,${Math.round(volUnit * 1.2 * px)},${Math.round(volUnit * 0.25 * px)},${Math.round(volUnit * 1.2)},${Math.round(volUnit * 0.25)}`,
        `${d2},AK,${Math.round(volUnit * 0.12 * px)},${Math.round(volUnit * 1.35 * px)},${Math.round(volUnit * 0.12)},${Math.round(volUnit * 1.35)}`,
        `${d2},CC,${Math.round(volUnit * 0.9 * px)},${Math.round(volUnit * 0.3 * px)},${Math.round(volUnit * 0.9)},${Math.round(volUnit * 0.3)}`,
        `${d3},ZP,${Math.round(volUnit * 0.15 * px)},${Math.round(volUnit * 1.25 * px)},${Math.round(volUnit * 0.15)},${Math.round(volUnit * 1.25)}`,
      ].join('\n'),
      l2Csv: [
        'bidVolume,askVolume,buyInitiatedVolume,sellInitiatedVolume,bidPrice,askPrice',
        `${Math.round(volUnit * 0.21)},${Math.round(volUnit * 0.68)},${Math.round(volUnit * 0.15)},${Math.round(volUnit * 0.52)},${px - tick},${px}`,
        `${Math.round(volUnit * 0.19)},${Math.round(volUnit * 0.74)},${Math.round(volUnit * 0.12)},${Math.round(volUnit * 0.58)},${px - 2 * tick},${px - tick}`,
      ].join('\n'),
    };
  }

  return {
    brokerCsv: [
      'date,broker_code,buy_value,sell_value,buy_volume,sell_volume',
      `${d1},AK,${Math.round(volUnit * 0.62 * px)},${Math.round(volUnit * 0.58 * px)},${Math.round(volUnit * 0.62)},${Math.round(volUnit * 0.58)}`,
      `${d1},YP,${Math.round(volUnit * 0.54 * px)},${Math.round(volUnit * 0.52 * px)},${Math.round(volUnit * 0.54)},${Math.round(volUnit * 0.52)}`,
      `${d2},ZP,${Math.round(volUnit * 0.48 * px)},${Math.round(volUnit * 0.5 * px)},${Math.round(volUnit * 0.48)},${Math.round(volUnit * 0.5)}`,
      `${d2},CC,${Math.round(volUnit * 0.45 * px)},${Math.round(volUnit * 0.44 * px)},${Math.round(volUnit * 0.45)},${Math.round(volUnit * 0.44)}`,
    ].join('\n'),
    l2Csv: [
      'bidVolume,askVolume,buyInitiatedVolume,sellInitiatedVolume,bidPrice,askPrice',
      `${Math.round(volUnit * 0.42)},${Math.round(volUnit * 0.4)},${Math.round(volUnit * 0.31)},${Math.round(volUnit * 0.3)},${px - tick},${px}`,
    ].join('\n'),
  };
}

export function SmartMoneyBrokerL2Tab({
  symbol,
  availableSymbols,
  onSelectSymbol,
  stockAnalysis,
  onImportBrokerCsv,
  onClearBrokerFlow,
  onImportOrderFlowCsv,
  onClearOrderFlow,
}: SmartMoneyBrokerL2TabProps) {
  const [brokerCsv, setBrokerCsv] = useState('');
  const [l2Csv, setL2Csv] = useState('');
  const [importingBroker, setImportingBroker] = useState(false);
  const [importingL2, setImportingL2] = useState(false);
  const [applyingScenario, setApplyingScenario] = useState<string | null>(null);

  const brk = stockAnalysis?.brokerFlow;
  const l2 = stockAnalysis?.orderFlowL2;
  const refPrice = stockAnalysis?.price?.close ?? 2500;

  const chartData = [
    ...(brk?.topBuyers ?? []).slice(0, 5).map((b) => ({
      broker: b.brokerCode,
      netValue: Math.round(b.netValueIdr / 1e9 * 100) / 100,
    })),
    ...(brk?.topSellers ?? []).slice(0, 5).map((b) => ({
      broker: b.brokerCode,
      netValue: Math.round(b.netValueIdr / 1e9 * 100) / 100,
    })),
  ];

  const handleBrokerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brokerCsv.trim()) return;
    setImportingBroker(true);
    try {
      await onImportBrokerCsv(symbol, brokerCsv);
    } finally {
      setImportingBroker(false);
    }
  };

  const handleL2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!l2Csv.trim()) return;
    setImportingL2(true);
    try {
      await onImportOrderFlowCsv(symbol, l2Csv);
    } finally {
      setImportingL2(false);
    }
  };

  const handleApplyTestScenario = async (scenario: 'ACCUMULATION' | 'DISTRIBUTION' | 'NEUTRAL') => {
    const pack = buildCalibratedTestScenario(scenario, refPrice);
    setBrokerCsv(pack.brokerCsv);
    setL2Csv(pack.l2Csv);
    setApplyingScenario(scenario);
    try {
      await onImportBrokerCsv(symbol, pack.brokerCsv);
      await onImportOrderFlowCsv(symbol, pack.l2Csv);
    } finally {
      setApplyingScenario(null);
    }
  };

  return (
    <div className="space-y-3 min-w-0">
      <Panel className="wt-panel-pad space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="sm-broker-sym" className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wt-muted)]">
              Emiten Target Impor
            </label>
            <select
              id="sm-broker-sym"
              value={symbol}
              onChange={(e) => onSelectSymbol(e.target.value)}
              className="wt-select !h-8 font-mono font-semibold"
            >
              {availableSymbols.map((s) => (
                <option key={s.symbol} value={s.symbol}>
                  {s.symbol} — {s.name}
                </option>
              ))}
            </select>
            <StatusTextBadge
              label={brk?.isAvailable ? 'Ringkasan Broker: Tersedia' : 'Ringkasan Broker: Belum Diimpor'}
              tone={brk?.isAvailable ? 'positive' : 'warning'}
            />
            <StatusTextBadge
              label={l2?.isAvailable ? 'Order Book L2: Tersedia' : 'Order Book L2: Belum Diimpor'}
              tone={l2?.isAvailable ? 'positive' : 'warning'}
            />
          </div>
          <p className="text-[11px] text-[var(--wt-muted)]">
            WealthRio tidak pernah memalsukan kode broker KSEI secara otomatis; gunakan CSV riil atau paket simulasi uji di bawah.
          </p>
        </div>

        <div className="pt-2 border-t border-[var(--wt-border)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <FlaskConical className="w-3.5 h-3.5 text-[var(--wt-legend-simulation)] shrink-0" />
            <span className="font-semibold text-[var(--wt-text)]">Paket Uji Instan 1-Klik ({symbol}):</span>
            <SemanticLegendBadge type="simulation" label="Simulasi Uji Terkalibrasi" compact />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={applyingScenario !== null}
              onClick={() => void handleApplyTestScenario('ACCUMULATION')}
              className="wt-btn-secondary !h-7 !px-2.5 text-[11px] text-[#0F6B43] dark:text-[#34D399]"
            >
              {applyingScenario === 'ACCUMULATION' ? 'Memuat...' : 'Uji Akumulasi Asing (AK/ZP/BK)'}
            </button>
            <button
              type="button"
              disabled={applyingScenario !== null}
              onClick={() => void handleApplyTestScenario('DISTRIBUTION')}
              className="wt-btn-secondary !h-7 !px-2.5 text-[11px] text-[#B4232C] dark:text-[#FB7185]"
            >
              {applyingScenario === 'DISTRIBUTION' ? 'Memuat...' : 'Uji Distribusi Institusi'}
            </button>
            <button
              type="button"
              disabled={applyingScenario !== null}
              onClick={() => void handleApplyTestScenario('NEUTRAL')}
              className="wt-btn-secondary !h-7 !px-2.5 text-[11px]"
            >
              {applyingScenario === 'NEUTRAL' ? 'Memuat...' : 'Uji Konsolidasi Netral'}
            </button>
          </div>
        </div>
      </Panel>

      {/* Honest Broker Flow Metrics Display */}
      <Panel className="overflow-hidden">
        <SectionHeader
          title={`Broker Summary Riil (KSEI / BEI) — ${symbol}`}
          meta={[brk?.isAvailable ? 'Data Riil Aktif' : 'Belum Diimpor']}
          actions={
            brk?.isAvailable ? (
              <button
                type="button"
                onClick={() => onClearBrokerFlow(symbol)}
                className="wt-btn-secondary !h-7 !px-2.5 text-[11px] text-[#B91C1C] dark:text-[#F87171] whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3 h-3" />
                <span>Hapus Data Broker</span>
              </button>
            ) : undefined
          }
        />
        {!brk?.isAvailable ? (
          <div className="p-4 flex items-start gap-2.5 text-xs text-[var(--wt-muted)]">
            <AlertCircle className="w-4 h-4 text-[var(--wt-warning)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold text-[var(--wt-warning)]">
                Broker Flow Riil Belum Diimpor
              </div>
              <p>{brk?.explanation ?? 'Impor CSV/JSON Broker Summary di bawah jika Anda memiliki catatan transaksi broker resmi (AK, ZP, YP, BK, dll.). Seluruh metrik Top-3/5/10 Net Flow tetap null hingga data riil diimpor.'}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <MetricStrip
              columns={6}
              items={[
                { label: 'Klasifikasi', value: brk.classification, subValue: `Skor ${brk.score?.toFixed(1) ?? '—'}`, tone: (brk.score ?? 0) >= 15 ? 'positive' : (brk.score ?? 0) <= -15 ? 'negative' : 'neutral' },
                { label: 'Top-3 Net Flow', value: formatCompactIDR(brk.top3NetFlowIdr), subValue: `Top-1: ${formatCompactIDR(brk.topNetBuy)}`, tone: (brk.top3NetFlowIdr ?? 0) >= 0 ? 'positive' : 'negative' },
                { label: 'Top-5 / Top-10 Net', value: formatCompactIDR(brk.top5NetFlowIdr), subValue: `Top-10: ${formatCompactIDR(brk.top10NetFlowIdr)}`, tone: (brk.top5NetFlowIdr ?? 0) >= 0 ? 'positive' : 'negative' },
                { label: 'Persistensi Top-1', value: `${brk.brokerPersistenceDays ?? 0} hari`, subValue: `Dari ${brk.daysCount ?? 0} sesi`, tone: 'neutral' },
                { label: 'Konsentrasi Top-3', value: brk.brokerConcentrationPct !== null ? `${brk.brokerConcentrationPct.toFixed(1)}%` : '—', subValue: `B/S Ratio ${brk.buySellRatio?.toFixed(2) ?? '—'}`, tone: 'neutral' },
                { label: 'Estimasi Harga Beli Rerata', value: brk.avgBuyCostProxy !== null ? formatIDR(brk.avgBuyCostProxy) : '—', subValue: brk.brokerRotation ?? '', tone: 'neutral' },
              ]}
            />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 px-3 pb-3">
              <div className="lg:col-span-6 h-[220px] min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                    <XAxis dataKey="broker" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} unit="M" />
                    <Tooltip
                      formatter={(v) => [`Rp ${Number(v ?? 0).toFixed(2)} M`, 'Net Flow']}
                      contentStyle={{ backgroundColor: '#0F172A', border: '1px solid #334155', borderRadius: 6, fontSize: 11, color: '#F1F5F9' }}
                    />
                    <Bar dataKey="netValue" radius={[2, 2, 0, 0]}>
                      {chartData.map((d, i) => (
                        <Cell key={i} fill={d.netValue >= 0 ? '#16A34A' : '#EF4444'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="border border-[var(--wt-border)] rounded p-2.5">
                  <div className="text-[10.5px] font-semibold uppercase text-[#166534] dark:text-[#22C55E] mb-1.5">
                    Top Net Buyers
                  </div>
                  <div className="space-y-1 font-mono tabular-nums text-[11px]">
                    {brk.topBuyers.slice(0, 5).map((b) => (
                      <div key={b.brokerCode} className="flex justify-between">
                        <span className="font-semibold">{b.brokerCode}</span>
                        <span className="text-[#166534] dark:text-[#22C55E]">{formatCompactIDR(b.netValueIdr)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="border border-[var(--wt-border)] rounded p-2.5">
                  <div className="text-[10.5px] font-semibold uppercase text-[#B91C1C] dark:text-[#F87171] mb-1.5">
                    Top Net Sellers
                  </div>
                  <div className="space-y-1 font-mono tabular-nums text-[11px]">
                    {brk.topSellers.slice(0, 5).map((b) => (
                      <div key={b.brokerCode} className="flex justify-between">
                        <span className="font-semibold">{b.brokerCode}</span>
                        <span className="text-[#B91C1C] dark:text-[#F87171]">{formatCompactIDR(b.netValueIdr)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Panel>

      {/* Honest L2 Order Flow Status */}
      <Panel className="overflow-hidden">
        <SectionHeader
          title={`Order Book Level-2 & Trade Tick (OBI / OFI) — ${symbol}`}
          meta={[l2?.isAvailable ? 'Snapshot L2 Aktif' : 'Belum Diimpor']}
          actions={
            l2?.isAvailable ? (
              <button
                type="button"
                onClick={() => onClearOrderFlow(symbol)}
                className="wt-btn-secondary !h-7 !px-2.5 text-[11px] text-[#B91C1C] dark:text-[#F87171] whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3 h-3" />
                <span>Hapus Data L2</span>
              </button>
            ) : undefined
          }
        />
        {!l2?.isAvailable ? (
          <div className="p-4 flex items-start gap-2.5 text-xs text-[var(--wt-muted)]">
            <AlertCircle className="w-4 h-4 text-[var(--wt-warning)] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-[var(--wt-warning)]">
                Order Book Level-2 Belum Diimpor
              </div>
              <p className="mt-0.5">{l2?.explanation ?? 'Metrik OBI, OFI, Aggressive Buy Ratio, dan Bid-Ask Spread bernilai null karena kedalaman L2 tidak direkonstruksi secara palsu dari OHLCV.'}</p>
            </div>
          </div>
        ) : (
          <MetricStrip
            columns={4}
            items={[
              { label: 'Klasifikasi L2', value: l2.classification, subValue: 'Snapshot Terimpor', tone: (l2.obi ?? 0) >= 0.15 ? 'positive' : (l2.obi ?? 0) <= -0.15 ? 'negative' : 'neutral' },
              { label: 'Order Book Imbalance (OBI)', value: l2.obi !== null ? l2.obi.toFixed(3) : '—', subValue: 'Rentang -1.0 s.d. +1.0', tone: (l2.obi ?? 0) >= 0 ? 'positive' : 'negative' },
              { label: 'Order Flow Imbalance (OFI)', value: l2.ofi !== null ? l2.ofi.toLocaleString('id-ID') : '—', subValue: `Agg. Buy Ratio ${l2.aggressiveBuyRatio !== null ? (l2.aggressiveBuyRatio * 100).toFixed(1) + '%' : '—'}`, tone: 'neutral' },
              { label: 'Bid-Ask Spread', value: l2.spreadBps !== null ? `${l2.spreadBps.toFixed(1)} bps` : '—', subValue: 'Rata-rata snapshot', tone: 'neutral' },
            ]}
          />
        )}
      </Panel>

      {/* Manual CSV Importers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 min-w-0">
        <Panel className="overflow-hidden">
          <SectionHeader
            title="Impor CSV Broker Summary Riil"
            meta={['Kolom: date, broker_code, buy_value, sell_value, buy_volume, sell_volume']}
            actions={
              <button
                type="button"
                onClick={() => setBrokerCsv(SAMPLE_BROKER_CSV_FORMAT)}
                className="wt-btn-secondary !h-7 !px-2 text-[10.5px] whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span>Isi Contoh Format Uji</span>
              </button>
            }
          />
          <form onSubmit={handleBrokerSubmit} className="wt-panel-pad space-y-2.5 text-xs">
            <textarea
              rows={6}
              value={brokerCsv}
              onChange={(e) => setBrokerCsv(e.target.value)}
              placeholder={SAMPLE_BROKER_CSV_FORMAT}
              aria-label="CSV Broker Summary"
              className="wt-input w-full !h-auto py-2 font-mono text-[11px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10.5px] text-[var(--wt-muted)]">
                Data disimpan per workspace user &amp; emiten {symbol}.
              </span>
              <button
                type="submit"
                disabled={importingBroker || !brokerCsv.trim()}
                className="wt-btn-primary !h-8 whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{importingBroker ? 'Mengimpor...' : `Impor Broker ${symbol}`}</span>
              </button>
            </div>
          </form>
        </Panel>

        <Panel className="overflow-hidden">
          <SectionHeader
            title="Impor CSV Order Book Level-2"
            meta={['Kolom: bidVolume, askVolume, buyInitiatedVolume, sellInitiatedVolume, bidPrice, askPrice']}
            actions={
              <button
                type="button"
                onClick={() => setL2Csv(SAMPLE_L2_CSV_FORMAT)}
                className="wt-btn-secondary !h-7 !px-2 text-[10.5px] whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span>Isi Contoh Format Uji</span>
              </button>
            }
          />
          <form onSubmit={handleL2Submit} className="wt-panel-pad space-y-2.5 text-xs">
            <textarea
              rows={6}
              value={l2Csv}
              onChange={(e) => setL2Csv(e.target.value)}
              placeholder={SAMPLE_L2_CSV_FORMAT}
              aria-label="CSV Order Book L2"
              className="wt-input w-full !h-auto py-2 font-mono text-[11px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10.5px] text-[var(--wt-muted)]">
                {l2?.isAvailable ? (
                  <span className="inline-flex items-center gap-1 text-[#166534] dark:text-[#22C55E]">
                    <CheckCircle2 className="w-3 h-3" /> Feed L2 aktif untuk {symbol}
                  </span>
                ) : (
                  'Kosongkan jika tidak memakai snapshot L2 eksternal.'
                )}
              </span>
              <button
                type="submit"
                disabled={importingL2 || !l2Csv.trim()}
                className="wt-btn-primary !h-8 whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{importingL2 ? 'Mengimpor...' : `Impor L2 ${symbol}`}</span>
              </button>
            </div>
          </form>
        </Panel>
      </div>
    </div>
  );
}
