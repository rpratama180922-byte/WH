import { Router } from 'express';
import { eq, desc, asc, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  assets,
  sectors,
  industries,
  marketPrices,
  marketIndices,
  indexPrices,
  fxRates,
  companyProfiles,
  shareholders,
  financialPeriods,
  financialStatements,
  financialStatementItems,
  financialRatios,
  dividends,
  corporateActions,
  marketStatistics,
  dataProviders,
  dataSyncJobs,
  dataSyncLogs,
  dataQualityIssues,
} from '../../db/schema.ts';
import {
  ensureMarketMasterSeeded,
  ensureLivePricesFresh,
  ensureAssetFinancialsLive,
  getLatestPricesMap,
  DataSynchronizationService,
} from '../../services/marketData/syncService.ts';
import { DataValidationService } from '../../services/marketData/validation.ts';
import { yahooChartFetch } from '../../services/marketData/providers.ts';
import { computeSMA, computeRSI, computeMACD } from '../../lib/finance.ts';
import {
  buildIndonesianEconomicCalendar,
  enrichCalendarWithSectorPerformance,
} from '../../lib/economicCalendar.ts';
import { domainEventBus } from '../services/domainEventBus.ts';
import { getDatasetGovernanceMeta } from '../services/dataGovernance/governedDataService.ts';
import { marketAutoRefreshScheduler } from '../../services/marketData/autoRefreshScheduler.ts';
import { execPythonJsonScript } from '../services/pythonQuantRunner.ts';

export const marketRouter = Router();

const MARKET_CACHE_TTL_MS = 60_000;
let overviewCache: { data: Record<string, unknown>; expiresAt: number } | null = null;
let overviewInFlight: Promise<Record<string, unknown>> | null = null;
let stocksCache: { data: Record<string, unknown>; expiresAt: number } | null = null;
let stocksInFlight: Promise<Record<string, unknown>> | null = null;
const breadthCache = new Map<string, { data: Record<string, unknown>; expiresAt: number }>();

export function invalidateMarketResponseCache(): void {
  overviewCache = null;
  stocksCache = null;
  breadthCache.clear();
}

