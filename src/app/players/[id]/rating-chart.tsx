"use client";

import { useState } from "react";
import { formatChange, formatRating } from "@/rules";

export type TrendPoint = { rating: number; change: number | null; detail: string };

const WIDTH = 300;
const HEIGHT = 72;
const PAD = 7;

// Rating after each rated match. Hover, touch or use the arrow keys to read a point.
export function RatingChart({ points }: { points: TrendPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  if (points.length < 2) return null;

  const last = points.length - 1;
  const ratings = points.map((point) => point.rating);
  const min = Math.min(...ratings);
  const span = Math.max(...ratings) - min || 1;
  const x = (index: number) => PAD + (index / last) * (WIDTH - 2 * PAD);
  const y = (rating: number) => HEIGHT - PAD - ((rating - min) / span) * (HEIGHT - 2 * PAD);
  const path = points.map((point, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(point.rating).toFixed(1)}`).join(" ");
  const shown = active === null ? null : points[active];

  function move(event: React.PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * WIDTH;
    const index = Math.round(((at - PAD) / (WIDTH - 2 * PAD)) * last);
    setActive(Math.min(Math.max(index, 0), last));
  }

  function key(event: React.KeyboardEvent<SVGSVGElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const from = active ?? last;
    setActive(Math.min(Math.max(from + (event.key === "ArrowLeft" ? -1 : 1), 0), last));
  }

  return (
    <div className="w-full sm:w-[300px]">
      <div className="h-9 text-right text-xs" aria-live="polite">
        {shown && (
          <>
            <div className="font-medium tabular-nums text-neutral-950">
              {formatRating(shown.rating)}
              {shown.change !== null && (
                <span className={shown.change > 0 ? "ml-1.5 text-emerald-700" : shown.change < 0 ? "ml-1.5 text-orange-700" : "ml-1.5 text-neutral-500"}>
                  {formatChange(shown.change)}
                </span>
              )}
            </div>
            <div className="truncate text-neutral-500">{shown.detail}</div>
          </>
        )}
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Rating from ${formatRating(ratings[0])} to ${formatRating(ratings[last])} over ${last} ${last === 1 ? "match" : "matches"}. Use the arrow keys to read each match.`}
        tabIndex={0}
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={key}
        className="h-[72px] w-full cursor-crosshair touch-pan-y rounded-md text-neutral-950 outline-none focus-visible:ring-2 focus-visible:ring-neutral-300"
      >
        <path d={path} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
        {active !== null && (
          <>
            <line x1={x(active)} x2={x(active)} y1={0} y2={HEIGHT} stroke="#d4d4d4" strokeWidth="1" />
            <circle cx={x(active)} cy={y(points[active].rating)} r="4.5" fill="currentColor" stroke="#ffffff" strokeWidth="2" />
          </>
        )}
      </svg>
    </div>
  );
}
