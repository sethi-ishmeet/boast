"use client";

import { useId, useState } from "react";
import { formatChange, formatRating } from "@/rules";

export type TrendPoint = {
  rating: number;
  change: number | null;
  // "Dec 9", or null for the starting rating
  date: string | null;
  detail: string;
};

const WIDTH = 320;
const HEIGHT = 88;
const LEFT = 38;
const RIGHT = 8;
const TOP = 9;
const BOTTOM = 9;

const UP = "#059669";
const DOWN = "#dc2626";
const FLAT = "#525252";

function colour(change: number): string {
  return change > 0 ? UP : change < 0 ? DOWN : FLAT;
}

function tone(change: number): string {
  return change > 0 ? "text-emerald-600" : change < 0 ? "text-red-600" : "text-neutral-500";
}

// Rating after each rated match, green when it has risen and red when it has
// fallen. Hover or use the arrow keys to read a point. Drag, or hold Shift with
// the arrow keys, to compare two points.
export function RatingChart({ points }: { points: TrendPoint[] }) {
  const fillId = useId();
  const [active, setActive] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<number | null>(null);
  if (points.length < 2) return null;

  const last = points.length - 1;
  const ratings = points.map((point) => point.rating);
  const min = Math.min(...ratings);
  const max = Math.max(...ratings);
  const span = max - min || 1;
  const x = (index: number) => LEFT + (index / last) * (WIDTH - LEFT - RIGHT);
  const y = (rating: number) => (max === min ? HEIGHT / 2 : TOP + (1 - (rating - min) / span) * (HEIGHT - TOP - BOTTOM));
  const line = points.map((point, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(point.rating).toFixed(1)}`).join(" ");
  const area = `${line} L${x(last).toFixed(1)} ${HEIGHT} L${x(0).toFixed(1)} ${HEIGHT} Z`;
  const stroke = colour(ratings[last] - ratings[0]);

  const range = anchor !== null && active !== null && anchor !== active ? [Math.min(anchor, active), Math.max(anchor, active)] : null;
  const rangeChange = range ? points[range[1]].rating - points[range[0]].rating : 0;
  const shown = active === null ? null : points[active];

  function indexAt(event: React.PointerEvent<SVGSVGElement>): number {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * WIDTH;
    return Math.min(Math.max(Math.round(((at - LEFT) / (WIDTH - LEFT - RIGHT)) * last), 0), last);
  }

  function down(event: React.PointerEvent<SVGSVGElement>) {
    const index = indexAt(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    setAnchor(index);
    setActive(index);
  }

  function up(event: React.PointerEvent<SVGSVGElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    setAnchor(null);
  }

  function key(event: React.KeyboardEvent<SVGSVGElement>) {
    if (event.key === "Escape") {
      setAnchor(null);
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const from = active ?? last;
    if (event.shiftKey) {
      if (anchor === null) setAnchor(from);
    } else {
      setAnchor(null);
    }
    setActive(Math.min(Math.max(from + (event.key === "ArrowLeft" ? -1 : 1), 0), last));
  }

  return (
    <div className="w-full select-none sm:w-[320px]">
      <div className="h-9 text-right text-xs" aria-live="polite">
        {range ? (
          <>
            <div className="font-medium tabular-nums text-neutral-950">
              {formatRating(points[range[0]].rating)} → {formatRating(points[range[1]].rating)}
              <span className={`ml-1.5 ${tone(rangeChange)}`}>{formatChange(rangeChange)}</span>
            </div>
            <div className="truncate text-neutral-500">
              {points[range[0]].date ?? "Start"} to {points[range[1]].date ?? "Start"} · {range[1] - range[0]}{" "}
              {range[1] - range[0] === 1 ? "match" : "matches"}
            </div>
          </>
        ) : (
          shown && (
            <>
              <div className="font-medium tabular-nums text-neutral-950">
                {formatRating(shown.rating)}
                {shown.change !== null && <span className={`ml-1.5 ${tone(shown.change)}`}>{formatChange(shown.change)}</span>}
              </div>
              <div className="truncate text-neutral-500">{shown.detail}</div>
            </>
          )
        )}
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Rating from ${formatRating(ratings[0])} to ${formatRating(ratings[last])} over ${last} ${last === 1 ? "match" : "matches"}, lowest ${formatRating(min)}, highest ${formatRating(max)}. Use the arrow keys to read each match, and hold Shift to compare two.`}
        tabIndex={0}
        onPointerDown={down}
        onPointerMove={(event) => setActive(indexAt(event))}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={() => {
          if (anchor === null) setActive(null);
        }}
        onBlur={() => {
          setAnchor(null);
          setActive(null);
        }}
        onKeyDown={key}
        className="h-[88px] w-full cursor-crosshair touch-pan-y rounded-md outline-none focus-visible:ring-2 focus-visible:ring-neutral-300"
      >
        <defs>
          <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* highest and lowest rating on the axis */}
        {(max === min ? [max] : [max, min]).map((value) => (
          <g key={value}>
            <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(value)} y2={y(value)} stroke="#e5e5e5" strokeWidth="1" strokeDasharray="3 3" />
            <text x={LEFT - 7} y={y(value)} textAnchor="end" dominantBaseline="central" fontSize="10" fill="#737373" className="tabular-nums">
              {formatRating(value)}
            </text>
          </g>
        ))}

        <path d={area} fill={`url(#${fillId})`} />
        {range && (
          <rect
            x={x(range[0])}
            y={0}
            width={x(range[1]) - x(range[0])}
            height={HEIGHT}
            fill={colour(rangeChange)}
            opacity="0.14"
          />
        )}
        <path d={line} fill="none" stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
        {(range ?? (active === null ? [] : [active])).map((index) => (
          <g key={index}>
            <line x1={x(index)} x2={x(index)} y1={0} y2={HEIGHT} stroke="#d4d4d4" strokeWidth="1" />
            <circle cx={x(index)} cy={y(points[index].rating)} r="4.5" fill={range ? colour(rangeChange) : stroke} stroke="#ffffff" strokeWidth="2" />
          </g>
        ))}
      </svg>
    </div>
  );
}