async function computeMarketOverviewPayload(): Promise<Record<string, unknown>> {
  await ensureLivePricesFresh();
  const { prices, latestDate } = await getLatestPricesMap();

    const idxRows = await db.select().from(marketIndices);
    const indicesSummary = [];
    let lastSyncedMs = 0;
    for (const idx of idxRows) {
      const bars = await db
        .select()
        .from(indexPrices)
        .where(eq(indexPrices.indexId, idx.id))
        .orderBy(desc(indexPrices.priceDate))
        .limit(60);
      const latest = bars[0];
      const prev = bars[1] ?? latest;
      if (latest?.fetchedAt) {
        const ms = new Date(latest.fetchedAt).getTime();
        if (ms > lastSyncedMs) lastSyncedMs = ms;
      }
      const close = latest ? Number(latest.close) : 0;
      const prevClose = prev ? Number(prev.close) : close;
      const change = close - prevClose;
      const changePct = prevClose > 0 ? (change / prevClose) * 100 : 0;
      indicesSummary.push({
        symbol: idx.symbol,
        name: idx.name,
        description: idx.description,
        close,
        prevClose,
        change,
        changePct,
        priceDate: latest?.priceDate ?? null,
        sourceProvider: latest?.sourceProvider ?? 'IDX_REFERENCE_BASELINE',
        sparkline: [...bars].reverse().map((b) => ({ date: b.priceDate, close: Number(b.close) })),
      });
    }

    const [latestFx] = await db
      .select()
      .from(fxRates)
      .where(eq(fxRates.baseCurrency, 'USD'))
      .orderBy(desc(fxRates.rateDate))
      .limit(1);

    const allAssets = await db.select().from(assets);
    const sectorRows = await db.select().from(sectors);
    const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));

    const movers = allAssets
      .map((a) => {
        const p = prices[a.symbol];
        if (!p) return null;
        const changePct = p.prevClose > 0 ? ((p.close - p.prevClose) / p.prevClose) * 100 : 0;
        const tradingValue = p.close * p.volume;
        return {
          symbol: a.symbol,
          name: a.name,
          sector: a.sectorId ? secMap.get(a.sectorId) ?? 'Lainnya' : 'Lainnya',
          close: p.close,
          prevClose: p.prevClose,
          changePct,
          volume: p.volume,
          tradingValue,
          priceDate: p.priceDate,
          sourceProvider: p.sourceProvider,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const topGainers = [...movers].sort((a, b) => b.changePct - a.changePct).slice(0, 5);
    const topLosers = [...movers].sort((a, b) => a.changePct - b.changePct).slice(0, 5);
    const mostActive = [...movers].sort((a, b) => b.tradingValue - a.tradingValue).slice(0, 5);

    const staleness = DataValidationService.checkStaleness(latestDate);
    const governance = await getDatasetGovernanceMeta('DS_MARKET_INDICES').catch(() => null);

    return {
      indices: indicesSummary,
      usdIdr: latestFx
        ? { rate: Number(latestFx.rate), date: latestFx.rateDate, sourceProvider: latestFx.sourceProvider }
        : null,
      topGainers,
      topLosers,
      mostActive,
      freshness: {
        latestDate,
        isStale: staleness.isStale,
        daysOld: staleness.daysOld,
        lastSyncedAt: lastSyncedMs > 0 ? new Date(lastSyncedMs).toISOString() : null,
      },
      ...(governance ? { governance } : {}),
    };
}

async function getCachedMarketOverview(): Promise<Record<string, unknown>> {
  const now = Date.now();
  if (overviewCache && now < overviewCache.expiresAt) {
    return overviewCache.data;
  }
  if (!overviewInFlight) {
    overviewInFlight = computeMarketOverviewPayload()
      .then((data) => {
        overviewCache = { data, expiresAt: Date.now() + MARKET_CACHE_TTL_MS };
        return data;
      })
      .finally(() => {
        overviewInFlight = null;
      });
  }
  return overviewInFlight;
}

marketRouter.get('/overview', async (_req, res) => {
  try {
    const payload = await getCachedMarketOverview();
    res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=45');
    res.json(payload);
  } catch (error) {
    console.error('Error in GET /api/market/overview:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat ringkasan pasar BEI.' });
  }
});

marketRouter.get('/indices/:symbol/history', async (req, res) => {
  try {
    await ensureLivePricesFresh();
    const symbol = decodeURIComponent(req.params.symbol);
    const [idx] = await db.select().from(marketIndices).where(eq(marketIndices.symbol, symbol)).limit(1);
    if (!idx) {
      return res.status(404).json({ error: 'NOT_FOUND', message: `Indeks ${symbol} tidak ditemukan.` });
    }
    const bars = await db
      .select()
      .from(indexPrices)
      .where(eq(indexPrices.indexId, idx.id))
      .orderBy(asc(indexPrices.priceDate));

    res.json({
      index: idx,
      bars: bars.map((b) => ({
        date: b.priceDate,
        open: Number(b.open),
        high: Number(b.high),
        low: Number(b.low),
        close: Number(b.close),
        volume: Number(b.volume),
        sourceProvider: b.sourceProvider,
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/market/indices/:symbol/history:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat histori indeks.' });
  }
});

/**
 * Market breadth history aggregated server-side over the existing
 * market_prices table (top liquid universe by latest trading value).
 * Returns daily advancers/decliners, cumulative A/D, % above SMA50/200,
 * and per-sector cumulative relative series for quadrant trails.
 * All values are DERIVED from reported closes; methodology is disclosed
 * in the payload. Cached 120s.
 */
marketRouter.get('/breadth-history', async (req, res) => {
  try {
    const days = Math.min(500, Math.max(30, Number(req.query.days ?? 250) || 250));
    const universe = Math.min(400, Math.max(50, Number(req.query.universe ?? 250) || 250));
    const cacheKey = `${days}:${universe}`;
    const cached = breadthCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=120');
      return res.json(cached.data);
    }
    await ensureLivePricesFresh();

    const latestProbe = await db
      .select({ assetId: marketPrices.assetId, tradingValue: marketPrices.tradingValue, priceDate: marketPrices.priceDate })
      .from(marketPrices)
      .orderBy(desc(marketPrices.priceDate), desc(marketPrices.tradingValue))
      .limit(universe * 3);
    if (!latestProbe.length) {
      return res.json({ generatedAt: new Date().toISOString(), days, universe: { requested: universe, symbolsUsed: 0 }, dates: [], breadth: [], sectors: [], provenance: { source: 'market_prices', method: 'EMPTY', latestDate: null, staleDays: null } });
    }
    const normDate = (v: unknown) => String(v ?? '').slice(0, 10);
    const latestDate = normDate(latestProbe[0].priceDate);
    const topIds = latestProbe
      .filter((r) => normDate(r.priceDate) === latestDate)
      .slice(0, universe)
      .map((r) => r.assetId);
    if (!topIds.length) {
      return res.json({ generatedAt: new Date().toISOString(), days, universe: { requested: universe, symbolsUsed: 0 }, dates: [], breadth: [], sectors: [], provenance: { source: 'market_prices', method: 'EMPTY', latestDate, staleDays: null } });
    }

    const [bars, assetRows, sectorRows] = await Promise.all([
      db.select({ assetId: marketPrices.assetId, priceDate: marketPrices.priceDate, close: marketPrices.close, tradingValue: marketPrices.tradingValue, volume: marketPrices.volume })
        .from(marketPrices)
        .where(inArray(marketPrices.assetId, topIds))
        .orderBy(asc(marketPrices.priceDate)),
      db.select({ id: assets.id, symbol: assets.symbol, sectorId: assets.sectorId, sharesOutstanding: assets.sharesOutstanding }).from(assets).where(inArray(assets.id, topIds)),
      db.select().from(sectors),
    ]);
    const sectorNameById = new Map(sectorRows.map((s) => [s.id, s.nameId ?? s.name]));
    const sectorByAsset = new Map(assetRows.map((a) => [a.id, a.sectorId ? (sectorNameById.get(a.sectorId) ?? 'Lainnya') : 'Lainnya']));
    const sharesByAsset = new Map(assetRows.map((a) => [a.id, a.sharesOutstanding ? Number(a.sharesOutstanding) : null]));

    const dateId = new Map<string, number>();
    const allDates: string[] = [];
    const closesByAsset = new Map<string, Map<string, number>>();
    const tvByAsset = new Map<string, Map<string, number>>();
    const volByAsset = new Map<string, Map<string, number>>();
    for (const b of bars) {
      const d = normDate(b.priceDate);
      if (!dateId.has(d)) { dateId.set(d, allDates.length); allDates.push(d); }
      if (!closesByAsset.has(b.assetId)) { closesByAsset.set(b.assetId, new Map()); tvByAsset.set(b.assetId, new Map()); volByAsset.set(b.assetId, new Map()); }
      closesByAsset.get(b.assetId)!.set(d, Number(b.close));
      tvByAsset.get(b.assetId)!.set(d, Number(b.tradingValue ?? 0));
      volByAsset.get(b.assetId)!.set(d, Number(b.volume ?? 0));
    }
    allDates.sort();
    const dateIdx = new Map(allDates.map((d, i) => [d, i]));

    // Per-symbol aligned closes + prefix sums for SMA.
    const aligned = new Map<string, Array<number | null>>();
    const alignedTv = new Map<string, Array<number | null>>();
    const alignedVol = new Map<string, Array<number | null>>();
    const alignMap = (byAsset: Map<string, Map<string, number>>, target: Map<string, Array<number | null>>) => {
      for (const [assetId, byDate] of byAsset.entries()) {
        const arr: Array<number | null> = new Array(allDates.length).fill(null);
        for (const [d, c] of byDate.entries()) {
          const i = dateIdx.get(d);
          if (i != null) arr[i] = c;
        }
        target.set(assetId, arr);
      }
    };
    alignMap(closesByAsset, aligned);
    alignMap(tvByAsset, alignedTv);
    alignMap(volByAsset, alignedVol);

    const full: Array<{ date: string; adv: number; dec: number; unchanged: number; participating: number; cumAd: number; pctAboveSma50: number | null; pctAboveSma200: number | null }> = [];
    let cumAd = 0;
    const sectorCum = new Map<string, number>();
    const sectorSeriesAll = new Map<string, Array<{ date: string; value: number }>>();
    for (let t = 0; t < allDates.length; t++) {
      let adv = 0; let dec = 0; let unchanged = 0;
      let above50 = 0; let n50 = 0; let above200 = 0; let n200 = 0;
      const sectorRetSum = new Map<string, number>();
      const sectorRetCount = new Map<string, number>();
      for (const [assetId, arr] of aligned.entries()) {
        const cur = arr[t];
        if (cur == null) continue;
        const prevClose = t > 0 ? arr[t - 1] : null;
        if (prevClose != null) {
          if (cur > prevClose) adv++; else if (cur < prevClose) dec++; else unchanged++;
          const sector = sectorByAsset.get(assetId) ?? 'Lainnya';
          sectorRetSum.set(sector, (sectorRetSum.get(sector) ?? 0) + ((cur - prevClose) / Math.abs(prevClose)) * 100);
          sectorRetCount.set(sector, (sectorRetCount.get(sector) ?? 0) + 1);
        }
        // SMA windows with prefix sums computed on the fly per symbol is O(n·w);
        // universe ≤400 and dates ≤~1300 → acceptable, cached 120s.
        if (t >= 49) {
          let sum = 0; let ok = true;
          for (let k = t - 49; k <= t; k++) { const v = arr[k]; if (v == null) { ok = false; break; } sum += v; }
          if (ok) { n50++; if (cur > sum / 50) above50++; }
        }
        if (t >= 199) {
          let sum = 0; let ok = true;
          for (let k = t - 199; k <= t; k++) { const v = arr[k]; if (v == null) { ok = false; break; } sum += v; }
          if (ok) { n200++; if (cur > sum / 200) above200++; }
        }
      }
      cumAd += adv - dec;
      full.push({
        date: allDates[t],
        adv, dec, unchanged,
        participating: adv + dec + unchanged,
        cumAd,
        pctAboveSma50: n50 ? Math.round((above50 / n50) * 1000) / 10 : null,
        pctAboveSma200: n200 ? Math.round((above200 / n200) * 1000) / 10 : null,
      });
      for (const [sector, sum] of sectorRetSum.entries()) {
        const count = sectorRetCount.get(sector) ?? 0;
        if (!count) continue;
        const prevCum = sectorCum.get(sector) ?? 100;
        const nextCum = prevCum * (1 + (sum / count) / 100);
        sectorCum.set(sector, nextCum);
        if (!sectorSeriesAll.has(sector)) sectorSeriesAll.set(sector, []);
        sectorSeriesAll.get(sector)!.push({ date: allDates[t], value: Math.round(nextCum * 100) / 100 });
      }
    }

    const outDates = allDates.slice(-days);
    const startIdx = allDates.length - outDates.length;
    const breadth = full.slice(startIdx);
    const sectorsOut = [...sectorSeriesAll.entries()].map(([sector, points]) => {
      const sliced = points.slice(startIdx);
      const base = sliced[0]?.value ?? 100;
      const sampled = sliced.filter((_, i) => i % 5 === 0 || i === sliced.length - 1).map((p) => ({
        date: p.date,
        value: Math.round((p.value / base) * 1000) / 10,
      }));
      return { sector, cum: sampled, latestCum: sampled[sampled.length - 1]?.value ?? null };
    });
    const staleDays = Math.max(0, Math.floor((Date.now() - new Date(latestDate).getTime()) / 86_400_000));

    // Liquidity history (sampled): sector trading-value share + turnover per sampled date.
    const sampledIdx: number[] = [];
    for (let i = startIdx; i < allDates.length; i += 5) sampledIdx.push(i);
    if (sampledIdx[sampledIdx.length - 1] !== allDates.length - 1) sampledIdx.push(allDates.length - 1);
    const sectorLiquidityMap = new Map<string, Array<{ date: string; tvSharePct: number; turnoverPct: number | null; tradingValue: number }>>();
    const totalTradingValueSeries: Array<{ date: string; value: number }> = [];
    for (const t of sampledIdx) {
      let totalTv = 0;
      const perSector = new Map<string, { tv: number; vol: number; shares: number }>();
      for (const [assetId, tvArr] of alignedTv.entries()) {
        const tv = tvArr[t] ?? 0;
        if (!tv) continue;
        totalTv += tv;
        const sector = sectorByAsset.get(assetId) ?? 'Lainnya';
        const cur = perSector.get(sector) ?? { tv: 0, vol: 0, shares: 0 };
        cur.tv += tv;
        cur.vol += alignedVol.get(assetId)?.[t] ?? 0;
        const sh = sharesByAsset.get(assetId);
        if (sh && sh > 0) cur.shares += sh;
        perSector.set(sector, cur);
      }
      totalTradingValueSeries.push({ date: allDates[t], value: Math.round(totalTv) });
      for (const [sector, agg] of perSector.entries()) {
        if (!sectorLiquidityMap.has(sector)) sectorLiquidityMap.set(sector, []);
        sectorLiquidityMap.get(sector)!.push({
          date: allDates[t],
          tvSharePct: totalTv > 0 ? Math.round((agg.tv / totalTv) * 10000) / 100 : 0,
          turnoverPct: agg.shares > 0 ? Math.round((agg.vol / agg.shares) * 10000) / 100 : null,
          tradingValue: Math.round(agg.tv),
        });
      }
    }
    const sectorLiquidity = [...sectorLiquidityMap.entries()].map(([sector, points]) => ({ sector, points }));

    const payload = {
      generatedAt: new Date().toISOString(),
      days,
      universe: { requested: universe, symbolsUsed: topIds.length },
      dates: outDates,
      breadth,
      sectors: sectorsOut,
      sectorLiquidity,
      totalTradingValueSeries,
      provenance: {
        source: 'market_prices (agregasi server atas close tercatat)',
        method: 'A/D terjadwal dari close harian saham likuid teratas; %above SMA dari rolling mean close inklusif hari berjalan; cumulative A/D dari tanggal pertama tersedia. Segmentasi sektor memakai membership saat ini (bukan point-in-time). Likuiditas: trading value tercatat per sesi (disampel tiap 5 sesi) — proksi aktivitas: bukan ADV multi-sesi terkonfirmasi dan bukan aliran modal.',
        latestDate,
        staleDays,
      },
    };
    breadthCache.set(cacheKey, { data: payload as unknown as Record<string, unknown>, expiresAt: Date.now() + 120_000 });
    res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=120');
    res.json(payload);
  } catch (error) {
    console.error('Error in GET /api/market/breadth-history:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menghitung histori breadth pasar.' });
  }
});

async function computeMarketStocksPayload(): Promise<Record<string, unknown>> {
    await ensureLivePricesFresh();
    const { prices, latestDate } = await getLatestPricesMap();
    const assetRows = await db.select().from(assets).orderBy(asc(assets.symbol));
    const sectorRows = await db.select().from(sectors);
    const industryRows = await db.select().from(industries);
    const secMap = new Map(sectorRows.map((s) => [s.id, s]));
    const indMap = new Map(industryRows.map((i) => [i.id, i]));

    // Latest FY period per asset (handles stocks with differing latest published annual year)
    const periods = await db.select().from(financialPeriods).orderBy(desc(financialPeriods.fiscalYear));
    const periodYearMap = new Map(periods.map((p) => [p.id, p.fiscalYear]));

    const allRatiosRows = await db.select().from(financialRatios);
    const ratioMap = new Map<string, (typeof allRatiosRows)[number]>();
    for (const r of allRatiosRows) {
      const yr = periodYearMap.get(r.periodId) ?? 0;
      const cur = ratioMap.get(r.assetId);
      const curYr = cur ? (periodYearMap.get(cur.periodId) ?? 0) : -1;
      if (!cur || yr >= curYr) {
        ratioMap.set(r.assetId, r);
      }
    }

    const statsRows = await db.select().from(marketStatistics).orderBy(asc(marketStatistics.statDate));
    const statMap = new Map(statsRows.map((s) => [s.assetId, s]));

    // Latest annual DPS per asset for live dividend yield calculation
    const allDivRows = await db.select().from(dividends).orderBy(desc(dividends.fiscalYear));
    const latestDpsByAsset = new Map<string, { year: number; totalDps: number }>();
    for (const d of allDivRows) {
      const existing = latestDpsByAsset.get(d.assetId);
      if (!existing) {
        latestDpsByAsset.set(d.assetId, { year: d.fiscalYear, totalDps: Number(d.dps) });
      } else if (d.fiscalYear === existing.year) {
        existing.totalDps += Number(d.dps);
      }
    }

    // Compute technical screener signals & empirical 1Y Beta vs IHSG from trading bars
    const [ihsgIdx] = await db
      .select()
      .from(marketIndices)
      .where(eq(marketIndices.symbol, '^JKSE'))
      .limit(1);

    const ihsgRetByDate = new Map<string, number>();
    if (ihsgIdx) {
      const ihsgBars = await db
        .select({ priceDate: indexPrices.priceDate, close: indexPrices.close })
        .from(indexPrices)
        .where(eq(indexPrices.indexId, ihsgIdx.id))
        .orderBy(asc(indexPrices.priceDate));
      for (let i = 1; i < ihsgBars.length; i++) {
        const c0 = Number(ihsgBars[i - 1].close);
        const c1 = Number(ihsgBars[i].close);
        if (c0 > 0 && c1 > 0) {
          ihsgRetByDate.set(ihsgBars[i].priceDate, c1 / c0 - 1);
        }
      }
    }

    const priceHistRows = await db
      .select({
        assetId: marketPrices.assetId,
        priceDate: marketPrices.priceDate,
        close: marketPrices.close,
        volume: marketPrices.volume,
      })
      .from(marketPrices);

    const groupedBars = new Map<string, Array<{ d: string; c: number; v: number }>>();
    for (const r of priceHistRows) {
      let arr = groupedBars.get(r.assetId);
      if (!arr) {
        arr = [];
        groupedBars.set(r.assetId, arr);
      }
      arr.push({ d: r.priceDate, c: Number(r.close), v: Number(r.volume) });
    }

    const closesByAsset = new Map<string, number[]>();
    const datesByAsset = new Map<string, string[]>();
    const volsByAsset = new Map<string, number[]>();
    for (const [assetId, arr] of groupedBars.entries()) {
      let sorted = true;
      for (let i = 1; i < arr.length; i++) {
        if (arr[i].d < arr[i - 1].d) {
          sorted = false;
          break;
        }
      }
      if (!sorted) arr.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
      const cArr = new Array<number>(arr.length);
      const dArr = new Array<string>(arr.length);
      const vArr = new Array<number>(arr.length);
      for (let i = 0; i < arr.length; i++) {
        cArr[i] = arr[i].c;
        dArr[i] = arr[i].d;
        vArr[i] = arr[i].v;
      }
      closesByAsset.set(assetId, cArr);
      datesByAsset.set(assetId, dArr);
      volsByAsset.set(assetId, vArr);
    }

    const computeEmpiricalBeta1y = (dates: string[], closes: number[]): number | null => {
      if (dates.length < 25 || ihsgRetByDate.size < 25) return null;
      const start = Math.max(1, dates.length - 252);
      const pairs: Array<[number, number]> = [];
      for (let i = start; i < dates.length; i++) {
        const c0 = closes[i - 1];
        const c1 = closes[i];
        const bRet = ihsgRetByDate.get(dates[i]);
        if (c0 > 0 && c1 > 0 && bRet !== undefined) {
          pairs.push([c1 / c0 - 1, bRet]);
        }
      }
      if (pairs.length < 20) return null;
      const n = pairs.length;
      const meanS = pairs.reduce((s, p) => s + p[0], 0) / n;
      const meanB = pairs.reduce((s, p) => s + p[1], 0) / n;
      let cov = 0;
      let varB = 0;
      for (const [rs, rb] of pairs) {
        const ds = rs - meanS;
        const db = rb - meanB;
        cov += ds * db;
        varB += db * db;
      }
      if (varB <= 1e-12) return null;
      return Number((cov / varB).toFixed(2));
    };

    const stocks = assetRows.map((a) => {
      const p = prices[a.symbol];
      const sec = a.sectorId ? secMap.get(a.sectorId) : null;
      const ind = a.industryId ? indMap.get(a.industryId) : null;
      const rat = ratioMap.get(a.id);
      const stat = statMap.get(a.id);
      const closes = closesByAsset.get(a.id) ?? [];
      const dates = datesByAsset.get(a.id) ?? [];
      const vols = volsByAsset.get(a.id) ?? [];

      const sma20Arr = computeSMA(closes, 20);
      const sma50Arr = computeSMA(closes, 50);
      const sma200Arr = computeSMA(closes, 200);
      const rsiArr = computeRSI(closes, 14);
      const macdRes = computeMACD(closes, 12, 26, 9);

      const lastIdx = closes.length - 1;
      const sma20 = lastIdx >= 0 ? sma20Arr[lastIdx] : null;
      const sma50 = lastIdx >= 0 ? sma50Arr[lastIdx] : null;
      const sma200 = lastIdx >= 0 ? sma200Arr[lastIdx] : null;
      const rsi14 = lastIdx >= 0 ? rsiArr[lastIdx] : null;
      const macdVal = lastIdx >= 0 ? macdRes.macd[lastIdx] : null;
      const macdSig = lastIdx >= 0 ? macdRes.signal[lastIdx] : null;

      const avgVol20 = vols.length >= 20 ? vols.slice(-20).reduce((s, v) => s + v, 0) / 20 : null;
      const latestVol = p?.volume ?? 0;
      const volumeBreakout = avgVol20 !== null && avgVol20 > 0 ? latestVol > avgVol20 * 1.4 : false;
      const mom20Pct = closes.length >= 21 ? ((closes[lastIdx] / closes[lastIdx - 20]) - 1) * 100 : null;

      const close = p?.close ?? 0;
      const prevClose = p?.prevClose ?? close;
      const changePct = prevClose > 0 ? ((close - prevClose) / prevClose) * 100 : 0;
      const shares = a.sharesOutstanding ? Number(a.sharesOutstanding) : 0;
      const marketCap = close > 0 && shares > 0 ? close * shares : stat?.marketCap ? Number(stat.marketCap) : null;

      // Recalculate live valuation multiples when live price diverges from baseline
      const eps = rat?.eps ? Number(rat.eps) : null;
      const bvps = rat?.bvps ? Number(rat.bvps) : null;
      const per = eps && eps > 0 && close > 0 ? close / eps : rat?.per ? Number(rat.per) : null;
      const pbv = bvps && bvps > 0 && close > 0 ? close / bvps : rat?.pbv ? Number(rat.pbv) : null;
      const latestDps = latestDpsByAsset.get(a.id)?.totalDps ?? null;
      const liveDivYieldPct =
        latestDps !== null && latestDps > 0 && close > 0
          ? Number(((latestDps / close) * 100).toFixed(4))
          : rat?.dividendYieldPct
            ? Number(rat.dividendYieldPct)
            : null;
      const high52wLive =
        stat?.high52w !== undefined && stat?.high52w !== null
          ? Math.max(Number(stat.high52w), close)
          : close > 0
            ? close
            : null;
      const low52wLive =
        stat?.low52w !== undefined && stat?.low52w !== null
          ? close > 0
            ? Math.min(Number(stat.low52w), close)
            : Number(stat.low52w)
          : close > 0
            ? close
            : null;

      return {
        id: a.id,
        symbol: a.symbol,
        yahooSymbol: a.yahooSymbol,
        name: a.name,
        board: a.board,
        listingDate: a.listingDate,
        listingStatus: a.listingStatus,
        isSyariah: a.isSyariah,
        indicesMembership: a.indicesMembership ?? [],
        sectorCode: sec?.code ?? 'OTHER',
        sectorName: sec?.nameId ?? 'Lainnya',
        industryName: ind?.nameId ?? 'Lainnya',
        sharesOutstanding: shares,
        close,
        prevClose,
        changePct,
        volume: latestVol,
        tradingValue: close * latestVol,
        marketCap,
        priceDate: p?.priceDate ?? null,
        sourceProvider: p?.sourceProvider ?? 'IDX_REFERENCE_BASELINE',
        high52w: high52wLive,
        low52w: low52wLive,
        beta1y: stat?.beta1y ? Number(stat.beta1y) : computeEmpiricalBeta1y(dates, closes),
        ratios: rat
          ? {
              asOfDate: rat.asOfDate,
              per,
              pbv,
              peg: rat.peg ? Number(rat.peg) : null,
              evEbitda: rat.evEbitda ? Number(rat.evEbitda) : null,
              roePct: rat.roePct ? Number(rat.roePct) : null,
              roaPct: rat.roaPct ? Number(rat.roaPct) : null,
              roicPct: rat.roicPct ? Number(rat.roicPct) : null,
              der: rat.der ? Number(rat.der) : null,
              currentRatio: rat.currentRatio ? Number(rat.currentRatio) : null,
              grossMarginPct: rat.grossMarginPct ? Number(rat.grossMarginPct) : null,
              operatingMarginPct: rat.operatingMarginPct ? Number(rat.operatingMarginPct) : null,
              netMarginPct: rat.netMarginPct ? Number(rat.netMarginPct) : null,
              revenueGrowthPct: rat.revenueGrowthPct ? Number(rat.revenueGrowthPct) : null,
              epsGrowthPct: rat.epsGrowthPct ? Number(rat.epsGrowthPct) : null,
              netIncomeGrowthPct: rat.netIncomeGrowthPct ? Number(rat.netIncomeGrowthPct) : null,
              dividendYieldPct: liveDivYieldPct,
              payoutRatioPct: rat.payoutRatioPct ? Number(rat.payoutRatioPct) : null,
              eps,
              bvps,
              freeCashFlow: rat.freeCashFlow ? Number(rat.freeCashFlow) : null,
            }
          : null,
        technicals: {
          rsi14,
          sma20,
          sma50,
          sma200,
          macd: macdVal,
          macdSignal: macdSig,
          goldenCross: sma50 !== null && sma200 !== null ? sma50 > sma200 : false,
          deathCross: sma50 !== null && sma200 !== null ? sma50 < sma200 : false,
          volumeBreakout,
          momentum20dPct: mom20Pct,
        },
      };
    });

    const latestFetchedMs = Object.values(prices).reduce((maxMs, item) => {
      const ms = item.fetchedAt ? new Date(item.fetchedAt).getTime() : 0;
      return ms > maxMs ? ms : maxMs;
    }, 0);

    return {
      stocks,
      latestDate,
      freshness: {
        ...DataValidationService.checkStaleness(latestDate),
        lastSyncedAt: latestFetchedMs > 0 ? new Date(latestFetchedMs).toISOString() : null,
      },
    };
}

export async function getCachedMarketStocks(): Promise<Record<string, unknown>> {
  const now = Date.now();
  if (stocksCache && now < stocksCache.expiresAt) {
    return stocksCache.data;
  }
  if (!stocksInFlight) {
    stocksInFlight = computeMarketStocksPayload()
      .then((data) => {
        stocksCache = { data, expiresAt: Date.now() + MARKET_CACHE_TTL_MS };
        return data;
      })
      .finally(() => {
        stocksInFlight = null;
      });
  }
  return stocksInFlight;
}

export async function warmMarketResponseCache(): Promise<void> {
  await Promise.all([getCachedMarketOverview(), getCachedMarketStocks()]);
}

marketRouter.get('/stocks', async (_req, res) => {
  try {
    const payload = await getCachedMarketStocks();
    res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=45');
    res.json(payload);
  } catch (error) {
    console.error('Error in GET /api/market/stocks:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat daftar saham BEI.' });
  }
});

marketRouter.get('/stocks/:symbol', async (req, res) => {
  try {
    await ensureLivePricesFresh();
    const symbol = req.params.symbol.toUpperCase().replace(/\.JK$/i, '');
    const [asset] = await db.select().from(assets).where(eq(assets.symbol, symbol)).limit(1);
    if (!asset) {
      return res.status(404).json({ error: 'NOT_FOUND', message: `Emiten ${symbol} tidak ditemukan di katalog BEI.` });
    }
    await ensureAssetFinancialsLive(asset.symbol);

    const [sector] = asset.sectorId
      ? await db.select().from(sectors).where(eq(sectors.id, asset.sectorId)).limit(1)
      : [null];
    const [industry] = asset.industryId
      ? await db.select().from(industries).where(eq(industries.id, asset.industryId)).limit(1)
      : [null];
    const [profile] = await db.select().from(companyProfiles).where(eq(companyProfiles.assetId, asset.id)).limit(1);
    const shareholderRows = await db.select().from(shareholders).where(eq(shareholders.assetId, asset.id));

    const periods = await db.select().from(financialPeriods).orderBy(asc(financialPeriods.fiscalYear));
    const periodMap = new Map(periods.map((p) => [p.id, p]));

    const stmts = await db.select().from(financialStatements).where(eq(financialStatements.assetId, asset.id));
    const stmtIds = stmts.map((s) => s.id);
    const items = stmtIds.length
      ? await db.select().from(financialStatementItems).where(inArray(financialStatementItems.statementId, stmtIds))
      : [];

    const itemsByStmt = new Map<string, typeof items>();
    for (const it of items) {
      const arr = itemsByStmt.get(it.statementId) ?? [];
      arr.push(it);
      itemsByStmt.set(it.statementId, arr);
    }

    const statementsFormatted = stmts.map((s) => {
      const p = periodMap.get(s.periodId);
      return {
        id: s.id,
        statementType: s.statementType,
        fiscalYear: p?.fiscalYear ?? 0,
        periodLabel: p?.label ?? '',
        periodEndDate: p?.periodEndDate ?? '',
        publicationDate: s.publicationDate,
        sourceProvider: s.sourceProvider,
        isAudited: s.isAudited,
        items: (itemsByStmt.get(s.id) ?? [])
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map((it) => ({
            lineCode: it.lineCode,
            lineName: it.lineName,
            amount: Number(it.amount),
          })),
      };
    });

    const ratiosRows = await db.select().from(financialRatios).where(eq(financialRatios.assetId, asset.id));
    const ratiosFormatted = ratiosRows
      .map((r) => ({
        fiscalYear: periodMap.get(r.periodId)?.fiscalYear ?? 0,
        periodLabel: periodMap.get(r.periodId)?.label ?? '',
        asOfDate: r.asOfDate,
        per: r.per ? Number(r.per) : null,
        pbv: r.pbv ? Number(r.pbv) : null,
        evEbitda: r.evEbitda ? Number(r.evEbitda) : null,
        roePct: r.roePct ? Number(r.roePct) : null,
        roaPct: r.roaPct ? Number(r.roaPct) : null,
        roicPct: r.roicPct ? Number(r.roicPct) : null,
        der: r.der ? Number(r.der) : null,
        currentRatio: r.currentRatio ? Number(r.currentRatio) : null,
        grossMarginPct: r.grossMarginPct ? Number(r.grossMarginPct) : null,
        operatingMarginPct: r.operatingMarginPct ? Number(r.operatingMarginPct) : null,
        netMarginPct: r.netMarginPct ? Number(r.netMarginPct) : null,
        revenueGrowthPct: r.revenueGrowthPct ? Number(r.revenueGrowthPct) : null,
        netIncomeGrowthPct: r.netIncomeGrowthPct ? Number(r.netIncomeGrowthPct) : null,
        dividendYieldPct: r.dividendYieldPct ? Number(r.dividendYieldPct) : null,
        payoutRatioPct: r.payoutRatioPct ? Number(r.payoutRatioPct) : null,
        eps: r.eps ? Number(r.eps) : null,
        bvps: r.bvps ? Number(r.bvps) : null,
        freeCashFlow: r.freeCashFlow ? Number(r.freeCashFlow) : null,
        sourceProvider: r.sourceProvider,
      }))
      .sort((a, b) => a.fiscalYear - b.fiscalYear);

    const divRows = await db
      .select()
      .from(dividends)
      .where(eq(dividends.assetId, asset.id))
      .orderBy(desc(dividends.exDate));

    const caRows = await db
      .select()
      .from(corporateActions)
      .where(eq(corporateActions.assetId, asset.id))
      .orderBy(desc(corporateActions.effectiveDate));

    const priceRows = await db
      .select()
      .from(marketPrices)
      .where(eq(marketPrices.assetId, asset.id))
      .orderBy(asc(marketPrices.priceDate));

    const [stat] = await db
      .select()
      .from(marketStatistics)
      .where(eq(marketStatistics.assetId, asset.id))
      .orderBy(desc(marketStatistics.statDate))
      .limit(1);

    const latestPriceRow = priceRows[priceRows.length - 1];
    const liveClose = latestPriceRow ? Number(latestPriceRow.close) : 0;
    const latestDivYear = divRows.length > 0 ? divRows[0].fiscalYear : null;
    const latestYearDps =
      latestDivYear !== null
        ? divRows.filter((d) => d.fiscalYear === latestDivYear).reduce((sum, d) => sum + Number(d.dps), 0)
        : 0;

    if (ratiosFormatted.length > 0 && liveClose > 0) {
      const latestRatio = ratiosFormatted[ratiosFormatted.length - 1];
      if (latestRatio.eps && latestRatio.eps > 0) {
        latestRatio.per = Number((liveClose / latestRatio.eps).toFixed(4));
      }
      if (latestRatio.bvps && latestRatio.bvps > 0) {
        latestRatio.pbv = Number((liveClose / latestRatio.bvps).toFixed(4));
      }
      if (latestYearDps > 0) {
        latestRatio.dividendYieldPct = Number(((latestYearDps / liveClose) * 100).toFixed(4));
      }
    }

    const shares = asset.sharesOutstanding ? Number(asset.sharesOutstanding) : 0;
    const liveMarketCap = liveClose > 0 && shares > 0 ? liveClose * shares : stat?.marketCap ? Number(stat.marketCap) : null;

    res.json({
      asset: {
        ...asset,
        sharesOutstanding: asset.sharesOutstanding ? Number(asset.sharesOutstanding) : null,
        sectorName: sector?.nameId ?? 'Lainnya',
        sectorCode: sector?.code ?? 'OTHER',
        industryName: industry?.nameId ?? 'Lainnya',
      },
      profile: profile ?? null,
      shareholders: shareholderRows.map((s) => ({
        ...s,
        shares: Number(s.shares),
        ownershipPct: Number(s.ownershipPct),
      })),
      statements: statementsFormatted,
      ratios: ratiosFormatted,
      dividends: divRows.map((d) => ({ ...d, dps: Number(d.dps) })),
      corporateActions: caRows,
      statistics: stat
        ? {
            ...stat,
            marketCap: liveMarketCap,
            high52w: stat.high52w ? Number(stat.high52w) : null,
            low52w: stat.low52w ? Number(stat.low52w) : null,
            beta1y: stat.beta1y ? Number(stat.beta1y) : null,
          }
        : null,
      prices: priceRows.map((p) => ({
        date: p.priceDate,
        open: Number(p.open),
        high: Number(p.high),
        low: Number(p.low),
        close: Number(p.close),
        adjClose: Number(p.adjClose),
        volume: Number(p.volume),
        sourceProvider: p.sourceProvider,
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/market/stocks/:symbol:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat detail emiten.' });
  }
});

marketRouter.post('/stocks/:symbol/financials/sync', async (req, res) => {
  try {
    const symbol = req.params.symbol.toUpperCase().replace(/\.JK$/i, '');
    const svc = new DataSynchronizationService();
    const result = await svc.syncStockFinancials(symbol, { force: true });
    if (!result.ok) {
      return res.status(502).json({
        error: 'FINANCIAL_SYNC_FAILED',
        message: result.error || `Gagal mengambil laporan keuangan web untuk ${symbol}.`,
        ...result,
      });
    }
    res.json(result);
  } catch (error) {
    console.error('Error in POST /api/market/stocks/:symbol/financials/sync:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyinkronkan laporan keuangan tahunan.' });
  }
});

marketRouter.get('/dividends', async (_req, res) => {
  try {
    await ensureMarketMasterSeeded();
    const divRows = await db
      .select({
        id: dividends.id,
        fiscalYear: dividends.fiscalYear,
        dividendType: dividends.dividendType,
        dps: dividends.dps,
        cumDate: dividends.cumDate,
        exDate: dividends.exDate,
        recordingDate: dividends.recordingDate,
        paymentDate: dividends.paymentDate,
        sourceProvider: dividends.sourceProvider,
        symbol: assets.symbol,
        companyName: assets.name,
      })
      .from(dividends)
      .innerJoin(assets, eq(dividends.assetId, assets.id))
      .orderBy(desc(dividends.exDate));

    const caRows = await db
      .select({
        id: corporateActions.id,
        actionType: corporateActions.actionType,
        effectiveDate: corporateActions.effectiveDate,
        ratioNumerator: corporateActions.ratioNumerator,
        ratioDenominator: corporateActions.ratioDenominator,
        description: corporateActions.description,
        sourceProvider: corporateActions.sourceProvider,
        symbol: assets.symbol,
        companyName: assets.name,
      })
      .from(corporateActions)
      .innerJoin(assets, eq(corporateActions.assetId, assets.id))
      .orderBy(desc(corporateActions.effectiveDate));

    const { prices } = await getLatestPricesMap();

    res.json({
      dividends: divRows.map((d) => {
        const curPrice = prices[d.symbol]?.close ?? null;
        const dps = Number(d.dps);
        const yieldPct = curPrice && curPrice > 0 ? (dps / curPrice) * 100 : null;
        return { ...d, dps, currentPrice: curPrice, yieldPct };
      }),
      corporateActions: caRows,
    });
  } catch (error) {
    console.error('Error in GET /api/market/dividends:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat kalender dividen & aksi korporasi.' });
  }
});

marketRouter.get('/sectors', async (_req, res) => {
  try {
    await ensureLivePricesFresh();
    const { prices } = await getLatestPricesMap();
    const sectorRows = await db.select().from(sectors);
    const assetRows = await db.select().from(assets);
    const periods = await db.select().from(financialPeriods).orderBy(desc(financialPeriods.fiscalYear));
    const latestPeriod = periods[0];
    const ratioRows = latestPeriod
      ? await db.select().from(financialRatios).where(eq(financialRatios.periodId, latestPeriod.id))
      : [];
    const ratioMap = new Map(ratioRows.map((r) => [r.assetId, r]));

    // 1M & YTD price returns per asset
    const allPrices = await db
      .select({ assetId: marketPrices.assetId, priceDate: marketPrices.priceDate, close: marketPrices.close })
      .from(marketPrices)
      .orderBy(asc(marketPrices.priceDate));

    const priceArrByAsset = new Map<string, Array<{ date: string; close: number }>>();
    for (const pr of allPrices) {
      let arr = priceArrByAsset.get(pr.assetId);
      if (!arr) {
        arr = [];
        priceArrByAsset.set(pr.assetId, arr);
      }
      arr.push({ date: pr.priceDate, close: Number(pr.close) });
    }

    const allDivs = await db.select().from(dividends).orderBy(desc(dividends.fiscalYear));
    const dpsMap = new Map<string, { year: number; total: number }>();
    for (const d of allDivs) {
      const cur = dpsMap.get(d.assetId);
      if (!cur) dpsMap.set(d.assetId, { year: d.fiscalYear, total: Number(d.dps) });
      else if (d.fiscalYear === cur.year) cur.total += Number(d.dps);
    }

    const sectorAnalytics = sectorRows.map((sec) => {
      const members = assetRows.filter((a) => a.sectorId === sec.id);
      let totalMarketCap = 0;
      let totalTradingValue = 0;
      const pers: number[] = [];
      const pbvs: number[] = [];
      const roes: number[] = [];
      const divYields: number[] = [];
      const revGrowths: number[] = [];
      const earGrowths: number[] = [];

      const stockPerf = members.map((m) => {
        const p = prices[m.symbol];
        const close = p?.close ?? 0;
        const prevClose = p?.prevClose ?? close;
        const dailyPct = prevClose > 0 ? ((close - prevClose) / prevClose) * 100 : 0;
        const shares = m.sharesOutstanding ? Number(m.sharesOutstanding) : 0;
        const mcap = close * shares;
        totalMarketCap += mcap;
        totalTradingValue += close * (p?.volume ?? 0);

        const rat = ratioMap.get(m.id);
        const eps = rat?.eps ? Number(rat.eps) : null;
        const bvps = rat?.bvps ? Number(rat.bvps) : null;
        const livePer = eps && eps > 0 && close > 0 ? close / eps : rat?.per ? Number(rat.per) : null;
        const livePbv = bvps && bvps > 0 && close > 0 ? close / bvps : rat?.pbv ? Number(rat.pbv) : null;
        const dps = dpsMap.get(m.id)?.total ?? null;
        const liveDivYield = dps && dps > 0 && close > 0 ? (dps / close) * 100 : rat?.dividendYieldPct ? Number(rat.dividendYieldPct) : null;

        if (livePer && livePer > 0 && livePer < 120) pers.push(livePer);
        if (livePbv && livePbv > 0) pbvs.push(livePbv);
        if (rat?.roePct) roes.push(Number(rat.roePct));
        if (liveDivYield && liveDivYield > 0) divYields.push(liveDivYield);
        if (rat?.revenueGrowthPct) revGrowths.push(Number(rat.revenueGrowthPct));
        if (rat?.netIncomeGrowthPct) earGrowths.push(Number(rat.netIncomeGrowthPct));

        const hist = priceArrByAsset.get(m.id) ?? [];
        const len = hist.length;
        const ret1M = len >= 22 && hist[len - 22].close > 0 ? ((hist[len - 1].close / hist[len - 22].close) - 1) * 100 : 0;
        const ret3M = len >= 65 && hist[len - 65].close > 0 ? ((hist[len - 1].close / hist[len - 65].close) - 1) * 100 : 0;
        const ret1Y = len >= 252 && hist[len - 252].close > 0 ? ((hist[len - 1].close / hist[len - 252].close) - 1) * 100 : ret3M;

        return {
          symbol: m.symbol,
          name: m.name,
          close,
          dailyPct,
          ret1M,
          ret3M,
          ret1Y,
          marketCap: mcap,
        };
      });

      const avg = (arr: number[]) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null);
      const sortedBy1M = [...stockPerf].sort((a, b) => b.ret1M - a.ret1M);

      return {
        code: sec.code,
        name: sec.name,
        nameId: sec.nameId,
        stockCount: members.length,
        totalMarketCap,
        totalTradingValue,
        avgDailyPct: avg(stockPerf.map((s) => s.dailyPct)) ?? 0,
        avg1MPct: avg(stockPerf.map((s) => s.ret1M)) ?? 0,
        avg3MPct: avg(stockPerf.map((s) => s.ret3M)) ?? 0,
        avg1YPct: avg(stockPerf.map((s) => s.ret1Y)) ?? 0,
        avgPer: avg(pers),
        avgPbv: avg(pbvs),
        avgRoePct: avg(roes),
        avgDividendYieldPct: avg(divYields),
        avgRevenueGrowthPct: avg(revGrowths),
        avgEarningsGrowthPct: avg(earGrowths),
        topPerformer: sortedBy1M[0] ?? null,
        weakPerformer: sortedBy1M[sortedBy1M.length - 1] ?? null,
        stocks: stockPerf,
      };
    });

    res.json({ sectors: sectorAnalytics });
  } catch (error) {
    console.error('Error in GET /api/market/sectors:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat intelijen sektor BEI.' });
  }
});

marketRouter.get('/data-ops', async (_req, res) => {
  try {
    await ensureMarketMasterSeeded();
    const providers = await db.select().from(dataProviders).orderBy(asc(dataProviders.priority));
    const jobs = await db.select().from(dataSyncJobs).orderBy(desc(dataSyncJobs.startedAt)).limit(20);
    const logs = await db.select().from(dataSyncLogs).orderBy(desc(dataSyncLogs.createdAt)).limit(40);
    const issues = await db
      .select({
        id: dataQualityIssues.id,
        providerCode: dataQualityIssues.providerCode,
        issueType: dataQualityIssues.issueType,
        severity: dataQualityIssues.severity,
        description: dataQualityIssues.description,
        detectedAt: dataQualityIssues.detectedAt,
        resolvedAt: dataQualityIssues.resolvedAt,
        symbol: assets.symbol,
      })
      .from(dataQualityIssues)
      .leftJoin(assets, eq(dataQualityIssues.assetId, assets.id))
      .where(isNull(dataQualityIssues.resolvedAt))
      .orderBy(desc(dataQualityIssues.detectedAt))
      .limit(30);

    const { latestDate } = await getLatestPricesMap();
    res.json({
      providers,
      jobs,
      logs,
      issues,
      freshness: DataValidationService.checkStaleness(latestDate),
      latestDate,
    });
  } catch (error) {
    console.error('Error in GET /api/market/data-ops:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat status sinkronisasi data.' });
  }
});

const syncSchema = z.object({
  symbols: z.array(z.string().min(2).max(12)).min(1).max(50),
});

marketRouter.post('/sync', async (req, res) => {
  try {
    const parsed = syncSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Parameter sinkronisasi tidak valid.' });
    }
    const syncService = new DataSynchronizationService();
    const result = await syncService.syncLivePrices(parsed.data.symbols);
    domainEventBus
      .publish({
        eventName: 'MarketPriceUpdated',
        idempotencyKey: `market-sync:${new Date().toISOString().slice(0, 16)}:${result.processed ?? 0}`,
        entityType: 'market',
        entityId: 'IDX',
        sourceModule: 'M01_MARKET_DATA_SYNC',
        payload: {
          status: result.status,
          processed: result.processed ?? 0,
          updatedSymbolsCount: Array.isArray(result.updatedSymbols) ? result.updatedSymbols.length : 0,
        },
      })
      .catch(() => {});
    res.json(result);
  } catch (error) {
    console.error('Error in POST /api/market/sync:', error);
    res.status(500).json({ error: 'SYNC_FAILED', message: 'Sinkronisasi data pasar gagal dijalankan.' });
  }
});

marketRouter.get('/economic-calendar', async (_req, res) => {
  try {
    await ensureMarketMasterSeeded();
    let { prices, latestDate } = await getLatestPricesMap();
    if (Object.keys(prices).length === 0) {
      await ensureLivePricesFresh();
      ({ prices, latestDate } = await getLatestPricesMap());
    }

    const [assetRows, sectorRows, latestFxRows] = await Promise.all([
      db.select().from(assets),
      db.select().from(sectors),
      db
        .select()
        .from(fxRates)
        .where(eq(fxRates.baseCurrency, 'USD'))
        .orderBy(desc(fxRates.rateDate))
        .limit(1),
    ]);

    const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));
    const snapshots = assetRows
      .map((a) => {
        const p = prices[a.symbol];
        if (!p || p.prevClose <= 0) return null;
        return {
          symbol: a.symbol,
          sectorName: a.sectorId ? secMap.get(a.sectorId) ?? 'Lainnya' : 'Lainnya',
          changePct: ((p.close - p.prevClose) / p.prevClose) * 100,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const referenceDate = latestDate || new Date().toISOString().slice(0, 10);
    const baseEvents = buildIndonesianEconomicCalendar(referenceDate);
    const events = enrichCalendarWithSectorPerformance(baseEvents, snapshots);

    const upcomingCount = events.filter((e) => e.status !== 'SUDAH_RILIS').length;
    const highImpactUpcomingCount = events.filter(
      (e) => e.status !== 'SUDAH_RILIS' && e.impactLevel === 'HIGH'
    ).length;
    const releasedCount = events.filter((e) => e.status === 'SUDAH_RILIS').length;
    const latestFx = latestFxRows[0] ?? null;

    res.json({
      referenceDate,
      usdIdr: latestFx
        ? { rate: Number(latestFx.rate), date: latestFx.rateDate, sourceProvider: latestFx.sourceProvider }
        : null,
      events,
      summary: {
        total: events.length,
        upcomingCount,
        highImpactUpcomingCount,
        releasedCount,
      },
    });
  } catch (error) {
    console.error('Error in GET /api/market/economic-calendar:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat kalender ekonomi Indonesia.' });
  }
});

interface GlobalMacroQuote {
  symbol: string;
  label: string;
  category: 'GLOBAL_INDEX' | 'FX' | 'COMMODITY' | 'CRYPTO';
  unit: string;
  price: number | null;
  prevClose: number | null;
  changePct: number | null;
  priceDate: string | null;
  source: 'YAHOO_FINANCE';
  isDelayed: true;
  status: 'OK' | 'UNAVAILABLE';
}

const GLOBAL_MACRO_SYMBOLS: Array<{
  symbol: string;
  label: string;
  category: GlobalMacroQuote['category'];
  unit: string;
}> = [
  { symbol: '^GSPC', label: 'S&P 500 (AS)', category: 'GLOBAL_INDEX', unit: 'pts' },
  { symbol: '^IXIC', label: 'Nasdaq Composite', category: 'GLOBAL_INDEX', unit: 'pts' },
  { symbol: '^HSI', label: 'Hang Seng (HK)', category: 'GLOBAL_INDEX', unit: 'pts' },
  { symbol: '^N225', label: 'Nikkei 225 (JP)', category: 'GLOBAL_INDEX', unit: 'pts' },
  { symbol: '^STI', label: 'Straits Times (SG)', category: 'GLOBAL_INDEX', unit: 'pts' },
  { symbol: 'USDIDR=X', label: 'USD / IDR', category: 'FX', unit: 'IDR' },
  { symbol: 'EURUSD=X', label: 'EUR / USD', category: 'FX', unit: 'USD' },
  { symbol: 'SGDIDR=X', label: 'SGD / IDR', category: 'FX', unit: 'IDR' },
  { symbol: 'JPY=X', label: 'USD / JPY', category: 'FX', unit: 'JPY' },
  { symbol: 'GC=F', label: 'Emas Berjangka (Gold)', category: 'COMMODITY', unit: 'USD/oz' },
  { symbol: 'CL=F', label: 'Minyak WTI Crude', category: 'COMMODITY', unit: 'USD/bbl' },
  { symbol: 'BZ=F', label: 'Minyak Brent Crude', category: 'COMMODITY', unit: 'USD/bbl' },
  { symbol: 'HG=F', label: 'Tembaga Berjangka (Copper)', category: 'COMMODITY', unit: 'USD/lb' },
  { symbol: 'BTC-USD', label: 'Bitcoin (BTC / USD)', category: 'CRYPTO', unit: 'USD' },
];

let globalMacroCache: {
  expiresAt: number;
  payload: {
    quotes: GlobalMacroQuote[];
    fetchedAt: string;
    availableCount: number;
    totalCount: number;
  };
} | null = null;

async function fetchSingleGlobalMacroQuote(item: (typeof GLOBAL_MACRO_SYMBOLS)[number]): Promise<GlobalMacroQuote> {
  try {
    const path = `/v8/finance/chart/${encodeURIComponent(item.symbol)}?range=5d&interval=1d`;
    const res = await yahooChartFetch(path, 4500);
    if (!res.ok) {
      return {
        ...item,
        price: null,
        prevClose: null,
        changePct: null,
        priceDate: null,
        source: 'YAHOO_FINANCE',
        isDelayed: true,
        status: 'UNAVAILABLE',
      };
    }
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            previousClose?: number;
            regularMarketTime?: number;
          };
          timestamp?: number[];
          indicators?: { quote?: Array<{ close?: Array<number | null> }> };
        }>;
      };
    };
    const r = json.chart?.result?.[0];
    const closes = (r?.indicators?.quote?.[0]?.close ?? []).filter((v): v is number => typeof v === 'number' && v > 0);
    const metaPrice = r?.meta?.regularMarketPrice;
    const price = typeof metaPrice === 'number' && metaPrice > 0 ? metaPrice : closes[closes.length - 1] ?? null;
    const prevClose =
      closes.length >= 2
        ? closes[closes.length - 2]
        : typeof r?.meta?.chartPreviousClose === 'number' && r.meta.chartPreviousClose > 0
          ? r.meta.chartPreviousClose
          : typeof r?.meta?.previousClose === 'number' && r.meta.previousClose > 0
            ? r.meta.previousClose
            : price;
    const changePct =
      price !== null && prevClose !== null && prevClose > 0
        ? Number((((price - prevClose) / prevClose) * 100).toFixed(2))
        : null;
    const ts = r?.meta?.regularMarketTime ?? r?.timestamp?.[r.timestamp.length - 1];
    const priceDate = typeof ts === 'number' ? new Date(ts * 1000).toISOString().slice(0, 10) : null;

    if (price === null) {
      return {
        ...item,
        price: null,
        prevClose: null,
        changePct: null,
        priceDate: null,
        source: 'YAHOO_FINANCE',
        isDelayed: true,
        status: 'UNAVAILABLE',
      };
    }

    return {
      ...item,
      price: Number(price.toFixed(item.category === 'FX' && item.unit === 'USD' ? 4 : 2)),
      prevClose: prevClose !== null ? Number(prevClose.toFixed(4)) : null,
      changePct,
      priceDate,
      source: 'YAHOO_FINANCE',
      isDelayed: true,
      status: 'OK',
    };
  } catch {
    return {
      ...item,
      price: null,
      prevClose: null,
      changePct: null,
      priceDate: null,
      source: 'YAHOO_FINANCE',
      isDelayed: true,
      status: 'UNAVAILABLE',
    };
  }
}

