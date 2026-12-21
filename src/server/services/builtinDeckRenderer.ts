/**
 * Zero-dependency built-in OOXML (.pptx + .xlsx) deck renderer.
 *
 * Used automatically when the optional Python `hire-your-mck` runtime
 * (resources/python-deck or system pip install) is unavailable — e.g. in
 * Cloud Run / AI Studio / Linux containers without pip.
 *
 * Strict evidence guarantee:
 * - Numeric data_points are rendered verbatim from the converted storyline spec.
 * - Missing / placeholder points are rendered as "?" with the explicit
 *   "ILLUSTRATIVE — DATA NEEDED" sticker banner. No numbers are invented.
 */
import fs from 'node:fs';
import path from 'node:path';
import { HIRE_STICKER, type HireCheckItem, type HireQaReport } from '../../lib/deckIntelligence/hireSpec.ts';

interface ThemePalette {
  name: string;
  primary: string;      // dark hero / header accent (RRGGBB)
  secondary: string;    // accent bar / highlight
  bg: string;           // light slide canvas
  surface: string;      // card fill
  tint: string;         // subtle tinted fill for zebra rows / strips
  border: string;       // hairline divider / border
  text: string;         // primary body ink
  muted: string;        // secondary caption ink
  positive: string;     // verified / observed accent
  stickerBg: string;    // placeholder banner fill
  stickerText: string;  // placeholder banner ink
  onPrimary: string;    // text on primary bg
}

const DECK_THEMES: Record<string, ThemePalette> = {
  navy: {
    name: 'Navy',
    primary: '0F2544',
    secondary: '1D4ED8',
    bg: 'F8FAFC',
    surface: 'FFFFFF',
    tint: 'EEF2FF',
    border: 'CBD5E1',
    text: '0F172A',
    muted: '475569',
    positive: '059669',
    stickerBg: 'FEF3C7',
    stickerText: '92400E',
    onPrimary: 'FFFFFF',
  },
  crimson: {
    name: 'Crimson',
    primary: '7F1D1D',
    secondary: 'DC2626',
    bg: 'FFFBFB',
    surface: 'FFFFFF',
    tint: 'FEF2F2',
    border: 'FECACA',
    text: '1F2937',
    muted: '6B7280',
    positive: '059669',
    stickerBg: 'FEF3C7',
    stickerText: '92400E',
    onPrimary: 'FFFFFF',
  },
  forest: {
    name: 'Forest',
    primary: '064E3B',
    secondary: '059669',
    bg: 'F6FBF9',
    surface: 'FFFFFF',
    tint: 'ECFDF5',
    border: 'A7F3D0',
    text: '0F172A',
    muted: '475569',
    positive: '047857',
    stickerBg: 'FEF3C7',
    stickerText: '92400E',
    onPrimary: 'FFFFFF',
  },
  mono: {
    name: 'Mono',
    primary: '18181B',
    secondary: '52525B',
    bg: 'FAFAFA',
    surface: 'FFFFFF',
    tint: 'F4F4F5',
    border: 'D4D4D8',
    text: '09090B',
    muted: '52525B',
    positive: '15803D',
    stickerBg: 'FEF3C7',
    stickerText: '92400E',
    onPrimary: 'FFFFFF',
  },
  vivid: {
    name: 'Vivid',
    primary: '312E81',
    secondary: '7C3AED',
    bg: 'F8F7FF',
    surface: 'FFFFFF',
    tint: 'F5F3FF',
    border: 'DDD6FE',
    text: '1E1B4B',
    muted: '4C1D95',
    positive: '059669',
    stickerBg: 'FEF3C7',
    stickerText: '92400E',
    onPrimary: 'FFFFFF',
  },
  slate: {
    name: 'Slate',
    primary: '1E293B',
    secondary: '0284C7',
    bg: 'F1F5F9',
    surface: 'FFFFFF',
    tint: 'E0F2FE',
    border: 'CBD5E1',
    text: '0F172A',
    muted: '475569',
    positive: '059669',
    stickerBg: 'FEF3C7',
    stickerText: '92400E',
    onPrimary: 'FFFFFF',
  },
  terracotta: {
    name: 'Terracotta',
    primary: '7C2D12',
    secondary: 'EA580C',
    bg: 'FFFBF7',
    surface: 'FFFFFF',
    tint: 'FFF7ED',
    border: 'FED7AA',
    text: '1C1917',
    muted: '57534E',
    positive: '15803D',
    stickerBg: 'FEF3C7',
    stickerText: '92400E',
    onPrimary: 'FFFFFF',
  },
};

const SLIDE_W = 12_192_000; // 13.333 in (16:9)
const SLIDE_H = 6_858_000;  // 7.500 in (16:9)
const IN = 914_400;         // 1 inch in EMU

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipStore(files: Array<{ path: string; content: string }>): Buffer {
  const encoder = new TextEncoder();
  const entries: Array<{ nameBytes: Uint8Array; dataBytes: Uint8Array; crc: number; offset: number }> = [];
  let totalLocalSize = 0;

  for (const f of files) {
    const nameBytes = encoder.encode(f.path);
    const dataBytes = encoder.encode(f.content);
    const crc = crc32(dataBytes);
    entries.push({ nameBytes, dataBytes, crc, offset: totalLocalSize });
    totalLocalSize += 30 + nameBytes.length + dataBytes.length;
  }

  let centralDirSize = 0;
  for (const e of entries) {
    centralDirSize += 46 + e.nameBytes.length;
  }

  const out = new Uint8Array(totalLocalSize + centralDirSize + 22);
  const view = new DataView(out.buffer);
  let pos = 0;

  for (const e of entries) {
    view.setUint32(pos, 0x04034b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 0x0800, true);
    view.setUint16(pos + 8, 0, true);
    view.setUint16(pos + 10, 0, true);
    view.setUint16(pos + 12, 0x5421, true);
    view.setUint32(pos + 14, e.crc, true);
    view.setUint32(pos + 18, e.dataBytes.length, true);
    view.setUint32(pos + 22, e.dataBytes.length, true);
    view.setUint16(pos + 26, e.nameBytes.length, true);
    view.setUint16(pos + 28, 0, true);
    pos += 30;
    out.set(e.nameBytes, pos);
    pos += e.nameBytes.length;
    out.set(e.dataBytes, pos);
    pos += e.dataBytes.length;
  }

  const centralStart = pos;
  for (const e of entries) {
    view.setUint32(pos, 0x02014b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 20, true);
    view.setUint16(pos + 8, 0x0800, true);
    view.setUint16(pos + 10, 0, true);
    view.setUint16(pos + 12, 0, true);
    view.setUint16(pos + 14, 0x5421, true);
    view.setUint32(pos + 16, e.crc, true);
    view.setUint32(pos + 20, e.dataBytes.length, true);
    view.setUint32(pos + 24, e.dataBytes.length, true);
    view.setUint16(pos + 28, e.nameBytes.length, true);
    view.setUint16(pos + 30, 0, true);
    view.setUint16(pos + 32, 0, true);
    view.setUint16(pos + 34, 0, true);
    view.setUint16(pos + 36, 0, true);
    view.setUint32(pos + 38, 0, true);
    view.setUint32(pos + 42, e.offset, true);
    pos += 46;
    out.set(e.nameBytes, pos);
    pos += e.nameBytes.length;
  }

  view.setUint32(pos, 0x06054b50, true);
  view.setUint16(pos + 4, 0, true);
  view.setUint16(pos + 6, 0, true);
  view.setUint16(pos + 8, entries.length, true);
  view.setUint16(pos + 10, entries.length, true);
  view.setUint32(pos + 12, centralDirSize, true);
  view.setUint32(pos + 16, centralStart, true);
  view.setUint16(pos + 20, 0, true);

  return Buffer.from(out.buffer, out.byteOffset, out.byteLength);
}

