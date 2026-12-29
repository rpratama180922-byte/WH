import { loadCdnLibrary } from './cdnLoader.ts';

export interface JsPdfLike {
  internal: {
    pageSize: {
      getWidth: () => number;
      getHeight: () => number;
    };
  };
  setFillColor: (...args: number[]) => JsPdfLike;
  setDrawColor: (...args: number[]) => JsPdfLike;
  setTextColor: (...args: number[]) => JsPdfLike;
  setLineWidth: (width: number) => JsPdfLike;
  setFontSize: (size: number) => JsPdfLike;
  setFont: (fontName: string, fontStyle?: string) => JsPdfLike;
  rect: (x: number, y: number, w: number, h: number, style?: string) => JsPdfLike;
  roundedRect: (x: number, y: number, w: number, h: number, rx: number, ry: number, style?: string) => JsPdfLike;
  line: (x1: number, y1: number, x2: number, y2: number) => JsPdfLike;
  text: (text: string | string[], x: number, y: number, options?: Record<string, unknown>) => JsPdfLike;
  splitTextToSize: (text: string, maxLen: number, options?: Record<string, unknown>) => string[];
  addImage: (imageData: string, format: string, x: number, y: number, w: number, h: number, alias?: string, compression?: string) => JsPdfLike;
  addPage: (format?: string | number[], orientation?: 'p' | 'portrait' | 'l' | 'landscape') => JsPdfLike;
  setPage: (pageNumber: number) => JsPdfLike;
  getNumberOfPages: () => number;
  getTextWidth: (text: string) => number;
  save: (filename: string) => void;
  lastAutoTable?: { finalY: number };
  [key: string]: unknown;
}

export type JsPdfConstructor = new (options?: Record<string, unknown>) => JsPdfLike;
export type AutoTableFn = (doc: JsPdfLike, options: Record<string, unknown>) => void;

export async function loadJsPdf(): Promise<{ jsPDF: JsPdfConstructor }> {
  const mod = await loadCdnLibrary<{ jsPDF?: JsPdfConstructor; default?: JsPdfConstructor }>('jspdf');
  const jsPDF = mod.jsPDF ?? mod.default;
  if (!jsPDF) {
    throw new Error('Modul jsPDF dari CDN tidak menyediakan konstruktor jsPDF.');
  }
  return { jsPDF };
}

export async function loadPdfWithAutoTable(): Promise<{
  jsPDF: JsPdfConstructor;
  autoTable: AutoTableFn;
}> {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    loadJsPdf(),
    loadCdnLibrary<{ autoTable?: AutoTableFn; default?: AutoTableFn }>('jspdfAutotable'),
  ]);
  const autoTable = autoTableMod.autoTable ?? autoTableMod.default;
  if (!autoTable) {
    throw new Error('Modul jspdf-autotable dari CDN tidak menyediakan fungsi autoTable.');
  }
  return { jsPDF, autoTable };
}
