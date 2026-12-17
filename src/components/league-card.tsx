import type { LeagueCard as Card } from "@/lib/leagues";
import { dayName, formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

export function SpotsPill({ card }: { card: Card }) {
  if (card.joinedLevel) {
    return (
      <span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-neutral-700">
        Level {card.joinedLevel}
      </span>
    );
  }
  if (card.spotsLeft === 0) {
    return <span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-neutral-500">Full</span>;
  }
  return (
    <span
      className={
        card.spotsLeft === 1
          ? "shrink-0 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-orange-700"
          : "shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-emerald-700"
      }
    >
      {card.spotsLeft} {card.spotsLeft === 1 ? "spot" : "spots"} left
    </span>
  );
}

export function LeagueCard({
  card,
  children,
  distance,
  active,
  onHover,
}: {
  card: Card;
  children: React.ReactNode;
  distance?: string;
  active?: boolean;
  onHover?: (slug: string | null) => void;
}) {
  return (
    <li
      id={`league-${card.slug}`}
      onMouseEnter={onHover ? () => onHover(card.slug) : undefined}
      onMouseLeave={onHover ? () => onHover(null) : undefined}
      className={cn(
        "relative flex min-w-0 gap-4 rounded-xl border p-4 transition-colors focus-within:border-neutral-950 hover:border-neutral-400",
        active ? "border-neutral-950" : "border-neutral-200",
      )}
    >
      <div className="flex w-[72px] shrink-0 flex-col items-center justify-center rounded-lg bg-neutral-50 py-3">
        <span className="text-sm font-semibold">{dayName(card.matchDay)}</span>
        <span className="mt-0.5 text-xs text-neutral-600">{formatTime(card.startTime)}</span>
      </div>
      <div className="min-w-0 flex-1">
        {children}
        <p className="mt-0.5 truncate text-sm text-neutral-700">{card.club}</p>
        <p className="truncate text-xs text-neutral-500">
          {card.area}
          {card.city && `, ${card.city}`}
          {distance && <span className="font-medium text-neutral-800"> · {distance} away</span>}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="truncate text-xs text-neutral-500">
            Round {card.round}, week {card.week} of {card.weeks}
          </span>
          <SpotsPill card={card} />
        </div>
      </div>
    </li>
  );
}
