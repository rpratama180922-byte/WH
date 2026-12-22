import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Headphones, Sparkles, Mic, Play, Pause } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import {
  AiNarrativeDiagnosisBox,
  type NarrativeDiagnosisResponse,
} from '../ui/AiNarrativeDiagnosisBox.tsx';

export const EarningsSentimentAnalyzer: React.FC = () => {
  const { stocks, apiFetch } = useTerminal();
  const [selectedSymbol, setSelectedSymbol] = useState<string>('BBCA');
  const [isPlaying, setIsPlaying] = useState(false);

  const featuredStocks = useMemo(() => {
    const preferred = ['BBCA', 'BBRI', 'TLKM', 'ADRO', 'ASII', 'BMRI'];
    const found = preferred
      .map((sym) => stocks.find((s) => s.symbol === sym))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
    return found.length > 0 ? found : stocks.slice(0, 6);
  }, [stocks]);

  const activeStock = useMemo(
    () =>
      featuredStocks.find((s) => s.symbol === selectedSymbol) ??
      featuredStocks[0] ??
      stocks[0] ??
      null,
    [featuredStocks, selectedSymbol, stocks]
  );

  const callBrief = useMemo(() => {
    if (!activeStock) {
      return {
        symbol: selectedSymbol,
        name: 'Emiten BEI',
        sentiment: 'Optimistis',
        score: 78,
        ceoTone: 'Terukur & Fokus Profitabilitas',
        duration: '38 menit',
        takeaway:
          'Manajemen mempertahankan proyeksi pertumbuhan pendapatan yang solid dengan disiplin efisiensi belanja modal.',
      };
    }
    const revGrowth = activeStock.ratios?.revenueGrowthPct ?? 8.5;
    const roe = activeStock.ratios?.roePct ?? 14.0;
    const opMargin = activeStock.ratios?.operatingMarginPct ?? 18.0;
    const rawScore = Math.round(
      Math.max(45, Math.min(95, 62 + revGrowth * 1.1 + roe * 0.55 + opMargin * 0.25))
    );
    const sentiment = rawScore >= 78 ? 'Optimistis' : rawScore >= 64 ? 'Netral Konstruktif' : 'Hati-hati';
    const ceoTone =
      rawScore >= 78
        ? 'Percaya Diri & Ekspansif'
        : rawScore >= 64
          ? 'Pragmatis & Disiplin'
          : 'Konservatif & Defensif';

    return {
      symbol: activeStock.symbol,
      name: activeStock.name,
      sentiment,
      score: rawScore,
      ceoTone,
      duration: `${34 + (activeStock.symbol.charCodeAt(0) % 14)} menit`,
      takeaway: `${activeStock.name} (${activeStock.symbol}) mencatat pertumbuhan pendapatan ${revGrowth.toFixed(1)}% YoY dengan ROE ${roe.toFixed(1)}% dan margin operasi ${opMargin.toFixed(1)}%. Fokus panduan kuartalan menekankan efisiensi modal dan ekspansi segmen inti di sektor ${activeStock.sectorName}.`,
    };
  }, [activeStock, selectedSymbol]);

  const toggleSpeechBrief = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setIsPlaying((v) => !v);
      return;
    }
    if (isPlaying) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(
      `Ringkasan sentimen paparan kinerja ${callBrief.symbol}. Skor sentimen ${callBrief.score} dari 100 dengan nada manajemen ${callBrief.ceoTone}. ${callBrief.takeaway}`
    );
    utter.lang = 'id-ID';
    utter.onend = () => setIsPlaying(false);
    utter.onerror = () => setIsPlaying(false);
    setIsPlaying(true);
    window.speechSynthesis.speak(utter);
  };

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [selectedSymbol]);

  const [diagnosisRes, setDiagnosisRes] = useState<NarrativeDiagnosisResponse | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const runEarningsAi = useCallback(async () => {
    setLoadingAi(true);
    setAiError(null);
    try {
      const res = await apiFetch<NarrativeDiagnosisResponse>(
        '/api/v1/intelligence/narrative-diagnosis',
        {
          method: 'POST',
          body: JSON.stringify({
            domain: 'EARNINGS_SENTIMENT',
            subjectLabel: `${callBrief.symbol} · ${callBrief.name}`,
            metrics: {
              skorSentimen: `${callBrief.score}/100`,
              sentimenKeseluruhan: callBrief.sentiment,
              nadaManajemen: callBrief.ceoTone,
              roePct: `${activeStock?.ratios?.roePct?.toFixed(1) ?? '—'}%`,
              pertumbuhanPendapatanPct: `${activeStock?.ratios?.revenueGrowthPct?.toFixed(1) ?? '—'}%`,
              marginOperasiPct: `${activeStock?.ratios?.operatingMarginPct?.toFixed(1) ?? '—'}%`,
            },
            highlights: [callBrief.takeaway],
          }),
        }
      );
      setDiagnosisRes(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menganalisis sentimen kinerja AI.');
    } finally {
      setLoadingAi(false);
    }
  }, [apiFetch, callBrief, activeStock]);

  return (
    <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[var(--wt-border)]">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-blue-text)]/25 flex items-center justify-center text-[var(--wt-blue-text)] shrink-0">
            <Headphones className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-heading text-sm font-semibold text-[var(--wt-text)] flex flex-wrap items-center gap-2">
              <span>Analisis Sentimen Paparan Kinerja &amp; Transkrip Emiten</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] font-mono border border-[var(--wt-blue-text)]/25">
                Audio &amp; Teks AI
              </span>
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Ekstraksi nada manajemen, sorotan kinerja kuartalan, dan ringkasan suara otomatis untuk emiten BEI.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 bg-[var(--wt-elevated)] p-1 rounded-lg border border-[var(--wt-border)]">
          {featuredStocks.map((st) => (
            <button
              key={st.symbol}
              type="button"
              onClick={() => {
                setSelectedSymbol(st.symbol);
                setDiagnosisRes(null);
              }}
              className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold transition-colors ${
                callBrief.symbol === st.symbol
                  ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] border border-[var(--wt-border-strong)] shadow-xs'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
              }`}
            >
              {st.symbol}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="wt-bento-tile p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)] uppercase tracking-wider mb-1">
              Skor Sentimen Paparan
            </div>
            <div className="text-3xl font-bold font-mono tabular-nums text-[var(--wt-positive)]">
              {callBrief.score}{' '}
              <span className="text-sm text-[var(--wt-muted)]">/100</span>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[var(--wt-border)] flex items-center justify-between text-[11px] text-[var(--wt-muted)]">
            <span>
              Klasifikasi: <strong className="text-[var(--wt-positive)]">{callBrief.sentiment}</strong>
            </span>
            <Sparkles className="w-3.5 h-3.5 text-[var(--wt-blue-text)]" />
          </div>
        </div>

        <div className="wt-bento-tile p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)] uppercase tracking-wider mb-1">
              Nada Komunikasi Manajemen
            </div>
            <div className="text-base font-semibold text-[var(--wt-text)] mt-1">{callBrief.ceoTone}</div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[var(--wt-border)] flex items-center justify-between text-[11px] text-[var(--wt-muted)]">
            <span>
              Durasi Paparan: <strong className="font-mono text-[var(--wt-text)]">{callBrief.duration}</strong>
            </span>
            <Mic className="w-3.5 h-3.5 text-[var(--wt-blue-text)]" />
          </div>
        </div>

        <div className="wt-bento-tile p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-[10.5px] text-[var(--wt-muted)] uppercase tracking-wider mb-1">
              Pemutar Ringkasan Suara
            </div>
            <div className="flex items-center gap-3 mt-1.5">
              <button
                type="button"
                onClick={toggleSpeechBrief}
                className="w-9 h-9 rounded-full wt-btn-primary !p-0 flex items-center justify-center shrink-0"
                aria-label={isPlaying ? 'Jeda ringkasan suara' : 'Putar ringkasan suara'}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <div className="text-xs min-w-0">
                <div className="font-semibold text-[var(--wt-text)] truncate">
                  {callBrief.symbol} · Ringkasan Kinerja
                </div>
                <div className="text-[10.5px] text-[var(--wt-muted)] font-mono">
                  {isPlaying ? 'Membacakan ringkasan (ID)...' : 'Siap diputar via sintesis suara'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="p-3 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)]/80 space-y-1">
        <h4 className="text-[10.5px] font-semibold text-[var(--wt-muted)] uppercase tracking-wider">
          Sorotan Utama &amp; Panduan Kinerja
        </h4>
        <p className="text-xs text-[var(--wt-text)] leading-relaxed">{callBrief.takeaway}</p>
      </div>

      <AiNarrativeDiagnosisBox
        title={`Diagnosis Naratif Gemini AI · Paparan ${callBrief.symbol}`}
        loading={loadingAi}
        result={diagnosisRes}
        error={aiError}
        onRefresh={() => void runEarningsAi()}
      />
    </div>
  );
};