function xmlEsc(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function emu(inches: number): number {
  return Math.round(inches * IN);
}

function pt(sizePt: number): number {
  return Math.round(sizePt * 100);
}

function clip(text: unknown, limit: number): string {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  return s.length <= limit ? s : `${s.slice(0, Math.max(0, limit - 1)).trimEnd()}\u2026`;
}

function formatDataPointValue(dp: Record<string, any> | undefined): string {
  if (!dp || typeof dp.value !== 'number' || !Number.isFinite(dp.value)) return '?';
  const unit = String(dp.unit || '').trim();
  const decimals = typeof dp.decimals === 'number' ? dp.decimals : 2;
  if (unit === '%') {
    return `${(dp.value * 100).toFixed(decimals)}%`;
  }
  if (unit.endsWith(' %')) {
    const prefix = unit.slice(0, -2).trim();
    return `${prefix ? `${prefix} ` : ''}${(dp.value * 100).toFixed(decimals)}%`;
  }
  const numStr = Math.abs(dp.value) >= 1000
    ? dp.value.toLocaleString('en-US', { maximumFractionDigits: decimals })
    : Number.isInteger(dp.value)
      ? String(dp.value)
      : dp.value.toFixed(decimals);
  if (unit === 'x' || unit === 'pp') return `${numStr}${unit}`;
  return unit ? `${unit} ${numStr}` : numStr;
}

function countPlaceholderPoints(slides: Array<Record<string, any>>): number {
  let count = 0;
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const rec = node as Record<string, unknown>;
    if (rec.placeholder === true) count += 1;
    Object.values(rec).forEach(walk);
  };
  walk(slides);
  return count;
}

export function validateHireSpecBuiltin(hireSpec: Record<string, any>): { qa: HireQaReport; log: string } {
  const fails: HireCheckItem[] = [];
  const warns: HireCheckItem[] = [];
  let passCount = 0;
  const lines: string[] = ['[WealthRio Built-in OOXML QA Engine — active fallback without Python hire-your-mck]'];

  const pass = (rule: string, detail: string) => {
    passCount += 1;
    lines.push(`[PASS ] ${rule} ${detail}`);
  };
  const warn = (rule: string, detail: string) => {
    warns.push({ rule, detail });
    lines.push(`[WARN ] ${rule} ${detail}`);
  };
  const fail = (rule: string, detail: string) => {
    fails.push({ rule, detail });
    lines.push(`[FAIL ] ${rule} ${detail}`);
  };

  if (String(hireSpec?.spec_version) === '0.1' && hireSpec?.meta && Array.isArray(hireSpec?.slides) && hireSpec.slides.length > 0) {
    pass('schema', `spec_version=0.1, ${hireSpec.slides.length} slide(s)`);
  } else {
    fail('schema', 'Spec must contain spec_version="0.1", meta object, and non-empty slides array.');
  }

  const dpMap = new Map<string, Record<string, any>>();
  for (const dp of (Array.isArray(hireSpec?.data_points) ? hireSpec.data_points : []) as Array<Record<string, any>>) {
    if (dp?.id) dpMap.set(String(dp.id), dp);
  }
  const sourceIds = new Set<string>(
    ((Array.isArray(hireSpec?.sources) ? hireSpec.sources : []) as Array<Record<string, any>>)
      .map((s) => String(s?.id || ''))
      .filter(Boolean)
  );

  let badRefs = 0;
  let badSources = 0;
  for (const dp of dpMap.values()) {
    if (dp.source_id && !sourceIds.has(String(dp.source_id))) badSources += 1;
  }
  const walkPoints = (obj: unknown) => {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
      obj.forEach(walkPoints);
      return;
    }
    const rec = obj as Record<string, unknown>;
    if (typeof rec.data_ref === 'string' && !dpMap.has(rec.data_ref)) badRefs += 1;
    Object.values(rec).forEach(walkPoints);
  };
  walkPoints(hireSpec?.slides);

  if (badRefs === 0) pass('data_refs', `${dpMap.size} data point reference(s) valid`);
  else fail('data_refs', `${badRefs} unresolved data_ref(s) found`);

  if (badSources === 0) pass('sources', `${sourceIds.size} source(s) traced`);
  else fail('sources', `${badSources} data point(s) reference missing source_id`);

  const slides: Array<Record<string, any>> = Array.isArray(hireSpec?.slides) ? hireSpec.slides : [];
  const placeholderSlides = slides.filter((s) => s?.status === 'drafted' || s?.sticker).length;
  const placeholderPoints = countPlaceholderPoints(slides);
  if (placeholderSlides > 0 || placeholderPoints > 0) {
    warn('placeholders', `${placeholderPoints} missing data point(s) across ${placeholderSlides} slide(s) flagged with "${HIRE_STICKER}"`);
  } else {
    pass('placeholders', 'no missing data placeholders');
  }

  const execItems = Array.isArray(hireSpec?.storyline?.exec_summary) ? hireSpec.storyline.exec_summary : [];
  if (execItems.length > 0) pass('storyline', `${execItems.length} executive summary pillar(s)`);
  else warn('storyline', 'executive summary is empty');

  const status: 'pass' | 'warn' | 'fail' = fails.length > 0 ? 'fail' : warns.length > 0 ? 'warn' : 'pass';
  const summary = `${fails.length} fail · ${warns.length} warn · ${passCount} pass (builtin-ooxml)`;
  lines.push(summary);

  return {
    qa: {
      status,
      passed: fails.length === 0,
      schemaValid: !fails.some((f) => f.rule === 'schema'),
      failCount: fails.length,
      warnCount: warns.length,
      passCount,
      fails,
      warns,
      summary,
    },
    log: lines.join('\n'),
  };
}

interface TextRunOptions {
  sizePt?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  font?: string;
}

function makeParagraph(
  text: string,
  opts: TextRunOptions & {
    align?: 'l' | 'ctr' | 'r';
    spaceAfterPt?: number;
    lineSpacingPct?: number;
    bullet?: boolean;
    bulletColor?: string;
  } = {}
): string {
  const {
    sizePt = 12,
    color = '0F172A',
    bold = false,
    italic = false,
    font = 'Calibri',
    align = 'l',
    spaceAfterPt = 4,
    lineSpacingPct = 115,
    bullet = false,
    bulletColor,
  } = opts;
  const pPr =
    `<a:pPr algn="${align}"${bullet ? ` marL="${emu(0.28)}" indent="-${emu(0.2)}"` : ''}>` +
    `<a:lnSpc><a:spcPct val="${lineSpacingPct * 1000}"/></a:lnSpc>` +
    (spaceAfterPt > 0 ? `<a:spcAft><a:spcPts val="${pt(spaceAfterPt)}"/></a:spcAft>` : '') +
    (bullet ? `<a:buClr><a:srgbClr val="${bulletColor || color}"/></a:buClr><a:buChar char="▪"/>` : '<a:buNone/>') +
    '</a:pPr>';
  const rPr =
    `<a:rPr lang="en-US" sz="${pt(sizePt)}" b="${bold ? 1 : 0}" i="${italic ? 1 : 0}" dirty="0">` +
    `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>` +
    `<a:latin typeface="${xmlEsc(font)}"/>` +
    '</a:rPr>';
  return `<a:p>${pPr}<a:r>${rPr}<a:t>${xmlEsc(text)}</a:t></a:r><a:endParaRPr lang="en-US" sz="${pt(sizePt)}"/></a:p>`;
}

