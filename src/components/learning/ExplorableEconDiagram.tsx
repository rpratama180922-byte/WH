import React, { useRef, useState } from 'react';
import type { TheoryChartKind } from '../../lib/investmentTheoriesTypes.ts';
import { blackScholesCallEcon } from '../../lib/explorableEconMath.ts';

export interface ExplorableEconDiagramProps {
  chartKind: TheoryChartKind;
  params: Record<string, number>;
  phase: number;
  accentHex?: string;
  onParamChange?: (key: string, value: number) => void;
  height?: number;
}

const VW = 680;
const VH = 370;
const PAD = { l: 58, r: 28, t: 28, b: 48 };
const PW = VW - PAD.l - PAD.r;
const PH = VH - PAD.t - PAD.b;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function gp(params: Record<string, number>, key: string, fallback: number): number {
  const v = params[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function pathFrom(pts: Array<[number, number]>): string {
  return pts
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
}

function makeScale(xMin: number, xMax: number, yMin: number, yMax: number) {
  const sx = (x: number) => PAD.l + ((x - xMin) / Math.max(1e-6, xMax - xMin)) * PW;
  const sy = (y: number) => PAD.t + PH - ((y - yMin) / Math.max(1e-6, yMax - yMin)) * PH;
  const ix = (px: number) => xMin + clamp((px - PAD.l) / PW, 0, 1) * (xMax - xMin);
  const iy = (py: number) => yMin + clamp((PAD.t + PH - py) / PH, 0, 1) * (yMax - yMin);
  return { sx, sy, ix, iy };
}

function Axes({
  xLabel,
  yLabel,
  xTicks,
  yTicks,
  sx,
  sy,
  xMin,
  xMax,
  yMin,
  yMax,
  zeroLineY,
  zeroLineX,
}: {
  xLabel: string;
  yLabel: string;
  xTicks: Array<{ v: number; t: string }>;
  yTicks: Array<{ v: number; t: string }>;
  sx: (x: number) => number;
  sy: (y: number) => number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  zeroLineY?: boolean;
  zeroLineX?: boolean;
}) {
  return (
    <g>
      {xTicks.map((tk) => (
        <g key={`xg-${tk.v}`}>
          <line
            x1={sx(tk.v)}
            y1={PAD.t}
            x2={sx(tk.v)}
            y2={PAD.t + PH}
            stroke="var(--wt-border)"
            strokeOpacity={0.45}
            strokeDasharray="2 4"
          />
          <text
            x={sx(tk.v)}
            y={PAD.t + PH + 16}
            textAnchor="middle"
            fontSize="10"
            fill="var(--wt-muted)"
            className="tabular-nums"
          >
            {tk.t}
          </text>
        </g>
      ))}
      {yTicks.map((tk) => (
        <g key={`yg-${tk.v}`}>
          <line
            x1={PAD.l}
            y1={sy(tk.v)}
            x2={PAD.l + PW}
            y2={sy(tk.v)}
            stroke="var(--wt-border)"
            strokeOpacity={0.45}
            strokeDasharray="2 4"
          />
          <text
            x={PAD.l - 8}
            y={sy(tk.v) + 3.5}
            textAnchor="end"
            fontSize="10"
            fill="var(--wt-muted)"
            className="tabular-nums"
          >
            {tk.t}
          </text>
        </g>
      ))}

      {zeroLineY && yMin < 0 && yMax > 0 && (
        <line
          x1={PAD.l}
          y1={sy(0)}
          x2={PAD.l + PW}
          y2={sy(0)}
          stroke="var(--wt-text)"
          strokeOpacity={0.45}
          strokeWidth={1.1}
        />
      )}
      {zeroLineX && xMin < 0 && xMax > 0 && (
        <line
          x1={sx(0)}
          y1={PAD.t}
          x2={sx(0)}
          y2={PAD.t + PH}
          stroke="var(--wt-text)"
          strokeOpacity={0.45}
          strokeWidth={1.1}
        />
      )}

      {/* Main Axis Frame with Arrowheads */}
      <line
        x1={PAD.l}
        y1={PAD.t + PH}
        x2={PAD.l + PW + 8}
        y2={PAD.t + PH}
        stroke="var(--wt-muted)"
        strokeWidth={1.3}
        markerEnd="url(#econ-arrow)"
      />
      <line
        x1={PAD.l}
        y1={PAD.t + PH}
        x2={PAD.l}
        y2={PAD.t - 8}
        stroke="var(--wt-muted)"
        strokeWidth={1.3}
        markerEnd="url(#econ-arrow)"
      />

      <text
        x={PAD.l + PW / 2}
        y={VH - 10}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fill="var(--wt-text)"
      >
        {xLabel}
      </text>
      <text
        x={16}
        y={PAD.t + PH / 2}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fill="var(--wt-text)"
        transform={`rotate(-90 16 ${PAD.t + PH / 2})`}
      >
        {yLabel}
      </text>
    </g>
  );
}

function ProjectionGuides({
  px,
  py,
  xText,
  yText,
  color,
}: {
  px: number;
  py: number;
  xText: string;
  yText: string;
  color: string;
}) {
  return (
    <g pointerEvents="none">
      <line
        x1={px}
        y1={py}
        x2={px}
        y2={PAD.t + PH}
        stroke={color}
        strokeWidth={1.2}
        strokeDasharray="4 3"
        strokeOpacity={0.85}
      />
      <line
        x1={PAD.l}
        y1={py}
        x2={px}
        y2={py}
        stroke={color}
        strokeWidth={1.2}
        strokeDasharray="4 3"
        strokeOpacity={0.85}
      />
      <rect
        x={px - 28}
        y={PAD.t + PH + 3}
        width={56}
        height={17}
        rx={4}
        fill={color}
      />
      <text
        x={px}
        y={PAD.t + PH + 14.5}
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="600"
        fill="#fff"
        className="tabular-nums"
      >
        {xText}
      </text>
      <rect
        x={PAD.l - 50}
        y={py - 8.5}
        width={46}
        height={17}
        rx={4}
        fill={color}
      />
      <text
        x={PAD.l - 27}
        y={py + 3}
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="600"
        fill="#fff"
        className="tabular-nums"
      >
        {yText}
      </text>
    </g>
  );
}

function DragHandle({
  cx,
  cy,
  color,
  label,
  dragging,
  onStart,
}: {
  cx: number;
  cy: number;
  color: string;
  label?: string;
  dragging: boolean;
  onStart?: (e: React.PointerEvent<SVGGElement>) => void;
}) {
  return (
    <g
      style={{ cursor: onStart ? (dragging ? 'grabbing' : 'grab') : 'default' }}
      onPointerDown={onStart}
      data-testid="econ-drag-handle"
    >
      <circle cx={cx} cy={cy} r={dragging ? 15 : 12} fill={color} fillOpacity={0.18} />
      <circle cx={cx} cy={cy} r={6.5} fill={color} stroke="#ffffff" strokeWidth={2.2} />
      {label && (
        <g pointerEvents="none">
          <rect
            x={cx + 10 > VW - 125 ? cx - 120 : cx + 10}
            y={cy - 24 < PAD.t ? cy + 10 : cy - 24}
            width={110}
            height={19}
            rx={4}
            fill="var(--wt-surface)"
            stroke={color}
            strokeOpacity={0.75}
            strokeWidth={1}
          />
          <text
            x={cx + 10 > VW - 125 ? cx - 65 : cx + 65}
            y={cy - 24 < PAD.t ? cy + 22.5 : cy - 11.5}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="600"
            fill="var(--wt-text)"
            className="tabular-nums"
          >
            {label}
          </text>
        </g>
      )}
    </g>
  );
}

export function ExplorableEconDiagram({
  chartKind,
  params,
  phase,
  accentHex = '#0284c7',
  onParamChange,
  height = 310,
}: ExplorableEconDiagramProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const dragHandlerRef = useRef<((vx: number, vy: number) => void) | null>(null);

  const wave = Math.sin((((phase % 1) + 1) % 1) * Math.PI * 2);
  const canDrag = Boolean(onParamChange);

  const toViewBox = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return { vx: 0, vy: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      vx: ((e.clientX - rect.left) / Math.max(1, rect.width)) * VW,
      vy: ((e.clientY - rect.top) / Math.max(1, rect.height)) * VH,
    };
  };

  const startDrag = (key: string, mapper: (vx: number, vy: number) => void) => (e: React.PointerEvent<SVGGElement>) => {
    if (!onParamChange) return;
    e.preventDefault();
    e.stopPropagation();
    svgRef.current?.setPointerCapture?.(e.pointerId);
    setDraggingKey(key);
    dragHandlerRef.current = mapper;
  };

  const handleMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingKey || !dragHandlerRef.current) return;
    const { vx, vy } = toViewBox(e);
    dragHandlerRef.current(vx, vy);
  };

  const endDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingKey) return;
    try {
      svgRef.current?.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore if not captured
    }
    setDraggingKey(null);
    dragHandlerRef.current = null;
  };

  const renderContent = () => {
    switch (chartKind) {
      case 'efficient_frontier': {
        const corr = clamp(gp(params, 'corr', 0.25), -0.9, 0.95);
        const rf = gp(params, 'rf', 6.25);
        const volSpread = gp(params, 'volSpread', 18);
        const s1 = Math.max(6, volSpread * 0.6);
        const s2 = Math.max(10, volSpread * 1.35);
        const r1 = rf + 2.8;
        const r2 = rf + 9.2;
        const { sx, sy } = makeScale(0, 42, 0, 22);

        const curvePts: Array<[number, number]> = [];
        let mvp: [number, number] = [s1, r1];
        let tan: [number, number] = [s1, r1];
        let bestSharpe = -Infinity;

        for (let i = 0; i <= 40; i++) {
          const w = i / 40;
          const rp = w * r2 + (1 - w) * r1;
          const vp = Math.sqrt(
            Math.max(1, w * w * s2 * s2 + (1 - w) * (1 - w) * s1 * s1 + 2 * w * (1 - w) * s1 * s2 * corr)
          );
          curvePts.push([vp, rp]);
          if (vp < mvp[0]) mvp = [vp, rp];
          const sh = (rp - rf) / vp;
          if (sh > bestSharpe) {
            bestSharpe = sh;
            tan = [vp, rp];
          }
        }

        const cmlEndX = 40;
        const cmlEndY = Math.min(22, rf + bestSharpe * cmlEndX);
        const frontierSvg = curvePts.map(([x, y]) => [sx(x), sy(y)] as [number, number]);
        const feasiblePoly = [
          ...frontierSvg,
          [sx(40), sy(r2)],
          [sx(40), sy(r1)],
          frontierSvg[0],
        ];

        const activeW = Math.round(phase * 40);
        const activePt = curvePts[Math.min(40, activeW)];

        return (
          <g>
            <Axes
              xLabel="Risiko Portofolio — Volatilitas (σ)"
              yLabel="Ekspektasi Return E[R]"
              xTicks={[0, 10, 20, 30, 40].map((v) => ({ v, t: `${v}%` }))}
              yTicks={[0, 5, 10, 15, 20].map((v) => ({ v, t: `${v}%` }))}
              sx={sx}
              sy={sy}
              xMin={0}
              xMax={42}
              yMin={0}
              yMax={22}
            />
            <polygon points={feasiblePoly.map((p) => p.join(',')).join(' ')} fill={accentHex} fillOpacity={0.09} />
            <text x={sx(31)} y={sy(r1 + 1.8)} fontSize="10" fill="var(--wt-muted)">
              Himpunan Portofolio Layak
            </text>
            {/* Capital Market Line (Tangent) */}
            <line
              x1={sx(0)}
              y1={sy(rf)}
              x2={sx(cmlEndX)}
              y2={sy(cmlEndY)}
              stroke="#10b981"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
            <text x={sx(Math.min(34, tan[0] + 5))} y={sy(Math.min(20.5, tan[1] + 2.5))} fontSize="10" fontWeight="600" fill="#10b981">
              CML (Sharpe {bestSharpe.toFixed(2)})
            </text>
            {/* Frontier Curve */}
            <path d={pathFrom(frontierSvg)} fill="none" stroke={accentHex} strokeWidth={2.8} />
            {/* Rf intercept */}
            <circle cx={sx(0)} cy={sy(rf)} r={4.5} fill="#d97706" />
            <text x={sx(1.2)} y={sy(rf) + 12} fontSize="9.5" fill="#d97706" fontWeight="600">
              Rf={rf.toFixed(1)}%
            </text>
            {/* MVP Dot */}
            <circle cx={sx(mvp[0])} cy={sy(mvp[1])} r={4.5} fill="#7c3aed" stroke="#fff" strokeWidth={1.5} />
            <text x={sx(mvp[0]) - 28} y={sy(mvp[1]) - 8} fontSize="9.5" fill="#7c3aed" fontWeight="600">
              MVP
            </text>
            {/* Animated explorer dot on frontier */}
            <circle cx={sx(activePt[0])} cy={sy(activePt[1])} r={3.5} fill="#d97706" opacity={0.85} />
            {/* Tangency Handle (drag horizontally to adjust correlation ρ) */}
            <ProjectionGuides
              px={sx(tan[0])}
              py={sy(tan[1])}
              xText={`σ ${tan[0].toFixed(1)}%`}
              yText={`${tan[1].toFixed(1)}%`}
              color="#10b981"
            />
            <DragHandle
              cx={sx(tan[0])}
              cy={sy(tan[1])}
              color="#10b981"
              label={`Tangency · ρ=${corr.toFixed(2)}`}
              dragging={draggingKey === 'corr'}
              onStart={
                canDrag
                  ? startDrag('corr', (vx) => {
                      const ratio = clamp((vx - PAD.l) / PW, 0, 1);
                      const nextCorr = Number((-0.9 + ratio * 1.85).toFixed(2));
                      onParamChange?.('corr', Math.round(nextCorr / 0.05) * 0.05);
                    })
                  : undefined
              }
            />
          </g>
        );
      }

      case 'capm_sml': {
        const rf = gp(params, 'rf', 6.5);
        const erp = gp(params, 'erp', 6.0);
        const beta = clamp(gp(params, 'beta', 1.15), 0.2, 2.2);
        const er = rf + beta * erp;
        const alphaPulse = wave * 2.2;
        const { sx, sy, ix } = makeScale(0, 2.4, 0, 24);

        const smlStart = [sx(0), sy(rf)];
        const smlEnd = [sx(2.4), sy(Math.min(24, rf + 2.4 * erp))];

        return (
          <g>
            <Axes
              xLabel="Risiko Sistematis — Beta (β)"
              yLabel="Ekspektasi Return E[R]"
              xTicks={[0, 0.5, 1, 1.5, 2].map((v) => ({ v, t: `${v.toFixed(1)}` }))}
              yTicks={[0, 6, 12, 18, 24].map((v) => ({ v, t: `${v}%` }))}
              sx={sx}
              sy={sy}
              xMin={0}
              xMax={2.4}
              yMin={0}
              yMax={24}
            />
            {/* Shaded Undervalued (above SML) & Overvalued (below SML) */}
            <polygon
              points={`${PAD.l},${PAD.t} ${PAD.l + PW},${PAD.t} ${smlEnd[0]},${smlEnd[1]} ${smlStart[0]},${smlStart[1]}`}
              fill="#10b981"
              fillOpacity={0.08}
            />
            <polygon
              points={`${smlStart[0]},${smlStart[1]} ${smlEnd[0]},${smlEnd[1]} ${PAD.l + PW},${PAD.t + PH} ${PAD.l},${PAD.t + PH}`}
              fill="#ef4444"
              fillOpacity={0.06}
            />
            <text x={sx(0.32)} y={sy(21.2)} fontSize="10" fontWeight="600" fill="#10b981">
              Zona Undervalued (α &gt; 0)
            </text>
            <text x={sx(1.38)} y={sy(2.6)} fontSize="10" fontWeight="600" fill="#ef4444">
              Zona Overvalued (α &lt; 0)
            </text>
            {/* Market benchmark β = 1.0 */}
            <line x1={sx(1)} y1={PAD.t} x2={sx(1)} y2={PAD.t + PH} stroke="var(--wt-muted)" strokeDasharray="3 4" strokeOpacity={0.5} />
            <text x={sx(1) + 4} y={PAD.t + 14} fontSize="9.5" fill="var(--wt-muted)">Pasar (β=1.0)</text>
            {/* Rf line */}
            <line x1={PAD.l} y1={sy(rf)} x2={PAD.l + PW} y2={sy(rf)} stroke="#d97706" strokeWidth={1.3} strokeDasharray="4 4" />
            <text x={PAD.l + PW - 6} y={sy(rf) - 5} textAnchor="end" fontSize="9.5" fill="#d97706" fontWeight="600">
              Rf = {rf.toFixed(2)}%
            </text>
            {/* SML Line */}
            <line x1={smlStart[0]} y1={smlStart[1]} x2={smlEnd[0]} y2={smlEnd[1]} stroke={accentHex} strokeWidth={2.8} />
            {/* Animated Jensen Alpha vertical vector */}
            <line
              x1={sx(beta)}
              y1={sy(er)}
              x2={sx(beta)}
              y2={sy(clamp(er + alphaPulse, 1, 23))}
              stroke={alphaPulse >= 0 ? '#10b981' : '#ef4444'}
              strokeWidth={2.4}
            />
            <circle
              cx={sx(beta)}
              cy={sy(clamp(er + alphaPulse, 1, 23))}
              r={4}
              fill={alphaPulse >= 0 ? '#10b981' : '#ef4444'}
            />
            <ProjectionGuides
              px={sx(beta)}
              py={sy(clamp(er, 0, 24))}
              xText={`β ${beta.toFixed(2)}`}
              yText={`${er.toFixed(1)}%`}
              color={accentHex}
            />
            <DragHandle
              cx={sx(beta)}
              cy={sy(clamp(er, 0, 24))}
              color={accentHex}
              label={`α ${alphaPulse >= 0 ? '+' : ''}${alphaPulse.toFixed(1)}%`}
              dragging={draggingKey === 'beta'}
              onStart={
                canDrag
                  ? startDrag('beta', (vx) => {
                      const next = clamp(Math.round(ix(vx) / 0.05) * 0.05, 0.2, 2.2);
                      onParamChange?.('beta', Number(next.toFixed(2)));
                    })
                  : undefined
              }
            />
          </g>
        );
      }

      case 'dcf_compounding': {
        const g = gp(params, 'growth', 11) / 100;
        const d = gp(params, 'discount', 10.5) / 100;
        const mos = clamp(gp(params, 'mos', 25), 0, 50) / 100;
        const pvPts: Array<[number, number]> = [];
        const mosPts: Array<[number, number]> = [];
        let pvSum = 0;
        let cf = 100;
        for (let yr = 1; yr <= 10; yr++) {
          cf *= 1 + g;
          pvSum += cf / Math.pow(1 + d, yr);
          pvPts.push([yr, pvSum]);
          mosPts.push([yr, pvSum * (1 - mos)]);
        }
        const yMax = Math.max(1200, Math.ceil((pvSum * 1.15) / 200) * 200);
        const { sx, sy, iy } = makeScale(1, 10, 0, yMax);
        const pvSvg = pvPts.map(([x, y]) => [sx(x), sy(y)] as [number, number]);
        const mosSvg = mosPts.map(([x, y]) => [sx(x), sy(y)] as [number, number]);
        const wedge = [...pvSvg, ...[...mosSvg].reverse()];

        const buyYr = 10;
        const buyVal = pvSum * (1 - mos);
        const sweepIdx = Math.min(9, Math.floor(phase * 10));

        return (
          <g>
            <Axes
              xLabel="Horizon Proyeksi Arus Kas (Tahun)"
              yLabel="Akumulasi Nilai (Indeks)"
              xTicks={[1, 2, 4, 6, 8, 10].map((v) => ({ v, t: `Th-${v}` }))}
              yTicks={[0, 0.25, 0.5, 0.75, 1].map((f) => ({ v: f * yMax, t: `${Math.round(f * yMax)}` }))}
              sx={sx}
              sy={sy}
              xMin={1}
              xMax={10}
              yMin={0}
              yMax={yMax}
            />
            <polygon points={wedge.map((p) => p.join(',')).join(' ')} fill="#10b981" fillOpacity={0.14} />
            <path d={pathFrom(pvSvg)} fill="none" stroke={accentHex} strokeWidth={2.8} />
            <path d={pathFrom(mosSvg)} fill="none" stroke="#10b981" strokeWidth={2.2} strokeDasharray="6 3" />
            <text x={sx(6.6)} y={sy(pvPts[5][1] * (1 - mos / 2))} fontSize="10" fontWeight="600" fill="#10b981">
              Wedge MoS ({(mos * 100).toFixed(0)}%)
            </text>
            {/* Sweep marker */}
            <circle cx={pvSvg[sweepIdx][0]} cy={pvSvg[sweepIdx][1]} r={4} fill="#d97706" stroke="#fff" strokeWidth={1.5} />
            {/* Drag vertical handle at Year 10 to adjust Margin of Safety */}
            <line x1={sx(buyYr)} y1={sy(pvSum)} x2={sx(buyYr)} y2={sy(buyVal)} stroke="#10b981" strokeWidth={2.4} />
            <ProjectionGuides
              px={sx(buyYr)}
              py={sy(buyVal)}
              xText={`Th-10`}
              yText={`${buyVal.toFixed(0)}`}
              color="#10b981"
            />
            <DragHandle
              cx={sx(buyYr)}
              cy={sy(buyVal)}
              color="#10b981"
              label={`Batas Beli (${(mos * 100).toFixed(0)}%)`}
              dragging={draggingKey === 'mos'}
              onStart={
                canDrag
                  ? startDrag('mos', (_vx, vy) => {
                      const valAtY = iy(vy);
                      const nextMos = clamp(Math.round(((pvSum - valAtY) / Math.max(1, pvSum)) * 100), 0, 50);
                      onParamChange?.('mos', nextMos);
                    })
                  : undefined
              }
            />
          </g>
        );
      }

      case 'option_payoff': {
        const k = clamp(gp(params, 'strike', 100), 70, 130);
        const iv = gp(params, 'iv', 30) / 100;
        const prem = gp(params, 'premium', 7);
        const tRemain = Math.max(0.03, 0.55 * (1 - phase * 0.85));
        const { sx, sy, ix } = makeScale(60, 145, -24, 46);

        const expiryPts: Array<[number, number]> = [];
        const bsPts: Array<[number, number]> = [];
        for (let s = 60; s <= 145; s += 2) {
          expiryPts.push([sx(s), sy(clamp(Math.max(0, s - k) - prem, -24, 46))]);
          bsPts.push([sx(s), sy(clamp(blackScholesCallEcon(s, k, tRemain, 0.06, iv) - prem, -24, 46))]);
        }

        const bep = k + prem;
        const profitPoly = [
          [sx(bep), sy(0)],
          ...expiryPts.filter(([px]) => px >= sx(bep)),
          [sx(145), sy(0)],
        ];
        const lossPoly = [
          [sx(60), sy(0)],
          ...expiryPts.filter(([px]) => px <= sx(bep)),
          [sx(bep), sy(0)],
        ];

        return (
          <g>
            <Axes
              xLabel="Harga Aset Acuan (Spot S)"
              yLabel="Laba / Rugi Bersih"
              xTicks={[70, 90, 110, 130].map((v) => ({ v, t: `${v}` }))}
              yTicks={[-20, 0, 20, 40].map((v) => ({ v, t: `${v}` }))}
              sx={sx}
              sy={sy}
              xMin={60}
              xMax={145}
              yMin={-24}
              yMax={46}
              zeroLineY
            />
            <polygon points={profitPoly.map((p) => p.join(',')).join(' ')} fill="#10b981" fillOpacity={0.14} />
            <polygon points={lossPoly.map((p) => p.join(',')).join(' ')} fill="#ef4444" fillOpacity={0.1} />
            <text x={sx(130)} y={sy(26)} fontSize="10" fontWeight="600" fill="#10b981">Zona Profit</text>
            <text x={sx(72)} y={sy(-15)} fontSize="10" fontWeight="600" fill="#ef4444">Rugi Terbatas (−{prem.toFixed(1)})</text>
            {/* Strike line */}
            <line x1={sx(k)} y1={PAD.t} x2={sx(k)} y2={PAD.t + PH} stroke="var(--wt-muted)" strokeDasharray="4 4" />
            <path d={pathFrom(expiryPts)} fill="none" stroke={accentHex} strokeWidth={2.8} />
            <path d={pathFrom(bsPts)} fill="none" stroke="#d97706" strokeWidth={2.2} strokeDasharray="5 3" />
            <circle cx={sx(clamp(bep, 60, 145))} cy={sy(0)} r={5} fill="#10b981" stroke="#fff" strokeWidth={1.5} />
            <text x={sx(clamp(bep, 60, 140))} y={sy(0) + 15} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#10b981">
              BEP {bep.toFixed(0)}
            </text>
            <ProjectionGuides px={sx(k)} py={sy(-prem)} xText={`K=${k.toFixed(0)}`} yText={`-${prem.toFixed(1)}`} color={accentHex} />
            <DragHandle
              cx={sx(k)}
              cy={sy(-prem)}
              color={accentHex}
              label={`Strike K=${k.toFixed(0)}`}
              dragging={draggingKey === 'strike'}
              onStart={
                canDrag
                  ? startDrag('strike', (vx) => {
                      const next = clamp(Math.round(ix(vx) / 2) * 2, 70, 130);
                      onParamChange?.('strike', next);
                    })
                  : undefined
              }
            />
          </g>
        );
      }

      case 'bond_yield_duration': {
        const y = clamp(gp(params, 'yield', 6.75), 3, 13) / 100;
        const c = gp(params, 'coupon', 6.5) / 100;
        const n = Math.max(1, Math.round(gp(params, 'maturity', 10)));
        const pFn = (ytm: number) => {
          const yy = Math.max(0.005, ytm);
          return c * 100 * ((1 - Math.pow(1 + yy, -n)) / yy) + 100 / Math.pow(1 + yy, n);
        };
        const p0 = pFn(y);
        const dur = (pFn(y - 0.0025) - pFn(y + 0.0025)) / (2 * p0 * 0.0025);
        const { sx, sy, ix } = makeScale(2, 14, 55, 160);

        const curvePts: Array<[number, number]> = [];
        const tanPts: Array<[number, number]> = [];
        for (let yp = 2; yp <= 14; yp += 0.3) {
          const yDec = yp / 100;
          curvePts.push([sx(yp), sy(clamp(pFn(yDec), 55, 160))]);
          tanPts.push([sx(yp), sy(clamp(p0 * (1 - dur * (yDec - y)), 55, 160))]);
        }
        const cushion = [...curvePts, ...[...tanPts].reverse()];

        return (
          <g>
            <Axes
              xLabel="Yield to Maturity (YTM %)"
              yLabel="Harga Obligasi (Par = 100)"
              xTicks={[3, 6, 9, 12].map((v) => ({ v, t: `${v}%` }))}
              yTicks={[60, 80, 100, 120, 140, 160].map((v) => ({ v, t: `${v}` }))}
              sx={sx}
              sy={sy}
              xMin={2}
              xMax={14}
              yMin={55}
              yMax={160}
            />
            {/* Par reference */}
            <line x1={PAD.l} y1={sy(100)} x2={PAD.l + PW} y2={sy(100)} stroke="var(--wt-muted)" strokeDasharray="3 4" strokeOpacity={0.5} />
            <polygon points={cushion.map((p) => p.join(',')).join(' ')} fill="#10b981" fillOpacity={0.14} />
            <path d={pathFrom(curvePts)} fill="none" stroke={accentHex} strokeWidth={2.8} />
            <path d={pathFrom(tanPts)} fill="none" stroke="#d97706" strokeWidth={2.1} strokeDasharray="5 3" />
            <text x={sx(10.5)} y={sy(148)} fontSize="10" fill="#10b981" fontWeight="600">
              Celah Konveksitas (+)
            </text>
            <ProjectionGuides px={sx(y * 100)} py={sy(clamp(p0, 55, 160))} xText={`${(y * 100).toFixed(2)}%`} yText={`${p0.toFixed(1)}`} color={accentHex} />
            <DragHandle
              cx={sx(y * 100)}
              cy={sy(clamp(p0, 55, 160))}
              color={accentHex}
              label={`Dur ${dur.toFixed(1)} th`}
              dragging={draggingKey === 'yield'}
              onStart={
                canDrag
                  ? startDrag('yield', (vx) => {
                      const next = clamp(Math.round(ix(vx) / 0.25) * 0.25, 3, 13);
                      onParamChange?.('yield', Number(next.toFixed(2)));
                    })
                  : undefined
              }
            />
          </g>
        );
      }

      case 'prospect_utility': {
        const lam = gp(params, 'lossAversion', 2.25);
        const alpha = clamp(gp(params, 'alpha', 0.88), 0.4, 1);
        const shock = clamp(gp(params, 'shock', -15), -40, 40);
        const pv = (x: number) => (x >= 0 ? Math.pow(x, alpha) : -lam * Math.pow(-x, alpha));
        const { sx, sy, ix } = makeScale(-40, 40, -90, 45);

        const sCurve: Array<[number, number]> = [];
        const linPts: Array<[number, number]> = [];
        for (let x = -40; x <= 40; x += 2) {
          sCurve.push([sx(x), sy(clamp(pv(x), -90, 45))]);
          linPts.push([sx(x), sy(clamp(x * 0.9, -90, 45))]);
        }
        const activeY = pv(shock);

        return (
          <g>
            <Axes
              xLabel="Hasil Portofolio (%) — Rugi ← 0 → Untung"
              yLabel="Nilai Psikologis v(x)"
              xTicks={[-40, -20, 0, 20, 40].map((v) => ({ v, t: `${v > 0 ? '+' : ''}${v}%` }))}
              yTicks={[-80, -40, 0, 40].map((v) => ({ v, t: `${v}` }))}
              sx={sx}
              sy={sy}
              xMin={-40}
              xMax={40}
              yMin={-90}
              yMax={45}
              zeroLineX
              zeroLineY
            />
            <polygon
              points={[...sCurve.slice(0, 21), [sx(0), sy(0)], ...linPts.slice(0, 21).reverse()].map((p) => p.join(',')).join(' ')}
              fill="#ef4444"
              fillOpacity={0.11}
            />
            <path d={pathFrom(linPts)} fill="none" stroke="var(--wt-muted)" strokeWidth={1.6} strokeDasharray="4 4" />
            <path d={pathFrom(sCurve)} fill="none" stroke={accentHex} strokeWidth={2.8} />
            <text x={sx(-22)} y={sy(-76)} fontSize="10" fontWeight="600" fill="#ef4444">
              Rasa Sakit Rugi (λ={lam.toFixed(2)}×)
            </text>
            <text x={sx(16)} y={sy(34)} fontSize="10" fontWeight="600" fill="#10b981">
              Sensitivitas Untung Menurun
            </text>
            <ProjectionGuides
              px={sx(shock)}
              py={sy(clamp(activeY, -90, 45))}
              xText={`${shock > 0 ? '+' : ''}${shock}%`}
              yText={`${activeY.toFixed(1)}`}
              color={shock >= 0 ? '#10b981' : '#ef4444'}
            />
            <DragHandle
              cx={sx(shock)}
              cy={sy(clamp(activeY, -90, 45))}
              color={shock >= 0 ? '#10b981' : '#ef4444'}
              label={`v(${shock}%) = ${activeY.toFixed(1)}`}
              dragging={draggingKey === 'shock'}
              onStart={
                canDrag
                  ? startDrag('shock', (vx) => {
                      const next = clamp(Math.round(ix(vx) / 2) * 2, -40, 40);
                      onParamChange?.('shock', next);
                    })
                  : undefined
              }
            />
          </g>
        );
      }

      case 'kelly_growth': {
        const winRate = clamp(gp(params, 'winRate', 55), 30, 80) / 100;
        const b = Math.max(0.2, gp(params, 'payoff', 1.6));
        const q = 1 - winRate;
        const fStar = clamp(winRate - q / b, 0, 0.9);
        const halfF = fStar * 0.5;
        const gFn = (f: number) => (winRate * Math.log(1 + f * b) + q * Math.log(Math.max(0.01, 1 - f))) * 100;
        const peakG = gFn(fStar);
        const yMax = Math.max(10, Math.ceil((peakG * 1.35) / 5) * 5);
        const yMin = -Math.max(6, Math.round(yMax * 0.55));
        const { sx, sy, ix } = makeScale(0, 90, yMin, yMax);

        const curvePts: Array<[number, number]> = [];
        for (let fPct = 0; fPct <= 90; fPct += 2) {
          curvePts.push([sx(fPct), sy(clamp(gFn(fPct / 100), yMin, yMax))]);
        }

        return (
          <g>
            <Axes
              xLabel="Fraksi Modal per Transaksi (f %)"
              yLabel="Laju Pertumbuhan Majemuk g(f)"
              xTicks={[0, 20, 40, 60, 80].map((v) => ({ v, t: `${v}%` }))}
              yTicks={[yMin, 0, Math.round(yMax / 2), yMax].map((v) => ({ v, t: `${v}%` }))}
              sx={sx}
              sy={sy}
              xMin={0}
              xMax={90}
              yMin={yMin}
              yMax={yMax}
              zeroLineY
            />
            {/* Safe Zone (0 .. Half Kelly) */}
            <rect x={sx(0)} y={PAD.t} width={Math.max(2, sx(halfF * 100) - sx(0))} height={PH} fill="#10b981" fillOpacity={0.12} />
            {/* Danger Zone (f > Full Kelly) */}
            <rect x={sx(fStar * 100)} y={PAD.t} width={Math.max(2, sx(90) - sx(fStar * 100))} height={PH} fill="#ef4444" fillOpacity={0.09} />
            <text x={sx(Math.min(76, fStar * 100 + 4))} y={PAD.t + 16} fontSize="9.5" fontWeight="600" fill="#ef4444">
              Zona Overbetting
            </text>
            <line x1={sx(halfF * 100)} y1={PAD.t} x2={sx(halfF * 100)} y2={PAD.t + PH} stroke="#10b981" strokeDasharray="4 3" />
            <text x={sx(halfF * 100)} y={PAD.t + 14} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#10b981">
              Half-K
            </text>
            <path d={pathFrom(curvePts)} fill="none" stroke={accentHex} strokeWidth={2.8} />
            <ProjectionGuides
              px={sx(fStar * 100)}
              py={sy(clamp(peakG, yMin, yMax))}
              xText={`f* ${(fStar * 100).toFixed(1)}%`}
              yText={`${peakG.toFixed(1)}%`}
              color={accentHex}
            />
            <DragHandle
              cx={sx(fStar * 100)}
              cy={sy(clamp(peakG, yMin, yMax))}
              color={accentHex}
              label={`Full Kelly ${(fStar * 100).toFixed(1)}%`}
              dragging={draggingKey === 'winRate'}
              onStart={
                canDrag
                  ? startDrag('winRate', (vx) => {
                      const targetF = clamp(ix(vx) / 100, 0.02, 0.75);
                      const neededP = clamp(Math.round(((targetF + 1 / b) / (1 + 1 / b)) * 100), 30, 80);
                      onParamChange?.('winRate', neededP);
                    })
                  : undefined
              }
            />
          </g>
        );
      }

      case 'macro_cycle': {
        const rate = clamp(gp(params, 'rate', 6.0), 2.5, 10);
        const infl = gp(params, 'inflation', 3.0);
        const growth = gp(params, 'growth', 5.1);
        const { sx, sy, ix, iy } = makeScale(0, 9, 1, 10);

        // Classic IS (downward) vs MP/Taylor (upward) intersection
        const isPts: Array<[number, number]> = [];
        const mpPts: Array<[number, number]> = [];
        for (let g = 0; g <= 9; g += 0.5) {
          isPts.push([sx(g), sy(clamp(10.5 - g * 0.95 + (infl - 3) * 0.35, 1, 10))]);
          mpPts.push([sx(g), sy(clamp(1.8 + g * 0.65 + (infl - 2.5) * 0.6, 1, 10))]);
        }

        const taylorEq = clamp(infl + 0.5 * (growth - 5) + 0.5 * (infl - 2.5) + 2, 1.5, 9.5);
        return (
          <g>
            <Axes
              xLabel="Pertumbuhan PDB Riil (%)"
              yLabel="Suku Bunga Kebijakan (%)"
              xTicks={[1, 3, 5, 7, 9].map((v) => ({ v, t: `${v}%` }))}
              yTicks={[2, 4, 6, 8, 10].map((v) => ({ v, t: `${v}%` }))}
              sx={sx}
              sy={sy}
              xMin={0}
              xMax={9}
              yMin={1}
              yMax={10}
            />
            <rect x={PAD.l} y={sy(10)} width={PW} height={Math.max(2, sy(taylorEq) - sy(10))} fill="#ef4444" fillOpacity={0.07} />
            <rect x={PAD.l} y={sy(taylorEq)} width={PW} height={Math.max(2, sy(1) - sy(taylorEq))} fill="#10b981" fillOpacity={0.07} />
            <path d={pathFrom(isPts)} fill="none" stroke="#7c3aed" strokeWidth={2.5} />
            <path d={pathFrom(mpPts)} fill="none" stroke={accentHex} strokeWidth={2.5} />
            <text x={sx(7.2)} y={sy(3.1)} fontSize="10" fontWeight="600" fill="#7c3aed">Kurva IS (Permintaan)</text>
            <text x={sx(6.8)} y={sy(8.8)} fontSize="10" fontWeight="600" fill={accentHex}>Taylor / MP</text>
            <line x1={PAD.l} y1={sy(taylorEq)} x2={PAD.l + PW} y2={sy(taylorEq)} stroke="#d97706" strokeDasharray="4 3" />
            <text x={PAD.l + 8} y={sy(taylorEq) - 5} fontSize="9.5" fill="#d97706" fontWeight="600">
              Taylor i* = {taylorEq.toFixed(2)}%
            </text>
            <ProjectionGuides px={sx(growth)} py={sy(rate)} xText={`PDB ${growth.toFixed(1)}%`} yText={`BI ${rate.toFixed(2)}%`} color={accentHex} />
            <DragHandle
              cx={sx(growth)}
              cy={sy(rate)}
              color={accentHex}
              label={`r=${(rate - infl).toFixed(1)}%`}
              dragging={draggingKey === 'macro'}
              onStart={
                canDrag
                  ? startDrag('macro', (vx, vy) => {
                      const ng = clamp(Math.round(ix(vx) / 0.25) * 0.25, 0.5, 8);
                      const nr = clamp(Math.round(iy(vy) / 0.25) * 0.25, 2.5, 10);
                      onParamChange?.('growth', Number(ng.toFixed(2)));
                      onParamChange?.('rate', Number(nr.toFixed(2)));
                    })
                  : undefined
              }
            />
          </g>
        );
      }

      case 'orderflow_micro': {
        const impact = gp(params, 'impact', 1.5);
        const imbalance = clamp(gp(params, 'imbalance', 25), -50, 60);
        const liq = Math.max(15, gp(params, 'liquidity', 60));
        const { sx, sy, ix } = makeScale(-60, 60, -45, 45);
        const slope = (impact * 28) / liq;

        const priceLine: Array<[number, number]> = [
          [sx(-60), sy(clamp(-60 * slope, -45, 45))],
          [sx(60), sy(clamp(60 * slope, -45, 45))],
        ];
        const supplyPts: Array<[number, number]> = [
          [sx(-60), sy(clamp(-60 * slope * 0.45 + 10, -45, 45))],
          [sx(60), sy(clamp(60 * slope * 0.45 - 10, -45, 45))],
        ];
        const dP = clamp(imbalance * slope, -45, 45);

        return (
          <g>
            <Axes
              xLabel="Net Order Flow (Q — Beli − Jual)"
              yLabel="Pergeseran Harga ΔP (bps)"
              xTicks={[-40, -20, 0, 20, 40].map((v) => ({ v, t: `${v}%` }))}
              yTicks={[-40, -20, 0, 20, 40].map((v) => ({ v, t: `${v}` }))}
              sx={sx}
              sy={sy}
              xMin={-60}
              xMax={60}
              yMin={-45}
              yMax={45}
              zeroLineX
              zeroLineY
            />
            <polygon
              points={`${sx(0)},${sy(0)} ${sx(imbalance)},${sy(0)} ${sx(imbalance)},${sy(dP)}`}
              fill={imbalance >= 0 ? '#10b981' : '#ef4444'}
              fillOpacity={0.14}
            />
            <path d={pathFrom(supplyPts)} fill="none" stroke="var(--wt-muted)" strokeWidth={1.6} strokeDasharray="4 4" />
            <path d={pathFrom(priceLine)} fill="none" stroke={accentHex} strokeWidth={2.8} />
            <text x={sx(34)} y={sy(-28)} fontSize="10" fill="var(--wt-muted)">Likuiditas L={liq.toFixed(0)}%</text>
            <ProjectionGuides px={sx(imbalance)} py={sy(dP)} xText={`Q ${imbalance}%`} yText={`${dP >= 0 ? '+' : ''}${dP.toFixed(0)} bps`} color={imbalance >= 0 ? '#10b981' : '#ef4444'} />
            <DragHandle
              cx={sx(imbalance)}
              cy={sy(dP)}
              color={imbalance >= 0 ? '#10b981' : '#ef4444'}
              label={`λ=${impact.toFixed(1)}×`}
              dragging={draggingKey === 'imbalance'}
              onStart={
                canDrag
                  ? startDrag('imbalance', (vx) => {
                      const next = clamp(Math.round(ix(vx) / 5) * 5, -50, 60);
                      onParamChange?.('imbalance', next);
                    })
                  : undefined
              }
            />
          </g>
        );
      }

      case 'stochastic_fan': {
        const drift = gp(params, 'drift', 8);
        const vol = gp(params, 'vol', 18) / 100;
        const theta = clamp(gp(params, 'meanRev', 0.3), 0, 1);
        const eq = 100 + drift;
        const { sx, sy, iy } = makeScale(0, 20, 50, 160);

        const upper2: Array<[number, number]> = [];
        const lower2: Array<[number, number]> = [];
        const upper1: Array<[number, number]> = [];
        const lower1: Array<[number, number]> = [];
        const meanLine: Array<[number, number]> = [];
        const pathPts: Array<[number, number]> = [];
        let x = 100;

        for (let t = 0; t <= 20; t++) {
          const m = 100 + (eq - 100) * (1 - Math.exp(-theta * t * 0.45));
          const sd = 100 * vol * Math.sqrt(t * 0.08 + 0.01) * (1 - theta * 0.38);
          upper2.push([sx(t), sy(clamp(m + sd * 1.9, 50, 160))]);
          lower2.push([sx(t), sy(clamp(m - sd * 1.9, 50, 160))]);
          upper1.push([sx(t), sy(clamp(m + sd, 50, 160))]);
          lower1.push([sx(t), sy(clamp(m - sd, 50, 160))]);
          meanLine.push([sx(t), sy(clamp(m, 50, 160))]);
          x = x + theta * (m - x) * 0.25 + Math.sin(t * 0.85 + phase * Math.PI * 2) * (vol * 16) * 0.14;
          pathPts.push([sx(t), sy(clamp(x, 50, 160))]);
        }

        return (
          <g>
            <Axes
              xLabel="Langkah Waktu (t)"
              yLabel="Level Harga / Spread (Indeks)"
              xTicks={[0, 5, 10, 15, 20].map((v) => ({ v, t: `t${v}` }))}
              yTicks={[60, 85, 110, 135, 160].map((v) => ({ v, t: `${v}` }))}
              sx={sx}
              sy={sy}
              xMin={0}
              xMax={20}
              yMin={50}
              yMax={160}
            />
            <polygon points={[...upper2, ...[...lower2].reverse()].map((p) => p.join(',')).join(' ')} fill={accentHex} fillOpacity={0.08} />
            <polygon points={[...upper1, ...[...lower1].reverse()].map((p) => p.join(',')).join(' ')} fill={accentHex} fillOpacity={0.14} />
            <line x1={PAD.l} y1={sy(clamp(eq, 50, 160))} x2={PAD.l + PW} y2={sy(clamp(eq, 50, 160))} stroke="#10b981" strokeDasharray="5 3" strokeWidth={1.6} />
            <path d={pathFrom(meanLine)} fill="none" stroke="#10b981" strokeWidth={1.6} strokeOpacity={0.8} />
            <path d={pathFrom(pathPts)} fill="none" stroke={accentHex} strokeWidth={2.4} />
            <DragHandle
              cx={sx(20)}
              cy={sy(clamp(eq, 50, 160))}
              color="#10b981"
              label={`Target μ=${eq.toFixed(0)}`}
              dragging={draggingKey === 'drift'}
              onStart={
                canDrag
                  ? startDrag('drift', (_vx, vy) => {
                      const nextDrift = clamp(Math.round(iy(vy) - 100), -10, 20);
                      onParamChange?.('drift', nextDrift);
                    })
                  : undefined
              }
            />
          </g>
        );
      }

      case 'candlestick_indicator': {
        const period = Math.round(gp(params, 'period', 14));
        const vol = gp(params, 'vol', 2.5);
        const trend = clamp(gp(params, 'trend', 1.6), -3, 5);
        const { sx, sy, iy } = makeScale(1, 28, 70, 155);
        const prices: number[] = [];
        const pPts: Array<[number, number]> = [];
        const uPts: Array<[number, number]> = [];
        const lPts: Array<[number, number]> = [];
        const mPts: Array<[number, number]> = [];
        let p = 100;
        for (let i = 1; i <= 28; i++) {
          p = clamp(p + trend * 0.45 + Math.sin((i + phase * 8) * 0.55) * vol * 0.7, 72, 152);
          prices.push(p);
          const win = prices.slice(Math.max(0, prices.length - Math.max(3, Math.round(period / 2))));
          const ma = win.reduce((a, b) => a + b, 0) / win.length;
          mPts.push([sx(i), sy(ma)]);
          uPts.push([sx(i), sy(clamp(ma + vol * 2.1, 70, 155))]);
          lPts.push([sx(i), sy(clamp(ma - vol * 2.1, 70, 155))]);
          pPts.push([sx(i), sy(p)]);
        }
        const lastP = prices[prices.length - 1];

        return (
          <g>
            <Axes
              xLabel="Sesi Perdagangan (Bar)"
              yLabel="Harga & Pita Volatilitas"
              xTicks={[1, 7, 14, 21, 28].map((v) => ({ v, t: `H${v}` }))}
              yTicks={[80, 100, 120, 140].map((v) => ({ v, t: `${v}` }))}
              sx={sx}
              sy={sy}
              xMin={1}
              xMax={28}
              yMin={70}
              yMax={155}
            />
            <polygon points={[...uPts, ...[...lPts].reverse()].map((pt) => pt.join(',')).join(' ')} fill={accentHex} fillOpacity={0.11} />
            <path d={pathFrom(uPts)} fill="none" stroke="var(--wt-muted)" strokeDasharray="4 3" strokeWidth={1.2} />
            <path d={pathFrom(lPts)} fill="none" stroke="var(--wt-muted)" strokeDasharray="4 3" strokeWidth={1.2} />
            <path d={pathFrom(mPts)} fill="none" stroke="#10b981" strokeWidth={2} strokeDasharray="5 3" />
            <path d={pathFrom(pPts)} fill="none" stroke={accentHex} strokeWidth={2.5} />
            <DragHandle
              cx={sx(28)}
              cy={sy(lastP)}
              color={accentHex}
              label={`Slope ${trend >= 0 ? '+' : ''}${trend.toFixed(1)}%`}
              dragging={draggingKey === 'trend'}
              onStart={
                canDrag
                  ? startDrag('trend', (_vx, vy) => {
                      const nextTrend = clamp(Math.round(((iy(vy) - 100) / 10) / 0.25) * 0.25, -3, 5);
                      onParamChange?.('trend', Number(nextTrend.toFixed(2)));
                    })
                  : undefined
              }
            />
          </g>
        );
      }

      case 'esg_sharia_matrix': {
        const env = clamp(gp(params, 'env', 78), 10, 100);
        const soc = clamp(gp(params, 'soc', 72), 10, 100);
        const gov = clamp(gp(params, 'gov', 82), 10, 100);
        const cx = VW / 2;
        const cy = VH / 2 + 4;
        const R = 132;
        const vals = [env, soc, gov, (env + gov) / 2, (soc + gov) / 2, (env + soc + gov) / 3];
        const labels = ['Kualitas / E', 'Sosial / Kas', 'Tata Kelola', 'Efisiensi Utang', 'Transparansi', 'Skor Komposit'];
        const toPt = (idx: number, score: number): [number, number] => {
          const ang = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
          const r = (score / 100) * R;
          return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
        };

        const emitenPoly = vals.map((v, i) => toPt(i, v));
        const benchPoly = vals.map((_, i) => toPt(i, 70));
        const dragKeys: Array<'env' | 'soc' | 'gov'> = ['env', 'soc', 'gov'];

        return (
          <g>
            {[25, 50, 75, 100].map((ring) => (
              <polygon
                key={ring}
                points={vals.map((_, i) => toPt(i, ring).join(',')).join(' ')}
                fill="none"
                stroke="var(--wt-border)"
                strokeOpacity={0.65}
              />
            ))}
            {vals.map((_, i) => {
              const [ox, oy] = toPt(i, 100);
              const [lx, ly] = toPt(i, 118);
              return (
                <g key={labels[i]}>
                  <line x1={cx} y1={cy} x2={ox} y2={oy} stroke="var(--wt-border)" strokeOpacity={0.6} />
                  <text
                    x={lx}
                    y={ly + 3}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="var(--wt-text)"
                  >
                    {labels[i]} ({Math.round(vals[i])})
                  </text>
                </g>
              );
            })}
            <polygon points={benchPoly.map((p) => p.join(',')).join(' ')} fill="none" stroke="#d97706" strokeWidth={1.8} strokeDasharray="5 3" />
            <polygon points={emitenPoly.map((p) => p.join(',')).join(' ')} fill={accentHex} fillOpacity={0.22} stroke={accentHex} strokeWidth={2.6} />
            {dragKeys.map((key, idx) => {
              const [px, py] = emitenPoly[idx];
              return (
                <DragHandle
                  key={key}
                  cx={px}
                  cy={py}
                  color={accentHex}
                  dragging={draggingKey === key}
                  onStart={
                    canDrag
                      ? startDrag(key, (vx, vy) => {
                          const dist = Math.hypot(vx - cx, vy - cy);
                          const nextVal = clamp(Math.round((dist / R) * 100 / 5) * 5, 10, 100);
                          onParamChange?.(key, nextVal);
                        })
                      : undefined
                  }
                />
              );
            })}
            <text x={cx} y={VH - 12} textAnchor="middle" fontSize="10" fill="var(--wt-muted)">
              Garis putus oranye = Ambang kelayakan (70) · Geser titik pilar utama
            </text>
          </g>
        );
      }
    }
  };

  return (
    <div className="relative w-full select-none touch-none">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VW} ${VH}`}
        style={{ height }}
        className="w-full block"
        onPointerMove={handleMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        data-testid="explorable-econ-svg"
        role="img"
        aria-label="Diagram model ekonomi interaktif"
      >
        <defs>
          <marker
            id="econ-arrow"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--wt-muted)" />
          </marker>
        </defs>
        {renderContent()}
      </svg>

      {canDrag && (
        <div className="pointer-events-none absolute top-2 right-3 text-[10px] font-medium text-[var(--wt-muted)] bg-[var(--wt-surface)]/80 px-2 py-0.5 rounded border border-[var(--wt-border)]">
          Geser titik pada kurva untuk simulasi langsung
        </div>
      )}
    </div>
  );
}
