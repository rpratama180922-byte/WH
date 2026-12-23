import type { DcfModelInputs, DcfModelOutput, DcfScenarioDefinition } from './dcfModelMath.ts';
import type { DcfPortfolioAllocationAdvice } from './dcfPortfolioAllocationMath.ts';

export interface DcfResearchReportPayload {
  ticker: string;
  companyName: string;
  sector: string;
  inputs: DcfModelInputs;
  output: DcfModelOutput;
  scenarios: DcfScenarioDefinition[];
  weights: { bull: number; base: number; bear: number };
  expectedPrice: number | null;
  advice: DcfPortfolioAllocationAdvice;
  generatedDate?: string;
}

export async function exportDcfResearchReportPdf(payload: DcfResearchReportPayload): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  // 1. Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(248, 250, 252);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('WEALTHRIO — EQUITY RESEARCH & DCF VALUATION MEMO', margin, 11);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  const tickerTitle = `${payload.ticker ? payload.ticker.toUpperCase() : 'BEI'} · ${payload.companyName || 'Valuasi Model DCF'} · Sektor: ${payload.sector || 'Pasar Modal'}`;
  doc.text(tickerTitle, margin, 18);

  const dateStr = payload.generatedDate || new Date().toLocaleDateString('id-ID', { dateStyle: 'long' });
  doc.text(`Tanggal Laporan: ${dateStr}`, margin, 23);

  // Rating Badge in Header
  doc.setFillColor(2, 132, 199); // Blue
  doc.roundedRect(pageWidth - margin - 52, 6, 52, 16, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('REKOMENDASI PORTOFOLIO:', pageWidth - margin - 50, 11);
  doc.setFontSize(9.5);
  doc.text(payload.advice.stance, pageWidth - margin - 50, 18);

  let y = 34;

  // 2. Executive Key Valuation Metrics (4 Boxes)
  const boxW = (contentWidth - 9) / 4;
  const metrics = [
    { label: 'HARGA PASAR ACUAN', val: `Rp${payload.inputs.marketPrice.toLocaleString('id-ID')}` },
    { label: 'NILAI WAJAR EKSPEKTASI E[V]', val: `Rp${Math.round(payload.expectedPrice || 0).toLocaleString('id-ID')}` },
    {
      label: 'MARGIN OF SAFETY (MOS)',
      val: `${payload.advice.mosPct >= 0 ? '+' : ''}${payload.advice.mosPct.toFixed(1)}%`,
    },
    { label: 'PENYESUAIAN BOBOT', val: payload.advice.deltaWeightRange },
  ];

  metrics.forEach((m, idx) => {
    const x = margin + idx * (boxW + 3);
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(x, y, boxW, 16, 1.5, 1.5, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, y, boxW, 16, 1.5, 1.5, 'S');

    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(m.label, x + 3, y + 5);

    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(m.val, x + 3, y + 12);
  });

  y += 20;

  // 3. Executive Thesis & Portfolio Strategy
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('1. EKSEKUSI & TESIS ALOKASI PORTOFOLIO', margin, y);
  y += 4;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  const narrativeText = `${payload.advice.recommendedAction} ${payload.advice.rationale} Titik stop-loss batas bawah ditetapkan pada Rp${payload.advice.stopLossPrice.toLocaleString('id-ID')} untuk proteksi penurunan modal ekstrim, dengan target take-profit terdekat pada Rp${payload.advice.targetTakeProfitPrice.toLocaleString('id-ID')}.`;
  const splitNarrative = doc.splitTextToSize(narrativeText, contentWidth);
  doc.text(splitNarrative, margin, y);
  y += splitNarrative.length * 3.8 + 4;

  // 4. Multi-Scenario Matrix Table
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('2. PERBANDINGAN MULTI-SKENARIO VALUASI (BULL, BASE, BEAR)', margin, y);
  y += 2;

  const scenarioRows = payload.scenarios.map((sc) => {
    const up = sc.output.upsidePct;
    return [
      sc.label,
      `${payload.weights[sc.id]}%`,
      `${sc.inputs.waccPct.toFixed(2)}%`,
      `${sc.inputs.fcfGrowthPct.toFixed(1)}%`,
      `${sc.inputs.terminalGrowthPct.toFixed(2)}%`,
      sc.output.intrinsicPrice ? `Rp${Math.round(sc.output.intrinsicPrice).toLocaleString('id-ID')}` : '—',
      up !== null ? `${up >= 0 ? '+' : ''}${up.toFixed(1)}%` : '—',
    ];
  });

  scenarioRows.push([
    'Ekspektasi Probabilitas (E[V])',
    '100%',
    `${payload.inputs.waccPct.toFixed(2)}%`,
    `${payload.inputs.fcfGrowthPct.toFixed(1)}%`,
    `${payload.inputs.terminalGrowthPct.toFixed(2)}%`,
    `Rp${Math.round(payload.expectedPrice || 0).toLocaleString('id-ID')}`,
    `${payload.advice.mosPct >= 0 ? '+' : ''}${payload.advice.mosPct.toFixed(1)}%`,
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Skenario', 'Bobot', 'WACC', 'FCF Growth', 'Terminal g', 'Nilai Wajar', 'Upside (MOS)']],
    body: scenarioRows,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // 5. 5-Year Cash Flow Projections Table
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('3. PROYEKSI ARUS KAS BEBAS 5 TAHUN & TERMINAL VALUE', margin, y);
  y += 2;

  const cashFlowRows = payload.output.rows.map((r) => [
    `Tahun ${r.year}`,
    `Rp${Math.round(r.fcfNominalB).toLocaleString('id-ID')} M`,
    r.discountFactor.toFixed(4),
    `Rp${Math.round(r.pvFcfB).toLocaleString('id-ID')} M`,
  ]);

  cashFlowRows.push([
    'Terminal Value (TV)',
    `Rp${Math.round(payload.output.terminalValueNominalB).toLocaleString('id-ID')} M`,
    Math.pow(1 + payload.inputs.waccPct / 100, -5).toFixed(4),
    `Rp${Math.round(payload.output.pvTerminalValueB).toLocaleString('id-ID')} M`,
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Periode Proyeksi', 'Nominal Arus Kas (FCF)', 'Discount Factor', 'Present Value (PV)']],
    body: cashFlowRows,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.8, textColor: [30, 41, 59] },
    headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // 6. Balance Sheet Reconciliation Strip
  const reconItems = [
    { label: 'PV Arus Kas 5 Tahun', val: `Rp${Math.round(payload.output.sumPvFcfB).toLocaleString('id-ID')} M` },
    { label: 'PV Terminal Value', val: `Rp${Math.round(payload.output.pvTerminalValueB).toLocaleString('id-ID')} M` },
    { label: 'Enterprise Value (EV)', val: `Rp${Math.round(payload.output.enterpriseValueB).toLocaleString('id-ID')} M` },
    { label: 'Utang Bersih', val: `Rp${Math.round(payload.inputs.netDebtB).toLocaleString('id-ID')} M` },
    { label: 'Nilai Ekuitas', val: `Rp${Math.round(payload.output.equityValueB).toLocaleString('id-ID')} M` },
  ];

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('4. REKONSILIASI NERACA & NILAI EKUITAS PER LEMBAR:', margin, y);
  y += 4;

  const reconW = contentWidth / 5;
  reconItems.forEach((it, i) => {
    const rx = margin + i * reconW;
    doc.setFillColor(241, 245, 249);
    doc.rect(rx, y, reconW - 2, 10, 'F');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(it.label, rx + 2, y + 3.5);
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(it.val, rx + 2, y + 8);
  });

  y += 15;

  // 7. Footer / Disclaimer
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);

  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'DISCLAIMER: Laporan ini diterbitkan secara otomatis oleh WealthRio Financial Intelligence untuk tujuan edukasi & riset pasar modal. Bukan rekomendasi transaksi sepihak.',
    margin,
    pageHeight - 9
  );
  doc.text(`Halaman 1 dari 1 · Dicetak: ${new Date().toISOString()}`, pageWidth - margin - 45, pageHeight - 9);

  // Trigger Save
  const safeTicker = (payload.ticker || 'IDX').toUpperCase().replace(/[^A-Z0-9]/g, '');
  doc.save(`WealthRio_DCF_Report_${safeTicker}.pdf`);
}
