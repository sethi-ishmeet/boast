"use client";

import { useState } from "react";
import { formatChange, formatRating } from "@/rules";

export type TrendPoint = {
  rating: number;
  change: number | null;
  // "Dec 9", or null for the starting rating
  date: string | null;
  detail: string;
};

const WIDTH = 300;
const HEIGHT = 72;
const PAD = 7;

function tone(change: number): string {
  return change > 0 ? "text-emerald-700" : change < 0 ? "text-orange-700" : "text-neutral-500";
}

// Rating after each rated match. Hover or use the arrow keys to read a point.
// Drag, or hold Shift with the arrow keys, to compare two points.
export function RatingChart({ points }: { points: TrendPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<number | null>(null);
  if (points.length < 2) return null;

  const last = points.length - 1;
  const ratings = points.map((point) => point.rating);
  const min = Math.min(...ratings);
  const span = Math.max(...ratings) - min || 1;
  const x = (index: number) => PAD + (index / last) * (WIDTH - 2 * PAD);
  const y = (rating: number) => HEIGHT - PAD - ((rating - min) / span) * (HEIGHT - 2 * PAD);
  const path = points.map((point, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(point.rating).toFixed(1)}`).join(" ");

  const range = anchor !== null && active !== null && anchor !== active ? [Math.min(anchor, active), Math.max(anchor, active)] : null;
  const shown = active === null ? null : points[active];

  function indexAt(event: React.PointerEvent<SVGSVGElement>): number {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * WIDTH;
    return Math.min(Math.max(Math.round(((at - PAD) / (WIDTH - 2 * PAD)) * last), 0), last);
  }

  function down(event: React.PointerEvent<SVGSVGElement>) {
    const index = indexAt(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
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
    <div className="w-full select-none sm:w-[300px]">
      <div className="h-9 text-right text-xs" aria-live="polite">
        {range ? (
          <>
            <div className="font-medium tabular-nums text-neutral-950">
              {formatRating(points[range[0]].rating)} → {formatRating(points[range[1]].rating)}
              <span className={`ml-1.5 ${tone(points[range[1]].rating - points[range[0]].rating)}`}>
                {formatChange(points[range[1]].rating - points[range[0]].rating)}
              </span>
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
        aria-label={`Rating from ${formatRating(ratings[0])} to ${formatRating(ratings[last])} over ${last} ${last === 1 ? "match" : "matches"}. Use the arrow keys to read each match, and hold Shift to compare two.`}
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
        className="h-[72px] w-full cursor-crosshair touch-pan-y rounded-md text-neutral-950 outline-none focus-visible:ring-2 focus-visible:ring-neutral-300"
      >
        {range && (
          <rect x={x(range[0])} y={0} width={x(range[1]) - x(range[0])} height={HEIGHT} fill="currentColor" opacity="0.06" />
        )}
        <path d={path} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
        {(range ?? (active === null ? [] : [active])).map((index) => (
          <g key={index}>
            <line x1={x(index)} x2={x(index)} y1={0} y2={HEIGHT} stroke="#d4d4d4" strokeWidth="1" />
            <circle cx={x(index)} cy={y(points[index].rating)} r="4.5" fill="currentColor" stroke="#ffffff" strokeWidth="2" />
          </g>
        ))}
      </svg>
    </div>
  );
}