function makeRect(
  id: number,
  name: string,
  xIn: number,
  yIn: number,
  wIn: number,
  hIn: number,
  opts: {
    fill?: string;
    border?: string;
    borderPt?: number;
    paragraphs?: string[];
    anchor?: 't' | 'ctr' | 'b';
    padIn?: number;
    padLR?: number;
    padTB?: number;
    round?: boolean;
    adj?: number;
  } = {}
): string {
  const padL = emu(opts.padLR ?? opts.padIn ?? 0.08);
  const padT = emu(opts.padTB ?? opts.padIn ?? 0.08);
  const fillXml = opts.fill ? `<a:solidFill><a:srgbClr val="${opts.fill}"/></a:solidFill>` : '<a:noFill/>';
  const lnXml = opts.border
    ? `<a:ln w="${Math.round((opts.borderPt ?? 0.75) * 12700)}"><a:solidFill><a:srgbClr val="${opts.border}"/></a:solidFill></a:ln>`
    : '<a:ln><a:noFill/></a:ln>';
  const geom = opts.round ? 'roundRect' : 'rect';
  const avLst = opts.round ? `<a:avLst><a:gd name="adj" fmla="val ${opts.adj ?? 5000}"/></a:avLst>` : '<a:avLst/>';
  const paras = (opts.paragraphs && opts.paragraphs.length > 0 ? opts.paragraphs : ['<a:p><a:endParaRPr lang="en-US"/></a:p>']).join('');
  return (
    `<p:sp>` +
    `<p:nvSpPr><p:cNvPr id="${id}" name="${xmlEsc(name)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>` +
    `<p:spPr>` +
    `<a:xfrm><a:off x="${emu(xIn)}" y="${emu(yIn)}"/><a:ext cx="${emu(wIn)}" cy="${emu(hIn)}"/></a:xfrm>` +
    `<a:prstGeom prst="${geom}">${avLst}</a:prstGeom>` +
    fillXml +
    lnXml +
    `</p:spPr>` +
    `<p:txBody>` +
    `<a:bodyPr wrap="square" lIns="${padL}" rIns="${padL}" tIns="${padT}" bIns="${padT}" anchor="${opts.anchor ?? 't'}"/>` +
    `<a:lstStyle/>` +
    paras +
    `</p:txBody>` +
    `</p:sp>`
  );
}

function makeTable(
  id: number,
  name: string,
  xIn: number,
  yIn: number,
  colWidths: number[],
  headerLabels: string[],
  rows: Array<{ cells: Array<{ text: string; bg: string; color: string; bold?: boolean; align?: 'l' | 'ctr' | 'r' }> }>,
  pal: ThemePalette,
  rowH: number
): string {
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  const gridCols = colWidths.map((w) => `<a:gridCol w="${emu(w)}"/>`).join('');
  const makeCell = (text: string, opts: { bg: string; color: string; bold?: boolean; sizePt?: number; align?: 'l' | 'ctr' | 'r' }) =>
    `<a:tc>` +
    `<a:txBody><a:bodyPr lIns="${emu(0.08)}" rIns="${emu(0.08)}" tIns="${emu(0.04)}" bIns="${emu(0.04)}" anchor="ctr"/><a:lstStyle/>` +
    makeParagraph(text, { sizePt: opts.sizePt ?? 9.5, color: opts.color, bold: opts.bold, align: opts.align ?? 'l', spaceAfterPt: 0, lineSpacingPct: 108 }) +
    `</a:txBody>` +
    `<a:tcPr marL="${emu(0.06)}" marR="${emu(0.06)}">` +
    `<a:lnL w="6350"><a:solidFill><a:srgbClr val="${pal.border}"/></a:solidFill></a:lnL>` +
    `<a:lnR w="6350"><a:solidFill><a:srgbClr val="${pal.border}"/></a:solidFill></a:lnR>` +
    `<a:lnT w="6350"><a:solidFill><a:srgbClr val="${pal.border}"/></a:solidFill></a:lnT>` +
    `<a:lnB w="6350"><a:solidFill><a:srgbClr val="${pal.border}"/></a:solidFill></a:lnB>` +
    `<a:solidFill><a:srgbClr val="${opts.bg}"/></a:solidFill>` +
    `</a:tcPr></a:tc>`;

  const xmlRows: string[] = [
    `<a:tr h="${emu(rowH)}">` +
      headerLabels.map((lbl) => makeCell(clip(lbl, 44), { bg: pal.primary, color: pal.onPrimary, bold: true, sizePt: 10 })).join('') +
      `</a:tr>`,
  ];
  for (const r of rows) {
    xmlRows.push(
      `<a:tr h="${emu(rowH)}">` +
        r.cells.map((c) => makeCell(c.text, { bg: c.bg, color: c.color, bold: c.bold, align: c.align })).join('') +
        `</a:tr>`
    );
  }
  const tableH = rowH * (rows.length + 1);
  return (
    `<p:graphicFrame>` +
    `<p:nvGraphicFramePr><p:cNvPr id="${id}" name="${xmlEsc(name)}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>` +
    `<p:xfrm><a:off x="${emu(xIn)}" y="${emu(yIn)}"/><a:ext cx="${emu(totalW)}" cy="${emu(tableH)}"/></p:xfrm>` +
    `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">` +
    `<a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>${gridCols}</a:tblGrid>${xmlRows.join('')}</a:tbl>` +
    `</a:graphicData></a:graphic></p:graphicFrame>`
  );
}

function makeHeaderAndFooter(
  nextId: () => number,
  pal: ThemePalette,
  meta: Record<string, any>,
  leadText: string,
  slideIdx: number,
  totalSlides: number,
  eyebrowRight?: string,
  sticker?: string
): string {
  const parts: string[] = [];
  parts.push(makeRect(nextId(), 'AccentBar', 0, 0, 13.333, 0.1, { fill: pal.primary }));
  parts.push(makeRect(nextId(), 'AccentSub', 0, 0.1, 3.6, 0.045, { fill: pal.secondary }));

  parts.push(
    makeRect(nextId(), 'Eyebrow', 0.55, 0.23, 8.5, 0.26, {
      padIn: 0,
      paragraphs: [
        makeParagraph(`${meta.company_name || 'WealthRio'}  |  ${meta.subtitle || 'Investment Research'}`, {
          sizePt: 9.5,
          color: pal.secondary,
          bold: true,
          spaceAfterPt: 0,
        }),
      ],
    })
  );

  if (sticker) {
    parts.push(
      makeRect(nextId(), 'Sticker', 9.2, 0.21, 3.58, 0.3, {
        fill: pal.stickerBg,
        border: pal.stickerText,
        borderPt: 0.9,
        anchor: 'ctr',
        padIn: 0.04,
        round: true,
        adj: 14000,
        paragraphs: [
          makeParagraph(sticker, { sizePt: 8.2, color: pal.stickerText, bold: true, align: 'ctr', spaceAfterPt: 0 }),
        ],
      })
    );
  } else if (eyebrowRight) {
    parts.push(
      makeRect(nextId(), 'EyebrowTag', 10.2, 0.21, 2.58, 0.27, {
        fill: pal.tint,
        border: pal.border,
        borderPt: 0.6,
        anchor: 'ctr',
        padIn: 0.03,
        round: true,
        adj: 14000,
        paragraphs: [
          makeParagraph(eyebrowRight, { sizePt: 8.2, color: pal.primary, bold: true, align: 'ctr', spaceAfterPt: 0 }),
        ],
      })
    );
  }

  parts.push(
    makeRect(nextId(), 'Title', 0.55, 0.52, 12.23, 0.78, {
      padIn: 0,
      anchor: 'ctr',
      paragraphs: [makeParagraph(clip(leadText, 165), { sizePt: 18.5, color: pal.text, bold: true, spaceAfterPt: 0, lineSpacingPct: 112 })],
    })
  );

  parts.push(makeRect(nextId(), 'HeaderRule', 0.55, 1.34, 12.23, 0.015, { fill: pal.border }));
  parts.push(makeRect(nextId(), 'HeaderRuleAccent', 0.55, 1.34, 1.65, 0.03, { fill: pal.secondary }));

  parts.push(makeRect(nextId(), 'FooterRule', 0.55, 6.96, 12.23, 0.012, { fill: pal.border }));
  parts.push(
    makeRect(nextId(), 'FooterLeft', 0.55, 7.03, 10.4, 0.28, {
      padIn: 0,
      paragraphs: [
        makeParagraph(
          `${meta.confidentiality || 'WealthRio internal research — evidence-based, no fabricated figures'}  •  ${meta.date || ''}  •  Built-in OOXML`,
          { sizePt: 8.2, color: pal.muted, spaceAfterPt: 0 }
        ),
      ],
    })
  );
  parts.push(
    makeRect(nextId(), 'FooterPage', 11.2, 7.03, 1.58, 0.28, {
      padIn: 0,
      paragraphs: [makeParagraph(`${slideIdx} / ${totalSlides}`, { sizePt: 8.5, color: pal.muted, bold: true, align: 'r', spaceAfterPt: 0 })],
    })
  );

  return parts.join('');
}