marketRouter.get('/global-macro', async (req, res) => {
  try {
    const force = req.query.refresh === '1';
    if (!force && globalMacroCache && globalMacroCache.expiresAt > Date.now()) {
      return res.json({ ...globalMacroCache.payload, cached: true });
    }

    const settled = await Promise.allSettled(
      GLOBAL_MACRO_SYMBOLS.map((item) => fetchSingleGlobalMacroQuote(item))
    );
    const quotes: GlobalMacroQuote[] = settled.map((s, idx) =>
      s.status === 'fulfilled'
        ? s.value
        : {
            ...GLOBAL_MACRO_SYMBOLS[idx],
            price: null,
            prevClose: null,
            changePct: null,
            priceDate: null,
            source: 'YAHOO_FINANCE',
            isDelayed: true,
            status: 'UNAVAILABLE',
          }
    );

    const payload = {
      quotes,
      fetchedAt: new Date().toISOString(),
      availableCount: quotes.filter((q) => q.status === 'OK').length,
      totalCount: quotes.length,
    };

    globalMacroCache = {
      expiresAt: Date.now() + 5 * 60 * 1000,
      payload,
    };

    res.json({ ...payload, cached: false });
  } catch (error) {
    console.error('Error in GET /api/market/global-macro:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat data pasar global & valas.' });
  }
});

