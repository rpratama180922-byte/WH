/**
 * WNIE Analytical Insight + Narrative Engine.
 *
 * Deterministic rules over validated metrics produce findings; the narrative
 * layer (WHAT -> WHY -> SO WHAT -> NOW WHAT, framed as SCQA) only states
 * patterns that the numbers support. When causal evidence is unavailable the
 * WHY section says so explicitly instead of inventing a cause.
 */
import { fmtPct, fmtSignedPct } from './metricEngine.ts';
import type { InsightFinding, NarrativeObject } from './types.ts';

export interface FinancialStoryInput {
  symbol: string;
  companyName?: string;
  periodLabel: string;
  previousPeriodLabel?: string;
  revenueGrowthPct?: number | null;
  netIncomeGrowthPct?: number | null;
  grossMarginPct?: number | null;
  previousGrossMarginPct?: number | null;
  operatingMarginPct?: number | null;
  previousOperatingMarginPct?: number | null;
  netMarginPct?: number | null;
  previousNetMarginPct?: number | null;
  roePct?: number | null;
  der?: number | null;
  freeCashFlowIDR?: number | null;
  netIncomeIDR?: number | null;
}

export interface FinancialStoryAnalysis {
  findings: InsightFinding[];
  narrative: NarrativeObject;
}

const ppDiff = (a: number | null | undefined, b: number | null | undefined): number | null =>
  a === null || a === undefined || b === null || b === undefined ? null : a - b;

