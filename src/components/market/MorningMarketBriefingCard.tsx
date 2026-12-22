import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sunrise, Bell, CalendarClock, TrendingUp, TrendingDown, ArrowUpRight } from 'lucide-react';
import { Panel, SectionHeader } from '../ui/TerminalPrimitives.tsx';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { fetchJson } from '../../lib/apiClient.ts';
import { formatCompactIDR, formatIDR, formatPct } from '../../lib/finance.ts';
import { buildIndonesianEconomicCalendar, formatIndonesianDateShort } from '../../lib/economicCalendar.ts';
import {
  evaluatePortfolioEconomicImpacts,
  evaluateUpcomingDividendAlerts,
  type DividendRowInput,
} from '../../lib/dividendAndMacroAlerts.ts';

export function MorningMarketBriefingCard() {
  const { overview, stocks, activePortfolio, settings, pushSystemNotification, notify } = useTerminal();
  const [dividends, setDividends] = useState<DividendRowInput[]>([]);

  useEffect(() => {
    let alive = true;
    fetchJson<{ dividends?: DividendRowInput[] }>('/api/market/dividends')
      .then((res) => {
        if (alive && Array.isArray(res.dividends)) {
          setDividends(res.dividends);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const ihsg = useMemo(
    () => overview?.indices.find((i) => i.symbol === '^JKSE') ?? overview?.indices[0] ?? null,
    [overview]
  );

  const breadth = useMemo(() => {
    let adv = 0;
    let dec = 0;
    let unch = 0;
    for (const s of stocks) {
      if (s.changePct > 0.01) adv++;
      else if (s.changePct < -0.01) dec++;
      else unch++;
    }
    return { adv, dec, unch };
  }, [stocks]);

  const refDate = overview?.freshness?.latestDate ?? undefined;

  const upcomingMacro = useMemo(() => {
    const events = buildIndonesianEconomicCalendar(refDate);
    const impacts = evaluatePortfolioEconomicImpacts(events, activePortfolio);
    const next = events.find((e) => e.status !== 'SUDAH_RILIS' && e.impactLevel === 'HIGH')
      ?? events.find((e) => e.status !== 'SUDAH_RILIS')
      ?? events[0];
    return next ? { event: next, impact: impacts[next.id] } : null;
  }, [refDate, activePortfolio]);

  const topDividendAlerts = useMemo(() => {
    if (dividends.length === 0) return [];
    const ranked = evaluateUpcomingDividendAlerts(dividends, activePortfolio, settings.dividendTaxPct, refDate);
    const urgent = ranked.filter((d) => d.urgency !== 'HISTORICAL' || d.inPortfolio);
    return (urgent.length > 0 ? urgent : ranked).slice(0, 3);
  }, [dividends, activePortfolio, settings.dividendTaxPct, refDate]);

  const handleSendMorningDigest = () => {
    const ihsgText = ihsg
      ? `IHSG ${ihsg.close.toLocaleString('id-ID', { maximumFractionDigits: 2 })} (${formatPct(ihsg.changePct)})`
      : 'Data IHSG terbaru siap dipantau';
    const breadthText = `Breadth: ${breadth.adv} naik / ${breadth.dec} turun`;
    const macroText = upcomingMacro
      ? ` · Katalis: ${upcomingMacro.event.title} (${formatIndonesianDateShort(upcomingMacro.event.date)})`
      : '';

    pushSystemNotification({
      category: 'MARKET',
      priority: 'HIGH',
      severity: (ihsg?.changePct ?? 0) >= 0 ? 'positive' : 'warning',
      title: 'Ringkasan Pasar Pagi WealthRio',
      message: `${ihsgText} · ${breadthText}${macroText}.`,
      actionRoute: '/market-opportunity',
    });

    if (topDividendAlerts.length > 0) {
      const firstDiv = topDividendAlerts[0];
      pushSystemNotification({
        category: 'DIVIDEND',
        priority: firstDiv.inPortfolio || firstDiv.urgency === 'CUM_URGENT' ? 'HIGH' : 'MEDIUM',
        severity: 'positive',
        symbol: firstDiv.symbol,
        title: `Peringatan Dividen ${firstDiv.symbol} (${firstDiv.urgencyLabel})`,
        message: `DPS ${formatIDR(firstDiv.dps)} · Cum-Date ${firstDiv.cumDate ?? '—'}${
          firstDiv.inPortfolio ? ` · Est. Neto ${formatCompactIDR(firstDiv.netAmountIdr)}` : ''
        }`,
        actionRoute: '/dividends',
      });
    }

    notify('success', 'Ringkasan pasar pagi dan peringatan dividen dikirim ke Pusat Notifikasi.');
  };

  const gainer = overview?.topGainers?.[0] ?? null;
  const loser = overview?.topLosers?.[0] ?? null;

  return (
    <Panel testId="morning-market-briefing">
      <SectionHeader
        title="Ringkasan Pasar Pagi & Peringatan Dividen"
        subtitle="Ikhtisar cepat pembukaan BEI: pergerakan IHSG, katalis makro terdekat, dan jadwal Cum-Date dividen prioritas."
        meta={[
          refDate ? `Acuan ${refDate}` : 'Data BEI Terkini',
          overview?.usdIdr
            ? `USD/IDR ${Math.round(overview.usdIdr.rate).toLocaleString('id-ID')}`
            : undefined,
        ].filter(Boolean) as string[]}
        actions={
          <button
            type="button"
            data-testid="morning-briefing-notify-btn"
            onClick={handleSendMorningDigest}
            className="wt-btn-secondary !h-7 !px-2.5 !text-[11px] whitespace-nowrap shrink-0"
          >
            <Bell className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
            <span>Kirim Ringkasan Pagi</span>
          </button>
        }
      />

      <div className="p-3.5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        {/* Column 1: IHSG & Market Breadth */}
        <div className="wt-bento-tile p-3 space-y-2 border border-[var(--wt-border)]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--wt-text)]">
            <Sunrise className="w-3.5 h-3.5 text-[var(--wt-warning)] shrink-0" />
            <span>Nadi Pasar BEI</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono tabular-nums text-base font-bold text-[var(--wt-text)]">
              {ihsg ? ihsg.close.toLocaleString('id-ID', { maximumFractionDigits: 2 }) : '—'}
            </span>
            <span
              className={`font-mono tabular-nums text-xs font-semibold ${
                (ihsg?.changePct ?? 0) >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
              }`}
            >
              {ihsg ? formatPct(ihsg.changePct) : '—'}
            </span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--wt-muted)]">
            <span className="text-[var(--wt-positive)] font-semibold">{breadth.adv}↑</span> ·{' '}
            <span className="text-[var(--wt-negative)] font-semibold">{breadth.dec}↓</span> · {breadth.unch}=
          </div>
          <div className="pt-1.5 border-t border-[var(--wt-border)]/70 flex items-center justify-between gap-2 text-[11px]">
            {gainer ? (
              <Link to={`/stocks/${gainer.symbol}`} className="inline-flex items-center gap-1 font-mono text-[var(--wt-positive)] hover:underline">
                <TrendingUp className="w-3 h-3" />
                {gainer.symbol} {formatPct(gainer.changePct)}
              </Link>
            ) : <span />}
            {loser ? (
              <Link to={`/stocks/${loser.symbol}`} className="inline-flex items-center gap-1 font-mono text-[var(--wt-negative)] hover:underline">
                <TrendingDown className="w-3 h-3" />
                {loser.symbol} {formatPct(loser.changePct)}
              </Link>
            ) : <span />}
          </div>
        </div>

        {/* Column 2: Next High-Impact Macro Catalyst */}
        <div className="wt-bento-tile p-3 space-y-2 border border-[var(--wt-border)]">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--wt-text)]">
            <span>Katalis Makro Terdekat</span>
            <Link to="/market-opportunity/markets" className="text-[var(--wt-blue)] hover:underline inline-flex items-center gap-0.5 font-medium">
              <span>Kalender</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          {upcomingMacro ? (
            <>
              <div className="font-semibold text-[var(--wt-text)] leading-snug line-clamp-2">
                {upcomingMacro.event.title}
              </div>
              <div className="text-[11px] text-[var(--wt-muted)] font-mono">
                {formatIndonesianDateShort(upcomingMacro.event.date)} · {upcomingMacro.event.timeWib} · {upcomingMacro.event.institution}
              </div>
              <div className="text-[11px] text-[var(--wt-muted)] pt-1 border-t border-[var(--wt-border)]/70">
                {upcomingMacro.impact && upcomingMacro.impact.affectedHoldings.length > 0 ? (
                  <>
                    Terdampak:{' '}
                    <span className="font-mono font-semibold text-[var(--wt-blue)]">
                      {upcomingMacro.impact.totalAffectedWeightPct}% portofolio
                    </span>{' '}
                    ({upcomingMacro.impact.affectedHoldings.slice(0, 3).map((h) => h.symbol).join(', ')})
                  </>
                ) : (
                  'Pantau dampak sektor perbankan, konsumsi & energi.'
                )}
              </div>
            </>
          ) : (
            <div className="text-[11px] text-[var(--wt-muted)]">Belum ada agenda makro aktif.</div>
          )}
        </div>

        {/* Column 3: Dividend Cum-Date Alerts */}
        <div className="wt-bento-tile p-3 space-y-2 border border-[var(--wt-border)]">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--wt-text)]">
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
              <span>Peringatan Dividen Otomatis</span>
            </span>
            <Link to="/dividends" className="text-[var(--wt-blue)] hover:underline inline-flex items-center gap-0.5 font-medium">
              <span>Semua</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          {topDividendAlerts.length === 0 ? (
            <div className="text-[11px] text-[var(--wt-muted)]">Memuat jadwal dividen BEI...</div>
          ) : (
            <div className="space-y-1.5">
              {topDividendAlerts.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0 truncate">
                    <Link to={`/stocks/${d.symbol}`} className="font-mono font-bold text-[var(--wt-blue)] hover:underline">
                      {d.symbol}
                    </Link>
                    <span className="text-[var(--wt-muted)] ml-1.5">
                      {d.urgencyLabel}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[var(--wt-positive)] shrink-0">
                    {d.inPortfolio ? formatCompactIDR(d.netAmountIdr) : `${(d.yieldPct ?? 0).toFixed(2)}%`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}