interface SlideStats {
  dataPointsCount: number;
  sourcesCount: number;
  missingCount: number;
  contentSlidesCount: number;
}

function buildSlideXml(
  slide: Record<string, any>,
  slideIdx: number,
  totalSlides: number,
  meta: Record<string, any>,
  storyline: Record<string, any>,
  dpMap: Map<string, Record<string, any>>,
  sources: Array<Record<string, any>>,
  stats: SlideStats,
  pal: ThemePalette
): string {
  let shapeId = 2;
  const nextId = () => shapeId++;
  const role = String(slide.role || 'content');
  const leadText = String(slide.lead_message?.text || meta.title || 'WealthRio Research');
  const sticker = slide.sticker ? String(slide.sticker) : undefined;
  const shapes: string[] = [];
  let slideBg = pal.bg;

  if (role === 'cover') {
    slideBg = pal.primary;
    // Geometric right-side architectural panel for modern boardroom cover
    shapes.push(makeRect(nextId(), 'CoverPanelRight', 9.9, 0, 3.433, 7.5, { fill: pal.secondary }));
    shapes.push(makeRect(nextId(), 'CoverAccent', 0.72, 1.25, 1.5, 0.09, { fill: pal.secondary }));
    shapes.push(
      makeRect(nextId(), 'CoverBrand', 0.72, 1.56, 8.7, 0.36, {
        padIn: 0,
        paragraphs: [
          makeParagraph(`${meta.company_name || 'WealthRio'}  •  ${meta.subtitle || 'Investment Intelligence Deck'}`, {
            sizePt: 12,
            color: 'E2E8F0',
            bold: true,
            spaceAfterPt: 0,
          }),
        ],
      })
    );
    shapes.push(
      makeRect(nextId(), 'CoverTitle', 0.72, 2.1, 8.8, 2.2, {
        padIn: 0,
        anchor: 't',
        paragraphs: [makeParagraph(clip(meta.title || leadText, 140), { sizePt: 34, color: pal.onPrimary, bold: true, spaceAfterPt: 0, lineSpacingPct: 112 })],
      })
    );
    shapes.push(
      makeRect(nextId(), 'CoverPurpose', 0.72, 4.45, 8.6, 1.15, {
        padIn: 0,
        paragraphs: [
          makeParagraph(clip(storyline.governing_thought || meta.purpose || '', 240), {
            sizePt: 13.5,
            color: 'E2E8F0',
            italic: true,
            spaceAfterPt: 0,
            lineSpacingPct: 122,
          }),
        ],
      })
    );
    shapes.push(makeRect(nextId(), 'CoverRule', 0.72, 6.18, 8.65, 0.018, { fill: '64748B' }));
    shapes.push(
      makeRect(nextId(), 'CoverMeta', 0.72, 6.32, 8.65, 0.48, {
        padIn: 0,
        paragraphs: [
          makeParagraph(
            `Audience: ${meta.audience || 'Investment Committee'}   |   Date: ${meta.date || new Date().toISOString().slice(0, 10)}   |   Theme: ${pal.name}`,
            { sizePt: 10, color: 'CBD5E1', spaceAfterPt: 0 }
          ),
        ],
      })
    );

    // Real snapshot counts on the right panel (strictly derived from spec, zero fabrication)
    const rightCards = [
      { label: 'DATA POINTS', value: String(stats.dataPointsCount) },
      { label: 'TRACED SOURCES', value: String(stats.sourcesCount) },
      { label: 'DATA GAPS FLAGGED', value: String(stats.missingCount) },
      { label: 'TOTAL SLIDES', value: String(totalSlides) },
    ];
    shapes.push(
      makeRect(nextId(), 'CoverStatsHead', 10.35, 1.45, 2.55, 0.36, {
        padIn: 0,
        paragraphs: [makeParagraph('EVIDENCE SNAPSHOT', { sizePt: 9.5, color: 'E2E8F0', bold: true, spaceAfterPt: 0 })],
      })
    );
    rightCards.forEach((c, idx) => {
      const y = 1.96 + idx * 1.08;
      shapes.push(
        makeRect(nextId(), `CoverStat${idx + 1}`, 10.35, y, 2.55, 0.9, {
          fill: pal.primary,
          round: true,
          adj: 10000,
          padLR: 0.14,
          padTB: 0.08,
          anchor: 'ctr',
          paragraphs: [
            makeParagraph(c.value, { sizePt: 22, color: pal.onPrimary, bold: true, spaceAfterPt: 1, lineSpacingPct: 100 }),
            makeParagraph(c.label, { sizePt: 8, color: 'CBD5E1', bold: true, spaceAfterPt: 0, lineSpacingPct: 100 }),
          ],
        })
      );
    });
  } else if (role === 'exec_summary') {
    shapes.push(makeHeaderAndFooter(nextId, pal, meta, leadText, slideIdx, totalSlides, 'EXECUTIVE SUMMARY', sticker));
    shapes.push(
      makeRect(nextId(), 'GoverningBox', 0.55, 1.56, 12.23, 0.94, {
        fill: pal.primary,
        round: true,
        adj: 4000,
        padLR: 0.2,
        padTB: 0.1,
        anchor: 'ctr',
        paragraphs: [
          makeParagraph('GOVERNING THOUGHT', { sizePt: 8.5, color: 'CBD5E1', bold: true, spaceAfterPt: 2, lineSpacingPct: 100 }),
          makeParagraph(clip(storyline.governing_thought || meta.purpose || '', 240), {
            sizePt: 12.5,
            color: pal.onPrimary,
            bold: true,
            spaceAfterPt: 0,
            lineSpacingPct: 115,
          }),
        ],
      })
    );

    // Compact evidence coverage bar derived strictly from spec counts
    const totalTracked = stats.dataPointsCount + stats.missingCount;
    const coveragePct = totalTracked > 0 ? Math.round((stats.dataPointsCount / totalTracked) * 100) : 0;
    const stripItems = [
      { k: 'SOURCED DATA POINTS', v: `${stats.dataPointsCount}`, col: pal.positive },
      { k: 'MISSING / DATA NEEDED', v: `${stats.missingCount}`, col: stats.missingCount > 0 ? pal.stickerText : pal.positive },
      { k: 'SOURCE COVERAGE', v: totalTracked > 0 ? `${coveragePct}%` : '—', col: pal.secondary },
      { k: 'TRACED SOURCES', v: `${stats.sourcesCount}`, col: pal.primary },
    ];
    const stripW = (12.23 - 0.18 * 3) / 4;
    stripItems.forEach((it, idx) => {
      const sx = 0.55 + idx * (stripW + 0.18);
      shapes.push(
        makeRect(nextId(), `Strip${idx + 1}`, sx, 2.66, stripW, 0.62, {
          fill: pal.surface,
          border: pal.border,
          round: true,
          adj: 8000,
          padLR: 0.12,
          padTB: 0.06,
          anchor: 'ctr',
          paragraphs: [
            makeParagraph(it.v, { sizePt: 14, color: it.col, bold: true, spaceAfterPt: 0, lineSpacingPct: 100 }),
            makeParagraph(it.k, { sizePt: 7.5, color: pal.muted, bold: true, spaceAfterPt: 0, lineSpacingPct: 100 }),
          ],
        })
      );
    });

    const items: Array<Record<string, any>> = Array.isArray(storyline.exec_summary) ? storyline.exec_summary : [];
    const maxItems = Math.min(items.length, 6);
    const cols = Math.min(3, Math.max(1, maxItems));
    const rows = Math.max(1, Math.ceil(maxItems / cols));
    const gapX = 0.24;
    const gapY = 0.2;
    const areaY = 3.48;
    const areaH = 3.24;
    const cardW = (12.23 - gapX * (cols - 1)) / cols;
    const cardH = Math.min(1.8, (areaH - gapY * (rows - 1)) / rows);

    for (let i = 0; i < maxItems; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 0.55 + col * (cardW + gapX);
      const y = areaY + row * (cardH + gapY);
      const supports = Array.isArray(items[i]?.supports) ? items[i].supports.join(', ') : '';
      shapes.push(
        makeRect(nextId(), `ExecCard${i + 1}`, x, y, cardW, cardH, {
          fill: pal.surface,
          border: pal.border,
          round: true,
          adj: 4500,
          padLR: 0.2,
          padTB: 0.12,
          paragraphs: [
            makeParagraph(`0${i + 1}  •  PILLAR`, { sizePt: 8.8, color: pal.secondary, bold: true, spaceAfterPt: 5, lineSpacingPct: 100 }),
            makeParagraph(clip(items[i]?.text || '', 190), { sizePt: 11.2, color: pal.text, spaceAfterPt: 6, lineSpacingPct: 118 }),
            ...(supports ? [makeParagraph(`Supporting slides: ${supports}`, { sizePt: 8.2, color: pal.muted, italic: true, spaceAfterPt: 0 })] : []),
          ],
        })
      );
      shapes.push(makeRect(nextId(), `ExecStripe${i + 1}`, x, y + 0.08, 0.06, cardH - 0.16, { fill: pal.secondary }));
    }
  } else if (role === 'sources_appendix') {
    shapes.push(makeHeaderAndFooter(nextId, pal, meta, leadText, slideIdx, totalSlides, 'APPENDIX • SOURCES', sticker));
    const usageCount = new Map<string, number>();
    for (const dp of dpMap.values()) {
      const sid = String(dp.source_id || '');
      if (sid) usageCount.set(sid, (usageCount.get(sid) || 0) + 1);
    }
    const list = sources.slice(0, 12);
    const rowH = Math.min(0.42, 4.9 / Math.max(2, list.length + 1));
    const tableRows = list.map((src, idx) => {
      const bg = idx % 2 === 0 ? pal.surface : pal.tint;
      const sid = String(src.id || `s${idx + 1}`);
      return {
        cells: [
          { text: sid, bg, color: pal.secondary, bold: true, align: 'ctr' as const },
          { text: clip(src.name || 'WealthRio snapshot', 66), bg, color: pal.text, bold: true },
          { text: clip(src.kind || 'user_provided', 22), bg, color: pal.muted },
          { text: clip(src.accessed || meta.date || '—', 16), bg, color: pal.muted, align: 'ctr' as const },
          { text: String(usageCount.get(sid) || 0), bg, color: pal.primary, bold: true, align: 'ctr' as const },
        ],
      };
    });
    shapes.push(
      makeTable(
        nextId(),
        'SourcesAppendixTable',
        0.55,
        1.64,
        [0.9, 5.83, 2.2, 1.8, 1.5],
        ['ID', 'Source Name', 'Kind', 'Accessed', 'Data Points'],
        tableRows,
        pal,
        rowH
      )
    );
    shapes.push(
      makeRect(nextId(), 'SourcesNote', 0.55, 6.45, 12.23, 0.36, {
        padIn: 0,
        paragraphs: [
          makeParagraph(
            `Traceability audit: ${sources.length} source(s) registered covering ${stats.dataPointsCount} numeric data point(s) and ${stats.missingCount} explicit data gap placeholder(s).`,
            { sizePt: 8.8, color: pal.muted, italic: true, spaceAfterPt: 0 }
          ),
        ],
      })
    );
  } else if (role === 'end_page') {
    shapes.push(makeHeaderAndFooter(nextId, pal, meta, leadText, slideIdx, totalSlides, 'ACTION PLAN', sticker));
    const steps: Array<Record<string, any>> = Array.isArray(storyline.next_steps) ? storyline.next_steps : [];
    const maxSteps = Math.min(steps.length, 6);
    const startY = 1.66;
    const stepH = 0.78;
    const gap = 0.14;
    for (let i = 0; i < maxSteps; i++) {
      const st = steps[i] || {};
      const y = startY + i * (stepH + gap);
      shapes.push(
        makeRect(nextId(), `StepBadge${i + 1}`, 0.55, y, 0.6, stepH, {
          fill: pal.primary,
          round: true,
          adj: 10000,
          anchor: 'ctr',
          paragraphs: [makeParagraph(String(i + 1), { sizePt: 14, color: pal.onPrimary, bold: true, align: 'ctr', spaceAfterPt: 0 })],
        })
      );
      shapes.push(
        makeRect(nextId(), `StepBody${i + 1}`, 1.26, y, 8.18, stepH, {
          fill: pal.surface,
          border: pal.border,
          round: true,
          adj: 6000,
          anchor: 'ctr',
          padLR: 0.16,
          padTB: 0.08,
          paragraphs: [makeParagraph(clip(st.action || '', 170), { sizePt: 11.8, color: pal.text, bold: true, spaceAfterPt: 0 })],
        })
      );
      shapes.push(
        makeRect(nextId(), `StepMeta${i + 1}`, 9.56, y, 3.22, stepH, {
          fill: pal.tint,
          border: pal.border,
          round: true,
          adj: 6000,
          anchor: 'ctr',
          padLR: 0.12,
          padTB: 0.06,
          paragraphs: [
            makeParagraph(clip(st.owner || 'Research / PM / Risk', 40), { sizePt: 9.5, color: pal.secondary, bold: true, spaceAfterPt: 2, lineSpacingPct: 100 }),
            makeParagraph(clip(st.timing || 'Next review cycle', 40), { sizePt: 8.8, color: pal.muted, spaceAfterPt: 0, lineSpacingPct: 100 }),
          ],
        })
      );
    }
  } else {
    const body = slide.body || {};
    const kind = String(body.kind || '');
    const badgeLabel = kind === 'kpi' ? 'KEY METRICS' : kind === 'table' ? 'EVIDENCE REGISTER' : 'ANALYSIS';
    shapes.push(makeHeaderAndFooter(nextId, pal, meta, leadText, slideIdx, totalSlides, badgeLabel, sticker));

    if (kind === 'kpi' && Array.isArray(body.items)) {
      const items: Array<Record<string, any>> = body.items.slice(0, 6);
      const cols = Math.min(2, Math.max(1, items.length));
      const rows = Math.max(1, Math.ceil(items.length / cols));
      const gapX = 0.28;
      const gapY = 0.26;
      const areaY = 1.66;
      const areaH = 4.98;
      const cardW = (12.23 - gapX * (cols - 1)) / cols;
      const cardH = Math.min(2.35, (areaH - gapY * (rows - 1)) / rows);

      items.forEach((item, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = 0.55 + col * (cardW + gapX);
        const y = areaY + row * (cardH + gapY);
        const ptObj = item?.point || {};
        const isPlaceholder = Boolean(ptObj.placeholder);
        const dp = ptObj.data_ref ? dpMap.get(String(ptObj.data_ref)) : undefined;
        const bigVal = isPlaceholder ? '?' : formatDataPointValue(dp);
        const drivers: string[] = Array.isArray(item?.drivers) ? item.drivers.slice(0, 2).map((d) => clip(d, 110)) : [];

        shapes.push(
          makeRect(nextId(), `KpiCard${i + 1}`, x, y, cardW, cardH, {
            fill: isPlaceholder ? pal.stickerBg : pal.surface,
            border: isPlaceholder ? pal.stickerText : pal.border,
            borderPt: isPlaceholder ? 1.1 : 0.75,
            round: true,
            adj: 4500,
            padLR: 0.26,
            padTB: 0.16,
            paragraphs: [
              makeParagraph(clip(item?.caption || ptObj.label || 'Metric', 78), { sizePt: 11, color: isPlaceholder ? pal.stickerText : pal.muted, bold: true, spaceAfterPt: 6, lineSpacingPct: 105 }),
              makeParagraph(bigVal, { sizePt: 34, color: isPlaceholder ? pal.stickerText : pal.primary, bold: true, spaceAfterPt: 8, lineSpacingPct: 100 }),
              ...drivers.map((d) => makeParagraph(d, { sizePt: 9.2, color: pal.muted, spaceAfterPt: 2, lineSpacingPct: 112 })),
            ],
          })
        );
        // Left accent stripe denoting verified vs missing data status
        shapes.push(
          makeRect(nextId(), `KpiStripe${i + 1}`, x, y + 0.1, 0.08, cardH - 0.2, {
            fill: isPlaceholder ? pal.stickerText : pal.positive,
          })
        );
        // Status pill top-right inside KPI card
        shapes.push(
          makeRect(nextId(), `KpiTag${i + 1}`, x + cardW - 1.38, y + 0.14, 1.2, 0.24, {
            fill: isPlaceholder ? pal.surface : pal.tint,
            border: isPlaceholder ? pal.stickerText : pal.border,
            borderPt: 0.5,
            round: true,
            adj: 14000,
            anchor: 'ctr',
            padIn: 0.02,
            paragraphs: [
              makeParagraph(isPlaceholder ? 'DATA NEEDED' : 'SOURCED', {
                sizePt: 7.4,
                color: isPlaceholder ? pal.stickerText : pal.positive,
                bold: true,
                align: 'ctr',
                spaceAfterPt: 0,
              }),
            ],
          })
        );
      });
    } else if (kind === 'table' && Array.isArray(body.rows)) {
      const cols: string[] = Array.isArray(body.columns) ? body.columns : ['Value', 'Source', 'Status'];
      const tableRows: Array<Record<string, any>> = body.rows.slice(0, 10);
      const rowH = Math.min(0.46, 4.78 / Math.max(2, tableRows.length + 1));
      const formattedRows = tableRows.map((r, idx) => {
        const bg = idx % 2 === 0 ? pal.surface : pal.tint;
        const cells: Array<Record<string, any>> = Array.isArray(r.cells) ? r.cells : [];
        const valCell = cells[0]?.point;
        const valText = valCell?.placeholder
          ? '? (DATA NEEDED)'
          : valCell?.data_ref
            ? formatDataPointValue(dpMap.get(String(valCell.data_ref)))
            : String(cells[0]?.text ?? '');
        const srcText = String(cells[1]?.text ?? '');
        const stText = String(cells[2]?.text ?? '');
        const isMissing = Boolean(valCell?.placeholder) || stText.toLowerCase() === 'missing';
        return {
          cells: [
            { text: clip(r.label || '', 55), bg, color: pal.text, bold: true },
            { text: clip(valText, 30), bg: isMissing ? pal.stickerBg : bg, color: isMissing ? pal.stickerText : pal.primary, bold: true, align: 'r' as const },
            { text: clip(srcText, 64), bg, color: pal.muted },
            { text: clip(stText, 22), bg: isMissing ? pal.stickerBg : bg, color: isMissing ? pal.stickerText : pal.positive, bold: true, align: 'ctr' as const },
          ],
        };
      });
      shapes.push(
        makeTable(
          nextId(),
          'EvidenceTable',
          0.55,
          1.66,
          [4.05, 2.2, 4.38, 1.6],
          ['Item', cols[0] || 'Value', cols[1] || 'Source', cols[2] || 'Status'],
          formattedRows,
          pal,
          rowH
        )
      );
    } else {
      const bullets: Array<Record<string, any>> = Array.isArray(body.bullets) ? body.bullets : [];
      const paras = bullets.length > 0
        ? bullets.slice(0, 8).map((b) =>
            makeParagraph(clip(b?.text || b, 280), {
              sizePt: 13.5,
              color: pal.text,
              bullet: true,
              bulletColor: pal.secondary,
              spaceAfterPt: 14,
              lineSpacingPct: 122,
            })
          )
        : [makeParagraph('INSUFFICIENT DATA', { sizePt: 14, color: pal.stickerText, bold: true, spaceAfterPt: 0 })];

      shapes.push(
        makeRect(nextId(), 'BulletPanel', 0.55, 1.66, 12.23, 4.98, {
          fill: pal.surface,
          border: pal.border,
          round: true,
          adj: 3000,
          padLR: 0.34,
          padTB: 0.28,
          paragraphs: paras,
        })
      );
      shapes.push(makeRect(nextId(), 'BulletStripe', 0.55, 1.76, 0.08, 4.78, { fill: pal.secondary }));
    }
  }

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
    '<p:cSld>' +
    `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="${slideBg}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>` +
    '<p:spTree>' +
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
    shapes.join('') +
    '</p:spTree>' +
    '</p:cSld>' +
    '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>' +
    '</p:sld>'
  );
}

