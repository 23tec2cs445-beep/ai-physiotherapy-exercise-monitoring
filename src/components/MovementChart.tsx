import { useState } from "react";
import type { FrameMeasurement } from "../types/physio";

interface MovementChartProps {
  timeSeries: FrameMeasurement[];
  primaryLabel: string;
  primaryUnit: string;
  secondaryLabel: string;
  secondaryUnit: string;
  showCircularPlot?: boolean;
}

export function MovementChart({
  timeSeries,
  primaryLabel,
  primaryUnit,
  secondaryLabel,
  secondaryUnit,
  showCircularPlot = false,
}: MovementChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [activeSeries, setActiveSeries] = useState<"primary" | "secondary">("primary");

  const validPoints = timeSeries.filter(
    (pt) => pt.trackingValid && (activeSeries === "primary" ? pt.primaryValue !== null : pt.secondaryValue !== null)
  );

  if (validPoints.length < 2) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
        Insufficient valid pose measurements across consecutive frames to plot a movement trajectory chart.
      </div>
    );
  }

  const width = 680;
  const height = 240;
  const padLeft = 52;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minT = timeSeries[0].timestampSec;
  const maxT = timeSeries[timeSeries.length - 1].timestampSec || minT + 1;
  const tSpan = Math.max(0.1, maxT - minT);

  const vals = validPoints.map((p) =>
    activeSeries === "primary" ? (p.primaryValue as number) : (p.secondaryValue as number)
  );
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const paddingVal = Math.max(4, (rawMax - rawMin) * 0.15);
  const yMin = Math.floor(rawMin - paddingVal);
  const yMax = Math.ceil(rawMax + paddingVal);
  const ySpan = Math.max(1, yMax - yMin);

  const toX = (t: number) => padLeft + ((t - minT) / tSpan) * plotW;
  const toY = (v: number) => padTop + plotH - ((v - yMin) / ySpan) * plotH;

  // Build contiguous path segments (breaking across invalid tracking gaps)
  const segments: string[] = [];
  let currentPath = "";
  for (const pt of timeSeries) {
    const val = activeSeries === "primary" ? pt.primaryValue : pt.secondaryValue;
    if (!pt.trackingValid || val === null) {
      if (currentPath) {
        segments.push(currentPath);
        currentPath = "";
      }
      continue;
    }
    const x = toX(pt.timestampSec).toFixed(1);
    const y = toY(val).toFixed(1);
    currentPath += currentPath ? ` L ${x} ${y}` : `M ${x} ${y}`;
  }
  if (currentPath) segments.push(currentPath);

  const yTicks = [yMin, Math.round((yMin + yMax) / 2), yMax];
  const xTickCount = 4;
  const xTicks = Array.from({ length: xTickCount + 1 }, (_, i) => minT + (tSpan * i) / xTickCount);

  const hoveredPoint = hoveredIdx !== null ? timeSeries[hoveredIdx] : null;
  const hoveredVal =
    hoveredPoint && hoveredPoint.trackingValid
      ? activeSeries === "primary"
        ? hoveredPoint.primaryValue
        : hoveredPoint.secondaryValue
      : null;

  const activeUnit = activeSeries === "primary" ? primaryUnit : secondaryUnit;
  const activeTitle = activeSeries === "primary" ? primaryLabel : secondaryLabel;

  // Auxiliary XY points for Ankle Dorsiflexion Circles
  const auxPoints = showCircularPlot
    ? timeSeries.filter((p) => p.trackingValid && p.auxiliaryX !== null && p.auxiliaryY !== null)
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveSeries("primary")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeSeries === "primary"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {primaryLabel}
          </button>
          <button
            type="button"
            onClick={() => setActiveSeries("secondary")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeSeries === "secondary"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {secondaryLabel}
          </button>
        </div>

        <div className="text-xs font-mono tabular-nums text-slate-600">
          {hoveredPoint && hoveredVal !== null ? (
            <span>
              t = {hoveredPoint.timestampSec.toFixed(2)}s · {activeTitle}:{" "}
              <strong className="text-slate-900">
                {hoveredVal}
                {activeUnit}
              </strong>
            </span>
          ) : (
            <span>Hover chart points to inspect exact measurements</span>
          )}
        </div>
      </div>

      <div className={`grid grid-cols-1 ${auxPoints.length >= 4 ? "lg:grid-cols-12" : ""} gap-4`}>
        <div className={auxPoints.length >= 4 ? "lg:col-span-8" : ""}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto bg-white border border-slate-200 rounded-xl"
            role="img"
            aria-label={`${activeTitle} over time chart`}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {/* Horizontal grid lines */}
            {yTicks.map((tick) => {
              const y = toY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[11px] font-mono tabular-nums"
                  >
                    {tick}
                    {activeUnit === "°" ? "°" : ""}
                  </text>
                </g>
              );
            })}

            {/* X-axis ticks */}
            {xTicks.map((t, i) => {
              const x = toX(t);
              return (
                <text
                  key={i}
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-slate-500 text-[11px] font-mono tabular-nums"
                >
                  {t.toFixed(1)}s
                </text>
              );
            })}

            {/* Invalid tracking shaded regions */}
            {timeSeries.map((pt, idx) => {
              if (pt.trackingValid) return null;
              const x = toX(pt.timestampSec);
              return (
                <line
                  key={`miss-${idx}`}
                  x1={x}
                  y1={padTop}
                  x2={x}
                  y2={padTop + plotH}
                  stroke="#FECACA"
                  strokeWidth="3"
                  opacity="0.6"
                />
              );
            })}

            {/* Curve paths */}
            {segments.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="none"
                stroke={activeSeries === "primary" ? "#0D9488" : "#0284C7"}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* Hover crosshair */}
            {hoveredPoint && hoveredVal !== null && (
              <line
                x1={toX(hoveredPoint.timestampSec)}
                y1={padTop}
                x2={toX(hoveredPoint.timestampSec)}
                y2={padTop + plotH}
                stroke="#94A3B8"
                strokeDasharray="3 3"
              />
            )}

            {/* Interactive data points */}
            {timeSeries.map((pt, idx) => {
              const val = activeSeries === "primary" ? pt.primaryValue : pt.secondaryValue;
              if (!pt.trackingValid || val === null) return null;
              const cx = toX(pt.timestampSec);
              const cy = toY(val);
              const isHovered = hoveredIdx === idx;
              return (
                <g key={idx}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHovered ? 5.5 : 3}
                    fill={activeSeries === "primary" ? "#0D9488" : "#0284C7"}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={12}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoveredIdx(idx)}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {auxPoints.length >= 4 && (
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-900">
                2D Foot-Index Path Around Ankle
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Relative horizontal vs. vertical excursion
              </p>
            </div>
            {(() => {
              const xs = auxPoints.map((p) => p.auxiliaryX as number);
              const ys = auxPoints.map((p) => p.auxiliaryY as number);
              const maxAbs = Math.max(
                4,
                ...xs.map((v) => Math.abs(v)),
                ...ys.map((v) => Math.abs(v))
              );
              const size = 160;
              const center = size / 2;
              const scale = (size * 0.38) / maxAbs;
              const pathD = auxPoints
                .map((p, i) => {
                  const px = (center + (p.auxiliaryX as number) * scale).toFixed(1);
                  const py = (center + (p.auxiliaryY as number) * scale).toFixed(1);
                  return `${i === 0 ? "M" : "L"} ${px} ${py}`;
                })
                .join(" ");

              return (
                <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[180px] mx-auto my-2">
                  <line x1={center} y1={12} x2={center} y2={size - 12} stroke="#E2E8F0" />
                  <line x1={12} y1={center} x2={size - 12} y2={center} stroke="#E2E8F0" />
                  <path d={pathD} fill="none" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx={center} cy={center} r="3.5" fill="#0D9488" />
                </svg>
              );
            })()}
            <p className="text-[11px] font-mono text-slate-500 text-center">
              Center dot = Ankle pivot
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