let globalCorrCache: {
  expiresAt: number;
  payload: {
    benchmark: string;
    correlations: Array<{ symbol: string; label: string; corrVsIhsg: number | null; observations: number; status: 'OK' | 'UNAVAILABLE' }>;
    fetchedAt: string;
  };
} | null = null;

const crossAssetsCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();

/**
 * Cross-asset daily close series for lead-lag analytics.
 * IDX indices come from the existing index_prices table; global assets
 * reuse the same Yahoo fetch pattern as /global-correlations.
 * Response is cached 10 minutes per range.
 */
marketRouter.get('/cross-assets', async (req, res) => {
  try {
    const rangeParam = String(req.query.range ?? '1y');
    const range = ['6mo', '1y', '2y'].includes(rangeParam) ? rangeParam : '1y';
    const cached = crossAssetsCache.get(range);
    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader('Cache-Control', 'private, max-age=300, stale-while-revalidate=600');
      return res.json(cached.payload);
    }
    await ensureLivePricesFresh();

    const indexRows = await db.select().from(marketIndices).orderBy(asc(marketIndices.symbol));
    const idxSeries = await Promise.all(indexRows.map(async (idx) => {
      const bars = await db
        .select()
        .from(indexPrices)
        .where(eq(indexPrices.indexId, idx.id))
        .orderBy(asc(indexPrices.priceDate));
      return {
        symbol: idx.symbol,
        label: idx.name,
        source: 'DB index_prices',
        bars: bars.slice(-800).map((b) => ({ date: String(b.priceDate).slice(0, 10), close: Number(b.close) })),
      };
    }));

    const globalTargets = [
      { symbol: '^GSPC', label: 'S&P 500 (AS)' },
      { symbol: '^HSI', label: 'Hang Seng (HK)' },
      { symbol: 'USDIDR=X', label: 'USD / IDR' },
      { symbol: 'GC=F', label: 'Emas (Gold)' },
      { symbol: 'CL=F', label: 'Minyak WTI' },
      { symbol: 'BZ=F', label: 'Minyak Brent' },
      { symbol: 'HG=F', label: 'Tembaga (Copper)' },
    ];
    const globalSeries = await Promise.all(globalTargets.map(async (t) => {
      try {
        const r = await yahooChartFetch(`/v8/finance/chart/${encodeURIComponent(t.symbol)}?range=${range}&interval=1d`, 4500);
        if (!r.ok) return { symbol: t.symbol, label: t.label, source: 'YAHOO_FINANCE', bars: [] as Array<{ date: string; close: number }> };
        const json = (await r.json()) as {
          chart?: { result?: Array<{ timestamp?: number[]; indicators?: { quote?: Array<{ close?: Array<number | null> }> } }> };
        };
        const row = json.chart?.result?.[0];
        const ts = row?.timestamp ?? [];
        const cls = row?.indicators?.quote?.[0]?.close ?? [];
        const bars: Array<{ date: string; close: number }> = [];
        for (let i = 0; i < ts.length; i++) {
          const c = cls[i];
          if (typeof c !== 'number' || !Number.isFinite(c) || c <= 0) continue;
          bars.push({ date: new Date(ts[i] * 1000).toISOString().slice(0, 10), close: c });
        }
        return { symbol: t.symbol, label: t.label, source: 'YAHOO_FINANCE', bars: bars.slice(-800) };
      } catch {
        return { symbol: t.symbol, label: t.label, source: 'YAHOO_FINANCE', bars: [] as Array<{ date: string; close: number }> };
      }
    }));

    const payload = {
      benchmark: '^JKSE',
      range,
      fetchedAt: new Date().toISOString(),
      series: [...idxSeries, ...globalSeries],
    };
    crossAssetsCache.set(range, { expiresAt: Date.now() + 10 * 60 * 1000, payload: payload as unknown as Record<string, unknown> });
    res.setHeader('Cache-Control', 'private, max-age=300, stale-while-revalidate=600');
    res.json(payload);
  } catch (error) {
    console.error('Error in GET /api/market/cross-assets:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal mengambil seri lintas aset.' });
  }
});

