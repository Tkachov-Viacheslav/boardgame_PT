'use client';

import { useMemo, useRef, useState } from 'react';
import type { AdminHourlyStatPoint, AdminStatsRange } from '@/lib/adminClient';

interface AdminOnlineChartProps {
  points: AdminHourlyStatPoint[];
  range: AdminStatsRange;
}

function computeYAxis(rawMax: number): { yMax: number; ticks: number[] } {
  const safeMax = Math.max(1, rawMax);
  if (safeMax <= 5) {
    const ticks = Array.from({ length: safeMax + 1 }, (_, i) => i);
    return { yMax: safeMax, ticks };
  }
  const roughStep = safeMax / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalized = roughStep / magnitude;
  const niceUnit = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  const step = niceUnit * magnitude;
  const yMax = Math.ceil(safeMax / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= yMax; v += step) {
    ticks.push(v);
  }
  return { yMax, ticks };
}

function formatAxisLabel(iso: string, range: AdminStatsRange): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (range === '24h') {
    return d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' });
}

function formatTooltipTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const date = d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' });
  const time = d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
  return `${date} · ${time}`;
}

function getXPct(index: number, total: number): number {
  if (total <= 1) return 50;
  return (index / (total - 1)) * 100;
}

function buildSeriesPaths(
  values: number[],
  yMax: number,
): { linePath: string; areaPath: string } {
  if (values.length < 2) return { linePath: '', areaPath: '' };
  const coords = values.map((val, idx) => {
    const x = getXPct(idx, values.length);
    const y = 100 - (val / yMax) * 100;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const linePath = `M ${coords.join(' L ')}`;
  const areaPath = `${linePath} L 100,100 L 0,100 Z`;
  return { linePath, areaPath };
}

function pickLabelIndices(total: number, maxLabels = 7): number[] {
  if (total <= maxLabels) {
    return Array.from({ length: total }, (_, i) => i);
  }
  const indices = new Set<number>([0, total - 1]);
  const step = (total - 1) / (maxLabels - 1);
  for (let i = 1; i < maxLabels - 1; i += 1) {
    indices.add(Math.round(i * step));
  }
  return Array.from(indices).sort((a, b) => a - b);
}

function ChartTooltip({
  point,
  xPct,
}: {
  point: AdminHourlyStatPoint;
  xPct: number;
}): React.JSX.Element {
  const alignRight = xPct > 65;
  return (
    <div
      style={{ left: `${xPct}%` }}
      className={`pointer-events-none absolute top-2 z-20 min-w-[168px] rounded-xl border border-borderWarm bg-surface/95 px-3 py-2 text-xs shadow-md backdrop-blur-sm ${
        alignRight ? '-translate-x-[calc(100%+10px)]' : 'translate-x-[10px]'
      }`}
    >
      <p className="font-mono text-[11px] font-semibold text-textMuted">
        {formatTooltipTime(point.hourBucket)}
      </p>
      <div className="mt-1.5 space-y-1">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-textPrimary">
            <span className="h-2 w-2 rounded-full bg-terracotta" />
            Пік сокетів
          </span>
          <span className="font-mono font-bold text-textPrimary">{point.peakSockets}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-textPrimary">
            <span className="h-2 w-2 rounded-full bg-olive" />
            Пік кімнат
          </span>
          <span className="font-mono font-bold text-textPrimary">{point.peakRooms}</span>
        </div>
        {(point.roomsCreated > 0 || point.tournamentsCreated > 0) && (
          <div className="mt-1 border-t border-borderWarm/60 pt-1 text-[11px] text-textMuted">
            {point.roomsCreated > 0 && <div>Створено кімнат: {point.roomsCreated}</div>}
            {point.tournamentsCreated > 0 && (
              <div>Створено турнірів: {point.tournamentsCreated}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminOnlineChart({ points, range }: AdminOnlineChartProps): React.JSX.Element {
  const [showSockets, setShowSockets] = useState(true);
  const [showRooms, setShowRooms] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const plotRef = useRef<HTMLDivElement | null>(null);

  const { yMax, ticks, socketsPaths, roomsPaths, labelIndices } = useMemo(() => {
    const visibleValues: number[] = [];
    for (const p of points) {
      if (showSockets) visibleValues.push(p.peakSockets);
      if (showRooms) visibleValues.push(p.peakRooms);
    }
    const axis = computeYAxis(visibleValues.length > 0 ? Math.max(...visibleValues) : 1);
    return {
      ...axis,
      socketsPaths: buildSeriesPaths(
        points.map((p) => p.peakSockets),
        axis.yMax,
      ),
      roomsPaths: buildSeriesPaths(
        points.map((p) => p.peakRooms),
        axis.yMax,
      ),
      labelIndices: pickLabelIndices(points.length, 7),
    };
  }, [points, showSockets, showRooms]);

  const handlePointerMove = (clientX: number): void => {
    const el = plotRef.current;
    if (!el || points.length === 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const idx = points.length === 1 ? 0 : Math.round(ratio * (points.length - 1));
    setHoveredIdx(idx);
  };

  const showAllDots = points.length <= 28;
  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] ?? null : null;
  const hoveredXPct = hoveredIdx !== null ? getXPct(hoveredIdx, points.length) : 0;

  return (
    <div className="mt-4 rounded-xl border border-borderWarm/70 bg-canvas/80 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSockets((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium transition ${
              showSockets
                ? 'border-terracotta/40 bg-terracotta/10 text-textPrimary'
                : 'border-borderWarm/70 bg-surface/50 text-textMuted opacity-60'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-terracotta" />
            Пік сокетів
          </button>
          <button
            type="button"
            onClick={() => setShowRooms((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium transition ${
              showRooms
                ? 'border-olive/40 bg-olive/10 text-textPrimary'
                : 'border-borderWarm/70 bg-surface/50 text-textMuted opacity-60'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-olive" />
            Пік кімнат
          </button>
        </div>
        <span className="text-[11px] text-textMuted">Наведіть на графік для деталей</span>
      </div>

      <div className="grid grid-cols-[2rem_1fr] gap-x-2">
        {/* Y-axis labels */}
        <div className="relative h-48 select-none text-right font-mono text-[11px] text-textMuted">
          {ticks.map((tick) => {
            const bottomPct = (tick / yMax) * 100;
            return (
              <span
                key={tick}
                style={{ bottom: `${bottomPct}%` }}
                className="absolute right-0 translate-y-1/2 leading-none"
              >
                {tick}
              </span>
            );
          })}
        </div>

        {/* Plot area */}
        <div
          ref={plotRef}
          onMouseMove={(e) => handlePointerMove(e.clientX)}
          onMouseLeave={() => setHoveredIdx(null)}
          onTouchMove={(e) => {
            if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
          }}
          onTouchEnd={() => setHoveredIdx(null)}
          className="relative h-48 cursor-crosshair select-none"
        >
          {/* Horizontal gridlines */}
          {ticks.map((tick) => {
            const bottomPct = (tick / yMax) * 100;
            return (
              <div
                key={tick}
                style={{ bottom: `${bottomPct}%` }}
                className={`pointer-events-none absolute inset-x-0 border-b ${
                  tick === 0
                    ? 'border-borderWarm'
                    : 'border-dashed border-borderWarm/60'
                }`}
              />
            );
          })}

          {/* SVG lines and gradients */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          >
            <defs>
              <linearGradient id="adminSocketsFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--terracotta)" stopOpacity="0.24" />
                <stop offset="100%" stopColor="var(--terracotta)" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id="adminRoomsFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--olive)" stopOpacity="0.20" />
                <stop offset="100%" stopColor="var(--olive)" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {showRooms && roomsPaths.areaPath && (
              <>
                <path d={roomsPaths.areaPath} fill="url(#adminRoomsFill)" />
                <path
                  d={roomsPaths.linePath}
                  fill="none"
                  stroke="var(--olive)"
                  strokeWidth="2.25"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </>
            )}

            {showSockets && socketsPaths.areaPath && (
              <>
                <path d={socketsPaths.areaPath} fill="url(#adminSocketsFill)" />
                <path
                  d={socketsPaths.linePath}
                  fill="none"
                  stroke="var(--terracotta)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </>
            )}
          </svg>

          {/* Hover vertical guide */}
          {hoveredPoint && (
            <div
              style={{ left: `${hoveredXPct}%` }}
              className="pointer-events-none absolute inset-y-0 border-l border-dashed border-textMuted/50"
            />
          )}

          {/* Data dots */}
          {points.map((p, idx) => {
            const isHovered = hoveredIdx === idx;
            if (!showAllDots && !isHovered) return null;
            const xPct = getXPct(idx, points.length);
            const socketsBottom = (p.peakSockets / yMax) * 100;
            const roomsBottom = (p.peakRooms / yMax) * 100;
            return (
              <div key={p.hourBucket} className="pointer-events-none">
                {showRooms && (
                  <span
                    style={{ left: `${xPct}%`, bottom: `${roomsBottom}%` }}
                    className={`absolute -translate-x-1/2 translate-y-1/2 rounded-full bg-olive transition-transform ${
                      isHovered
                        ? 'z-10 h-3 w-3 ring-2 ring-surface'
                        : 'h-2 w-2 ring-1 ring-canvas'
                    }`}
                  />
                )}
                {showSockets && (
                  <span
                    style={{ left: `${xPct}%`, bottom: `${socketsBottom}%` }}
                    className={`absolute -translate-x-1/2 translate-y-1/2 rounded-full bg-terracotta transition-transform ${
                      isHovered
                        ? 'z-10 h-3 w-3 ring-2 ring-surface'
                        : 'h-2 w-2 ring-1 ring-canvas'
                    }`}
                  />
                )}
              </div>
            );
          })}

          {hoveredPoint && <ChartTooltip point={hoveredPoint} xPct={hoveredXPct} />}
        </div>

        {/* X-axis labels */}
        <div />
        <div className="relative mt-2 h-4 select-none font-mono text-[11px] text-textMuted">
          {labelIndices.map((idx) => {
            const p = points[idx];
            if (!p) return null;
            const xPct = getXPct(idx, points.length);
            const isFirst = idx === 0 && points.length > 1;
            const isLast = idx === points.length - 1 && points.length > 1;
            const translateClass = isFirst
              ? 'translate-x-0'
              : isLast
                ? '-translate-x-full'
                : '-translate-x-1/2';
            return (
              <span
                key={p.hourBucket}
                style={{ left: `${xPct}%` }}
                className={`absolute top-0 whitespace-nowrap ${translateClass}`}
              >
                {formatAxisLabel(p.hourBucket, range)}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