function buildPptxBuffer(hireSpec: Record<string, any>): { buffer: Buffer; slideCount: number } {
  const meta = hireSpec.meta || {};
  const storyline = hireSpec.storyline || {};
  const themeKey = String(meta.theme || 'navy').toLowerCase();
  const pal = DECK_THEMES[themeKey] ?? DECK_THEMES.navy;
  const rawSlides: Array<Record<string, any>> = Array.isArray(hireSpec.slides) && hireSpec.slides.length > 0
    ? [...hireSpec.slides]
    : [{ id: 'cover', role: 'cover', lead_message: { text: meta.title || 'WealthRio Deck' } }];

  const sources: Array<Record<string, any>> = Array.isArray(hireSpec.sources) ? hireSpec.sources : [];
  const dpMap = new Map<string, Record<string, any>>();
  for (const dp of (Array.isArray(hireSpec.data_points) ? hireSpec.data_points : []) as Array<Record<string, any>>) {
    if (dp?.id) dpMap.set(String(dp.id), dp);
  }

  // Append a clean Sources Appendix slide whenever sources exist (unless single-slide mode)
  const isSingle = String(hireSpec.mode || '') === 'single_slide';
  if (!isSingle && sources.length > 0 && !rawSlides.some((s) => s.role === 'sources_appendix')) {
    rawSlides.push({
      id: 'appendix-sources',
      role: 'sources_appendix',
      status: 'filled',
      lead_message: { text: 'Evidence Sources & Traceability Register' },
    });
  }

  const stats: SlideStats = {
    dataPointsCount: dpMap.size,
    sourcesCount: sources.length,
    missingCount: countPlaceholderPoints(rawSlides),
    contentSlidesCount: rawSlides.filter((s) => s.role === 'content').length,
  };

  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>' +
    '<Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>' +
    '<Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/>' +
    '<Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/>' +
    '<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' +
    '<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>' +
    '<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    rawSlides.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('') +
    '</Types>';

  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
    '</Relationships>';

  const nowIso = new Date().toISOString();
  const coreProps =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${xmlEsc(meta.title || 'WealthRio Research Deck')}</dc:title>` +
    '<dc:creator>WealthRio Deck Intelligence Engine</dc:creator>' +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>` +
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified>` +
    '</cp:coreProperties>';

  const appProps =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" ' +
    'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
    '<Application>WealthRio Deck Intelligence Engine</Application>' +
    `<Slides>${rawSlides.length}</Slides>` +
    '<PresentationFormat>Widescreen</PresentationFormat>' +
    '</Properties>';

  const presentationXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" saveSubsetFonts="1">' +
    '<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' +
    '<p:sldIdLst>' +
    rawSlides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('') +
    '</p:sldIdLst>' +
    `<p:sldSz cx="${SLIDE_W}" cy="${SLIDE_H}"/>` +
    '<p:notesSz cx="6858000" cy="9144000"/>' +
    '<p:defaultTextStyle/>' +
    '</p:presentation>';

  const presRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>' +
    rawSlides.map((_, i) => `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join('') +
    `<Relationship Id="rId${rawSlides.length + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/presProps" Target="presProps.xml"/>` +
    `<Relationship Id="rId${rawSlides.length + 3}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/viewProps" Target="viewProps.xml"/>` +
    `<Relationship Id="rId${rawSlides.length + 4}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>` +
    `<Relationship Id="rId${rawSlides.length + 5}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/tableStyles" Target="tableStyles.xml"/>` +
    '</Relationships>';

  const slideMasterXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
    '<p:cSld><p:spTree>' +
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
    '</p:spTree></p:cSld>' +
    '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
    '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>' +
    '<p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles>' +
    '</p:sldMaster>';

  const slideMasterRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>' +
    '</Relationships>';

  const slideLayoutXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">' +
    '<p:cSld name="Blank"><p:spTree>' +
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
    '</p:spTree></p:cSld>' +
    '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>' +
    '</p:sldLayout>';

  const slideLayoutRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>' +
    '</Relationships>';

  const slideRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>' +
    '</Relationships>';

  const themeXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="WealthRio">' +
    '<a:themeElements>' +
    '<a:clrScheme name="WealthRio">' +
    `<a:dk1><a:srgbClr val="${pal.text}"/></a:dk1>` +
    `<a:lt1><a:srgbClr val="${pal.surface}"/></a:lt1>` +
    `<a:dk2><a:srgbClr val="${pal.primary}"/></a:dk2>` +
    `<a:lt2><a:srgbClr val="${pal.bg}"/></a:lt2>` +
    `<a:accent1><a:srgbClr val="${pal.primary}"/></a:accent1>` +
    `<a:accent2><a:srgbClr val="${pal.secondary}"/></a:accent2>` +
    '<a:accent3><a:srgbClr val="059669"/></a:accent3>' +
    '<a:accent4><a:srgbClr val="D97706"/></a:accent4>' +
    '<a:accent5><a:srgbClr val="DC2626"/></a:accent5>' +
    `<a:accent6><a:srgbClr val="${pal.muted}"/></a:accent6>` +
    `<a:hlink><a:srgbClr val="${pal.secondary}"/></a:hlink>` +
    `<a:folHlink><a:srgbClr val="${pal.muted}"/></a:folHlink>` +
    '</a:clrScheme>' +
    '<a:fontScheme name="WealthRio"><a:majorFont><a:latin typeface="Calibri"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme>' +
    '<a:fmtScheme name="WealthRio"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>' +
    '</a:themeElements></a:theme>';

  const presPropsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<p:presentationPr xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>';
  const viewPropsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<p:viewPr xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" lastView="sldView"/>';
  const tableStylesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>';

  const files: Array<{ path: string; content: string }> = [
    { path: '[Content_Types].xml', content: contentTypes },
    { path: '_rels/.rels', content: rootRels },
    { path: 'docProps/core.xml', content: coreProps },
    { path: 'docProps/app.xml', content: appProps },
    { path: 'ppt/presentation.xml', content: presentationXml },
    { path: 'ppt/_rels/presentation.xml.rels', content: presRels },
    { path: 'ppt/presProps.xml', content: presPropsXml },
    { path: 'ppt/viewProps.xml', content: viewPropsXml },
    { path: 'ppt/tableStyles.xml', content: tableStylesXml },
    { path: 'ppt/theme/theme1.xml', content: themeXml },
    { path: 'ppt/slideMasters/slideMaster1.xml', content: slideMasterXml },
    { path: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', content: slideMasterRels },
    { path: 'ppt/slideLayouts/slideLayout1.xml', content: slideLayoutXml },
    { path: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', content: slideLayoutRels },
  ];

  rawSlides.forEach((sl, idx) => {
    files.push({
      path: `ppt/slides/slide${idx + 1}.xml`,
      content: buildSlideXml(sl, idx + 1, rawSlides.length, meta, storyline, dpMap, sources, stats, pal),
    });
    files.push({
      path: `ppt/slides/_rels/slide${idx + 1}.xml.rels`,
      content: slideRelsXml,
    });
  });

  return { buffer: buildZipStore(files), slideCount: rawSlides.length };
}

function colLetter(idxZeroBased: number): string {
  let n = idxZeroBased + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function buildStyledXlsxBuffer(
  sheets: Array<{ name: string; rows: Array<Record<string, unknown>> }>,
  pal: ThemePalette
): Buffer {
  const safeSheets = sheets.map((sh, i) => ({
    name: sh.name.replace(/[\\/?*[\]:]/g, '_').trim().slice(0, 31) || `Sheet${i + 1}`,
    rows: sh.rows,
  }));

  const buildSheetXml = (rows: Array<Record<string, unknown>>) => {
    const headers: string[] = [];
    const seen = new Set<string>();
    for (const r of rows) {
      for (const k of Object.keys(r)) {
        if (!seen.has(k)) {
          seen.add(k);
          headers.push(k);
        }
      }
    }
    if (headers.length === 0) {
      return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData/></worksheet>'
      );
    }

    // Auto-size columns from content length with sane min/max bounds
    const widths = headers.map((h) => {
      let maxLen = h.length;
      for (const r of rows) {
        const val = r[h];
        const len = val == null ? 0 : String(val).length;
        if (len > maxLen) maxLen = len;
      }
      return Math.min(60, Math.max(12, maxLen + 4));
    });
    const colsXml =
      '<cols>' +
      widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') +
      '</cols>';

    const headerCells = headers
      .map((h, cIdx) => `<c r="${colLetter(cIdx)}1" t="inlineStr" s="1"><is><t>${xmlEsc(h)}</t></is></c>`)
      .join('');
    const rowParts: string[] = [`<row r="1" ht="22" customHeight="1">${headerCells}</row>`];

    rows.forEach((rowObj, rIdx) => {
      const rowNum = rIdx + 2;
      const zebraStyle = rIdx % 2 === 1 ? 3 : 2;
      const cells: string[] = [];
      headers.forEach((h, cIdx) => {
        const ref = `${colLetter(cIdx)}${rowNum}`;
        const val = rowObj[h];
        if (val === null || val === undefined || val === '') {
          cells.push(`<c r="${ref}" s="${zebraStyle}"/>`);
        } else if (typeof val === 'number' && Number.isFinite(val)) {
          cells.push(`<c r="${ref}" s="${zebraStyle}"><v>${val}</v></c>`);
        } else if (typeof val === 'boolean') {
          cells.push(`<c r="${ref}" t="b" s="${zebraStyle}"><v>${val ? 1 : 0}</v></c>`);
        } else {
          cells.push(`<c r="${ref}" t="inlineStr" s="${zebraStyle}"><is><t xml:space="preserve">${xmlEsc(String(val))}</t></is></c>`);
        }
      });
      rowParts.push(`<row r="${rowNum}" ht="18" customHeight="1">${cells.join('')}</row>`);
    });

    const lastCol = colLetter(headers.length - 1);
    const lastRow = rows.length + 1;
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0">' +
      '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
      '</sheetView></sheetViews>' +
      colsXml +
      `<sheetData>${rowParts.join('')}</sheetData>` +
      `<autoFilter ref="A1:${lastCol}${lastRow}"/>` +
      '</worksheet>'
    );
  };

  const stylesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="2">' +
    '<font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>' +
    `<font><b/><sz val="10"/><color rgb="FF${pal.onPrimary}"/><name val="Calibri"/></font>` +
    '</fonts>' +
    '<fills count="4">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    `<fill><patternFill patternType="solid"><fgColor rgb="FF${pal.primary}"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FF${pal.tint}"/></patternFill></fill>` +
    '</fills>' +
    '<borders count="2">' +
    '<border><left/><right/><top/><bottom/><diagonal/></border>' +
    `<border><left style="thin"><color rgb="FF${pal.border}"/></left><right style="thin"><color rgb="FF${pal.border}"/></right><top style="thin"><color rgb="FF${pal.border}"/></top><bottom style="thin"><color rgb="FF${pal.border}"/></bottom><diagonal/></border>` +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '</cellXfs>' +
    '</styleSheet>';

  const contentTypesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    safeSheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
    '</Types>';

  const rootRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>';

  const workbookXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets>' +
    safeSheets.map((s, i) => `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
    '</sheets></workbook>';

  const workbookRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    safeSheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
    `<Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    '</Relationships>';

  return buildZipStore([
    { path: '[Content_Types].xml', content: contentTypesXml },
    { path: '_rels/.rels', content: rootRelsXml },
    { path: 'xl/workbook.xml', content: workbookXml },
    { path: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { path: 'xl/styles.xml', content: stylesXml },
    ...safeSheets.map((s, i) => ({
      path: `xl/worksheets/sheet${i + 1}.xml`,
      content: buildSheetXml(s.rows),
    })),
  ]);
}

export function renderBuiltinDeckFiles(options: {
  hireSpec: Record<string, any>;
  filenameBase: string;
  outDir: string;
  notes: string[];
}): {
  qa: HireQaReport;
  check: string;
  renderLog: string;
  pptxPath: string;
  xlsxPath: string;
  notes: string[];
} {
  const { hireSpec, filenameBase, outDir, notes } = options;
  fs.mkdirSync(outDir, { recursive: true });

  const meta = hireSpec.meta || {};
  const themeKey = String(meta.theme || 'navy').toLowerCase();
  const pal = DECK_THEMES[themeKey] ?? DECK_THEMES.navy;
  const { qa, log } = validateHireSpecBuiltin(hireSpec);
  const pptxPath = path.join(outDir, `${filenameBase}.pptx`);
  const xlsxPath = path.join(outDir, `${filenameBase}-sources.xlsx`);

  const { buffer: pptxBuffer, slideCount } = buildPptxBuffer(hireSpec);
  fs.writeFileSync(pptxPath, pptxBuffer);

  const sourcesArr = (Array.isArray(hireSpec.sources) ? hireSpec.sources : []) as Array<Record<string, any>>;
  const dataPointsArr = (Array.isArray(hireSpec.data_points) ? hireSpec.data_points : []) as Array<Record<string, any>>;
  const slidesArr = (Array.isArray(hireSpec.slides) ? hireSpec.slides : []) as Array<Record<string, any>>;
  const missingCount = countPlaceholderPoints(slidesArr);

  const summaryRows = [
    { Field: 'Title', Value: meta.title ?? '' },
    { Field: 'Subtitle', Value: meta.subtitle ?? '' },
    { Field: 'Audience', Value: meta.audience ?? '' },
    { Field: 'Theme', Value: pal.name },
    { Field: 'Date', Value: meta.date ?? '' },
    { Field: 'Render Engine', Value: 'Built-in OOXML (zero-dependency fallback)' },
    { Field: 'Slides Generated', Value: slideCount },
    { Field: 'Numeric Data Points', Value: dataPointsArr.length },
    { Field: 'Missing Data Placeholders', Value: missingCount },
    { Field: 'Sources Registered', Value: sourcesArr.length },
    { Field: 'QA Status', Value: qa.status.toUpperCase() },
    { Field: 'QA Summary', Value: qa.summary },
  ];

  const sourcesRows = sourcesArr.map((s) => ({
    ID: s.id ?? '',
    Kind: s.kind ?? '',
    Name: s.name ?? '',
    Accessed: s.accessed ?? '',
    URL: s.url ?? '',
  }));
  const dataPointsRows = dataPointsArr.map((d) => ({
    ID: d.id ?? '',
    Slide: d.slide_id ?? '',
    Label: d.label ?? '',
    Value: d.value ?? '',
    Formatted: formatDataPointValue(d),
    Unit: d.unit ?? '',
    SourceID: d.source_id ?? '',
    Period: d.period ?? '',
    Locator: d.locator ?? '',
  }));
  const slidesRows = slidesArr.map((s, idx) => ({
    Order: idx + 1,
    ID: s.id ?? '',
    Role: s.role ?? '',
    Status: s.status ?? '',
    Sticker: s.sticker ?? '',
    LeadMessage: s.lead_message?.text ?? '',
  }));
  const qaRows = [
    ...qa.fails.map((f) => ({ Level: 'FAIL', Rule: f.rule, Detail: f.detail })),
    ...qa.warns.map((w) => ({ Level: 'WARN', Rule: w.rule, Detail: w.detail })),
    { Level: 'SUMMARY', Rule: 'overall', Detail: qa.summary },
  ];

  const xlsxBuffer = buildStyledXlsxBuffer(
    [
      { name: 'Summary', rows: summaryRows },
      { name: 'Data Points', rows: dataPointsRows },
      { name: 'Sources', rows: sourcesRows },
      { name: 'Slides', rows: slidesRows },
      { name: 'QA Report', rows: qaRows },
    ],
    pal
  );
  fs.writeFileSync(xlsxPath, xlsxBuffer);

  const nextNotes = [
    ...notes,
    'Rendered with built-in OOXML engine (Python hire-your-mck runtime not available in this environment).',
  ];
  const renderLog =
    `[builtin-ooxml] Generated ${path.basename(pptxPath)} (${pptxBuffer.length} bytes, ${slideCount} slides, theme=${themeKey})\n` +
    `[builtin-ooxml] Generated ${path.basename(xlsxPath)} (${xlsxBuffer.length} bytes, 5 styled sheets with frozen headers & auto-filter)\n` +
    `[builtin-ooxml] Placeholder sticker preserved: "${HIRE_STICKER}"`;

  return {
    qa,
    check: log,
    renderLog,
    pptxPath,
    xlsxPath,
    notes: nextNotes,
  };
}