marketRouter.get('/global-correlations', async (_req, res) => {
  try {
    if (globalCorrCache && globalCorrCache.expiresAt > Date.now()) {
      return res.json(globalCorrCache.payload);
    }
    const [ihsgIdx] = await db.select().from(marketIndices).where(eq(marketIndices.symbol, '^JKSE')).limit(1);
    const ihsgRetByDate = new Map<string, number>();
    if (ihsgIdx) {
      const bars = await db
        .select({ priceDate: indexPrices.priceDate, close: indexPrices.close })
        .from(indexPrices)
        .where(eq(indexPrices.indexId, ihsgIdx.id))
        .orderBy(asc(indexPrices.priceDate));
      for (let i = 1; i < bars.length; i++) {
        const c0 = Number(bars[i - 1].close);
        const c1 = Number(bars[i].close);
        if (c0 > 0 && c1 > 0) ihsgRetByDate.set(bars[i].priceDate, c1 / c0 - 1);
      }
    }

    const targets = [
      { symbol: '^GSPC', label: 'S&P 500 (AS)' },
      { symbol: '^HSI', label: 'Hang Seng (HK)' },
      { symbol: 'USDIDR=X', label: 'USD / IDR' },
      { symbol: 'GC=F', label: 'Emas (Gold)' },
      { symbol: 'BZ=F', label: 'Minyak Brent' },
      { symbol: 'HG=F', label: 'Tembaga (Copper)' },
      { symbol: 'BTC-USD', label: 'Bitcoin (BTC)' },
    ];

    const correlations = await Promise.all(
      targets.map(async (t) => {
        try {
          const r = await yahooChartFetch(`/v8/finance/chart/${encodeURIComponent(t.symbol)}?range=6mo&interval=1d`, 4500);
          if (!r.ok) return { ...t, corrVsIhsg: null, observations: 0, status: 'UNAVAILABLE' as const };
          const json = (await r.json()) as {
            chart?: {
              result?: Array<{
                timestamp?: number[];
                indicators?: { quote?: Array<{ close?: Array<number | null> }> };
              }>;
            };
          };
          const row = json.chart?.result?.[0];
          const ts = row?.timestamp ?? [];
          const cls = row?.indicators?.quote?.[0]?.close ?? [];
          const pairs: Array<[number, number]> = [];
          for (let i = 1; i < ts.length; i++) {
            const c0 = cls[i - 1];
            const c1 = cls[i];
            if (typeof c0 !== 'number' || typeof c1 !== 'number' || c0 <= 0 || c1 <= 0) continue;
            const dStr = new Date(ts[i] * 1000).toISOString().slice(0, 10);
            const ihsgR = ihsgRetByDate.get(dStr);
            if (ihsgR !== undefined) pairs.push([c1 / c0 - 1, ihsgR]);
          }
          if (pairs.length < 12) return { ...t, corrVsIhsg: null, observations: pairs.length, status: 'UNAVAILABLE' as const };
          const mx = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
          const my = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
          let num = 0;
          let dx2 = 0;
          let dy2 = 0;
          for (const [x, y] of pairs) {
            num += (x - mx) * (y - my);
            dx2 += (x - mx) ** 2;
            dy2 += (y - my) ** 2;
          }
          const corr = dx2 > 1e-12 && dy2 > 1e-12 ? num / Math.sqrt(dx2 * dy2) : 0;
          return { ...t, corrVsIhsg: Number(corr.toFixed(3)), observations: pairs.length, status: 'OK' as const };
        } catch {
          return { ...t, corrVsIhsg: null, observations: 0, status: 'UNAVAILABLE' as const };
        }
      })
    );

    const payload = {
      benchmark: '^JKSE',
      correlations,
      fetchedAt: new Date().toISOString(),
    };
    globalCorrCache = { expiresAt: Date.now() + 10 * 60 * 1000, payload };
    res.json(payload);
  } catch (error) {
    console.error('Error in GET /api/market/global-correlations:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menghitung korelasi lintas pasar terhadap IHSG.' });
  }
});