export function analyzeFinancialStory(input: FinancialStoryInput): FinancialStoryAnalysis {
  const findings: InsightFinding[] = [];
  const limitations: string[] = [];
  const prev = input.previousPeriodLabel ?? 'periode sebelumnya';

  const revG = input.revenueGrowthPct ?? null;
  const niG = input.netIncomeGrowthPct ?? null;

  if (revG !== null && niG !== null) {
    const gap = revG - niG;
    if (gap > 3) {
      findings.push({
        kind: 'earnings-divergence',
        title: 'Divergensi pendapatan vs laba',
        detail: `Revenue tumbuh ${fmtSignedPct(revG)} YoY tetapi net income hanya ${fmtSignedPct(niG)} YoY (selisih ${gap.toFixed(1).replace('.', ',')} poin).`,
        severity: 'negative',
        metricIds: ['revenue-growth', 'net-income-growth'],
      });
    } else if (gap < -3) {
      findings.push({
        kind: 'operating-leverage',
        title: 'Operating leverage positif',
        detail: `Net income tumbuh ${fmtSignedPct(niG)} YoY, melampaui revenue ${fmtSignedPct(revG)} YoY (selisih ${Math.abs(gap).toFixed(1).replace('.', ',')} poin).`,
        severity: 'positive',
        metricIds: ['revenue-growth', 'net-income-growth'],
      });
    } else {
      findings.push({
        kind: 'growth-acceleration',
        title: 'Pertumbuhan laba sejalan dengan pendapatan',
        detail: `Revenue ${fmtSignedPct(revG)} YoY dan net income ${fmtSignedPct(niG)} YoY bergerak searah dengan selisih hanya ${Math.abs(gap).toFixed(1).replace('.', ',')} poin.`,
        severity: 'positive',
        metricIds: ['revenue-growth', 'net-income-growth'],
      });
    }
  } else {
    limitations.push('Laju pertumbuhan tahunan (revenue/net income) tidak tersedia untuk periode ini.');
  }

  const grossDelta = ppDiff(input.grossMarginPct, input.previousGrossMarginPct);
  if (grossDelta !== null) {
    findings.push({
      kind: grossDelta >= 0 ? 'margin-expansion' : 'margin-compression',
      title: grossDelta >= 0 ? 'Ekspansi gross margin' : 'Kontraksi gross margin',
      detail: `Gross margin ${fmtPct(input.grossMarginPct)} vs ${fmtPct(input.previousGrossMarginPct)} pada ${prev} (${grossDelta >= 0 ? '+' : ''}${grossDelta.toFixed(1).replace('.', ',')} poin).`,
      severity: grossDelta >= 0 ? 'positive' : 'negative',
      metricIds: ['gross-margin'],
    });
  }

  const netDelta = ppDiff(input.netMarginPct, input.previousNetMarginPct);
  if (netDelta !== null) {
    findings.push({
      kind: netDelta >= 0 ? 'margin-expansion' : 'margin-compression',
      title: netDelta >= 0 ? 'Ekspansi net margin' : 'Kontraksi net margin',
      detail: `Net margin ${fmtPct(input.netMarginPct)} vs ${fmtPct(input.previousNetMarginPct)} pada ${prev} (${netDelta >= 0 ? '+' : ''}${netDelta.toFixed(1).replace('.', ',')} poin).`,
      severity: netDelta >= 0 ? 'positive' : 'negative',
      metricIds: ['net-margin'],
    });
  }

  if (input.der !== null && input.der !== undefined) {
    if (input.der > 2) {
      findings.push({
        kind: 'leverage-pressure',
        title: 'Tekanan leverage',
        detail: `DER ${input.der.toFixed(2).replace('.', ',')}x berada di atas ambang analitis 2,0x — beban utang relatif terhadap ekuitas perlu dipantau.`,
        severity: 'warning',
        metricIds: ['der'],
      });
    } else if (input.der < 0.5) {
      findings.push({
        kind: 'leverage-conservative',
        title: 'Struktur modal konservatif',
        detail: `DER ${input.der.toFixed(2).replace('.', ',')}x menunjukkan porsi utang yang relatif kecil terhadap ekuitas.`,
        severity: 'positive',
        metricIds: ['der'],
      });
    }
  } else {
    limitations.push('Rasio DER tidak tersedia pada periode ini.');
  }

  if (
    input.freeCashFlowIDR !== null && input.freeCashFlowIDR !== undefined &&
    input.netIncomeIDR !== null && input.netIncomeIDR !== undefined && input.netIncomeIDR !== 0
  ) {
    const conversion = (input.freeCashFlowIDR / input.netIncomeIDR) * 100;
    findings.push({
      kind: 'cash-conversion',
      title: 'Cash conversion laba',
      detail: `Free cash flow setara ${fmtPct(conversion, 0)} dari net income pada periode yang sama.`,
      severity: conversion >= 50 ? 'positive' : 'warning',
      metricIds: ['free-cash-flow', 'net-income'],
    });
  } else {
    limitations.push('Free cash flow atau net income absolut belum tersedia untuk menghitung cash conversion.');
  }

  if (input.roePct !== null && input.roePct !== undefined) {
    findings.push({
      kind: 'profitability',
      title: 'Profitabilitas ekuitas (ROE)',
      detail: `ROE tercatat ${fmtPct(input.roePct)} pada ${input.periodLabel}.`,
      severity: input.roePct >= 15 ? 'positive' : input.roePct < 0 ? 'negative' : 'neutral',
      metricIds: ['roe'],
    });
  }

  const topFinding = findings.find((f) => f.kind === 'earnings-divergence')
    ?? findings.find((f) => f.severity === 'negative')
    ?? findings.find((f) => f.severity === 'positive')
    ?? findings[0];

  const whatParts: string[] = [];
  if (revG !== null) whatParts.push(`revenue tumbuh ${fmtSignedPct(revG)} YoY`);
  if (niG !== null) whatParts.push(`net income tumbuh ${fmtSignedPct(niG)} YoY`);
  if (input.netMarginPct !== null && input.netMarginPct !== undefined) {
    whatParts.push(`net margin berada di ${fmtPct(input.netMarginPct)}`);
  }
  const what = whatParts.length
    ? `${input.symbol}: ${whatParts.join(', ')} pada ${input.periodLabel}.`
    : `${input.symbol}: data pertumbuhan dan margin kunci belum tersedia untuk ${input.periodLabel}.`;

  const hasMarginEvidence = grossDelta !== null || netDelta !== null;
  const why = hasMarginEvidence
    ? `Pola laba didukung pergerakan margin terukur: ${findings
        .filter((f) => f.kind === 'margin-expansion' || f.kind === 'margin-compression')
        .map((f) => f.detail)
        .join(' ')}`
    : 'Penyebab spesifik memerlukan data beban operasional/COGS per periode yang tidak tersedia di dataset ini; narasi dibatasi pada pola angka yang terverifikasi, tanpa atribusi sebab palsu.';

  const nowWhatItems: string[] = [];
  if (findings.some((f) => f.kind === 'earnings-divergence')) nowWhatItems.push('pantau margin operasional dan struktur beban pada laporan berikutnya');
  if (findings.some((f) => f.kind === 'leverage-pressure')) nowWhatItems.push('pantau jadwal jatuh tempo utang dan kemampuan refinancing');
  if (findings.some((f) => f.kind === 'cash-conversion' && f.severity === 'warning')) nowWhatItems.push('verifikasi kualitas laba melalui arus kas operasi');
  if (nowWhatItems.length === 0) nowWhatItems.push('pantau konsistensi pertumbuhan, margin, dan arus kas pada periode berikutnya');
  const nowWhat = `Periksa selanjutnya: ${nowWhatItems.join('; ')}.`;

  const situation = `${input.companyName ?? input.symbol} (${input.symbol}) — ${whatParts.length ? whatParts.join(', ') : 'ringkasan kinerja belum tersedia'} pada ${input.periodLabel}.`;
  const complication = topFinding
    ? topFinding.detail
    : 'Belum ada pola divergensi atau tekanan yang terukur dari data yang tersedia.';

  const narrative: NarrativeObject = {
    headline: topFinding ? topFinding.title : `Ringkasan kinerja ${input.symbol} ${input.periodLabel}`,
    situation,
    complication,
    question: 'Apakah pola kinerja ini menunjukkan kualitas pertumbuhan yang membaik atau menekan laba?',
    answer: topFinding ? topFinding.detail : 'Data yang tersedia belum cukup untuk menyimpulkan kualitas pertumbuhan.',
    what,
    why,
    soWhat: topFinding
      ? `${topFinding.title} adalah sinyal utama periode ini — baca bersama bukti pendukung dan batasan data di bawah.`
      : 'Tidak ada sinyal dominan yang terukur; perlakukan periode ini sebagai data terbatas.',
    nowWhat,
    evidence: findings.map((f) => f.detail),
    limitations,
  };

  return { findings, narrative };
}