// Automatic Multi-Source Python Dataset Refresh Endpoints
marketRouter.get('/auto-refresh/status', async (_req, res) => {
  try {
    const status = await marketAutoRefreshScheduler.getStatus();
    res.json(status);
  } catch (error) {
    console.error('Error in GET /api/market/auto-refresh/status:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat status pembaruan dataset otomatis.' });
  }
});

const autoRefreshTriggerSchema = z.object({
  symbols: z.array(z.string().min(2).max(10)).min(1).max(50),
  range: z.enum(['5d', '1mo', '3mo', '6mo', '1y']).optional(),
});

marketRouter.post('/auto-refresh/trigger', async (req, res) => {
  try {
    const parsed = autoRefreshTriggerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Parameter pembaruan tidak valid.' });
    }
    const run = await marketAutoRefreshScheduler.triggerRefresh('MANUAL', parsed.data);
    const status = await marketAutoRefreshScheduler.getStatus();
    res.json({ ok: true, run, status });
  } catch (error) {
    console.error('Error in POST /api/market/auto-refresh/trigger:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menjalankan pembaruan multi-sumber Python.' });
  }
});

const autoRefreshConfigSchema = z.object({
  enabled: z.boolean().optional(),
  intervalMinutes: z.number().int().min(5).max(1440).optional(),
  symbols: z.array(z.string().min(2).max(10)).max(50).optional(),
}).superRefine((config, ctx) => {
  if (config.enabled === true && !config.symbols?.length) {
    ctx.addIssue({
      code: 'custom',
      message: 'Pilih 1–50 emiten sebelum mengaktifkan jadwal pembaruan.',
      path: ['symbols'],
    });
  }
});

marketRouter.patch('/auto-refresh/config', async (req, res) => {
  try {
    const parsed = autoRefreshConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Konfigurasi jadwal pembaruan tidak valid.' });
    }
    const status = await marketAutoRefreshScheduler.updateConfig(parsed.data);
    res.json({ ok: true, status });
  } catch (error) {
    console.error('Error in PATCH /api/market/auto-refresh/config:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memperbarui jadwal otomatis dataset.' });
  }
});



const MATPLOTLIB_CACHE_TTL_MS = 5 * 60_000;
const matplotlibChartCache = new Map<string, { data: Record<string, unknown>; expiresAt: number }>();

marketRouter.get('/matplotlib-charts', async (req, res) => {
  try {
    const theme = String(req.query.theme || 'light').toLowerCase() === 'dark' ? 'dark' : 'light';
    const force = String(req.query.refresh || '') === '1';
    const now = Date.now();
    const cached = matplotlibChartCache.get(theme);
    if (!force && cached && now < cached.expiresAt) {
      res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=240');
      return res.json(cached.data);
    }

    const stocksPayload = (await getCachedMarketStocks()) as {
      stocks?: Array<{
        symbol: string;
        sectorName: string;
        changePct: number;
        marketCap: number | null;
        isSyariah: boolean;
        ratios?: { per?: number | null; roePct?: number | null } | null;
      }>;
    };
    const compactStocks = (stocksPayload.stocks ?? []).map((s) => ({
      symbol: s.symbol,
      sectorName: s.sectorName,
      changePct: s.changePct,
      marketCap: s.marketCap ?? 0,
      isSyariah: s.isSyariah,
      per: s.ratios?.per ?? null,
      roePct: s.ratios?.roePct ?? null,
    }));

    const result = await execPythonJsonScript({
      scriptRelativePath: 'python/dashboard_matplotlib_charts.py',
      stdinPayload: { theme, stocks: compactStocks },
      timeoutMs: 30_000,
      label: `matplotlib_dashboard:${theme}`,
    });

    if (result && result.ok) {
      matplotlibChartCache.set(theme, { data: result, expiresAt: Date.now() + MATPLOTLIB_CACHE_TTL_MS });
    }
    res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=240');
    return res.json(result);
  } catch (error) {
    console.error('Error in GET /api/market/matplotlib-charts:', error);
    return res.status(500).json({ ok: false, error: 'Gagal menghasilkan visualisasi Matplotlib Python.' });
  }
});
