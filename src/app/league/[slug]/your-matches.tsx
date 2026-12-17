import { CalendarClockIcon } from "lucide-react";
import Link from "next/link";
import { formatDay, formatShort, formatTime, ordinal } from "@/lib/dates";
import type { LeagueView, MyMatch } from "@/lib/leagues";
import { cn } from "@/lib/utils";

export function resultText(match: MyMatch): { text: string; tone: "win" | "plain" | "warn" | "muted" } {
  const won = match.mine > match.theirs;
  switch (match.outcome) {
    case "played":
      return won
        ? { text: `Won ${match.mine}–${match.theirs}`, tone: "win" }
        : { text: `Lost ${match.mine}–${match.theirs}`, tone: "plain" };
    case "walkover_final":
      return { text: `Walkover · ${match.mine}–${match.theirs}`, tone: won ? "win" : "plain" };
    case "walkover_provisional":
      return { text: `Walkover for now · ${match.mine}–${match.theirs}`, tone: won ? "win" : "plain" };
    case "no_game":
      return { text: "No game", tone: "muted" };
    default:
      if (match.when !== "past") return { text: `${formatTime(match.startTime)} · ${match.court}`, tone: "muted" };
      return match.catchUp ? { text: "Not played yet", tone: "muted" } : { text: "No score", tone: "warn" };
  }
}

const TONE = {
  win: "text-emerald-700",
  plain: "text-neutral-800",
  warn: "text-orange-700",
  muted: "text-neutral-500",
};

function Moved({ match }: { match: MyMatch }) {
  if (!match.rescheduledFrom) return null;
  return (
    <span className="ml-1.5 inline-flex items-center gap-1 text-neutral-500" title={`Rescheduled from ${formatDay(match.rescheduledFrom)}`}>
      <CalendarClockIcon aria-hidden className="size-3.5" />
      <span className="sr-only">Rescheduled.</span>
      was {formatShort(match.rescheduledFrom)}
    </span>
  );
}

function Dot({ match }: { match: MyMatch }) {
  const done = match.outcome && match.outcome !== "no_game";
  return (
    <span
      aria-hidden
      className={cn(
        "absolute left-[-5px] top-[7px] size-[11px] rounded-full border-2 bg-white",
        done && "border-neutral-950 bg-neutral-950",
        !done && match.when === "past" && !match.catchUp && "border-orange-500",
        !done && (match.when !== "past" || match.catchUp) && "border-neutral-300",
      )}
    />
  );
}

export function YourMatches({ view, action }: { view: LeagueView; action?: (match: MyMatch) => React.ReactNode }) {
  const { round, me, matches } = view;

  if (round.status === "upcoming") {
    return (
      <div className="mt-4 text-sm text-neutral-700">
        <p>
          Round {round.number} starts {formatDay(round.nights[0])}.
          {view.currentRound &&
            ` Opponents are set when Round ${view.currentRound.number} ends on ${formatDay(view.currentRound.lastNight)}.`}
        </p>
        <ol className="mt-4 space-y-1.5 text-neutral-600">
          {round.nights.map((night, index) => (
            <li key={night}>
              Week {index + 1} · {formatDay(night)}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (!me) {
    return <p className="mt-4 text-sm text-neutral-600">You were not in Round {round.number}.</p>;
  }

  const allPlayed = matches.length > 0 && matches.every((match) => !match.opponent || match.outcome);
  const lastNight = round.nights[round.nights.length - 1];
  const played = matches.filter((match) => match.opponent).length;

  return (
    <div className="mt-4">
      {matches.length === 0 ? (
        <p className="text-sm text-neutral-600">No matches left in Round {round.number}.</p>
      ) : (
        <ol className="ml-[5px] space-y-5 border-l border-neutral-200">
          {matches.map((match) => {
            const result = resultText(match);
            if (!match.opponent) {
              return (
                <li key={match.id} className="relative pl-6">
                  <Dot match={match} />
                  <div className="text-xs text-neutral-500">{formatDay(match.date)}</div>
                  <div className="text-sm text-neutral-500">No match · open spot</div>
                </li>
              );
            }
            if (match.when === "today") {
              return (
                <li key={match.id} className="relative pl-6">
                  <Dot match={match} />
                  <div className="rounded-xl border border-neutral-300 p-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-semibold">{match.startTime >= "17:00" ? "Tonight" : "Today"}</span>
                      <span className="text-xs text-neutral-500">
                        {formatDay(match.date)}
                        <Moved match={match} />
                      </span>
                    </div>
                    <div className="mt-2 text-lg font-semibold tracking-tight">
                      <Link href={`/players/${match.opponentId}`} className="underline decoration-neutral-300 underline-offset-4 hover:decoration-neutral-950">
                        {match.opponent}
                      </Link>
                    </div>
                    <div className={cn("mt-0.5 text-sm", TONE[result.tone])}>{result.text}</div>
                    {action && <div className="mt-4">{action(match)}</div>}
                  </div>
                </li>
              );
            }
            return (
              <li key={match.id} className="relative pl-6">
                <Dot match={match} />
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-neutral-500">
                      {formatDay(match.date)}
                      <Moved match={match} />
                    </div>
                    <div className="truncate text-sm font-medium">
                      <Link href={`/players/${match.opponentId}`} className="underline decoration-neutral-300 underline-offset-4 hover:decoration-neutral-950">
                        {match.opponent}
                      </Link>
                    </div>
                    <div className={cn("text-sm", TONE[result.tone])}>{result.text}</div>
                  </div>
                  {action && <div className="shrink-0">{action(match)}</div>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {round.status === "finished" && me.finalPlace && (
        <p className="mt-6 text-sm text-neutral-800">
          You finished {ordinal(me.finalPlace)} in Level {me.level}
          {me.movement === "up" && ` and moved up to Level ${me.level - 1}`}
          {me.movement === "down" && ` and moved down to Level ${me.level + 1}`}
          {me.movement === "stay" && ` and stayed in Level ${me.level}`}.
        </p>
      )}
      {round.status === "current" && allPlayed && (
        <p className="mt-6 text-sm text-neutral-800">
          {played === 1 ? "Your match is played." : `All ${played} matches played.`} Round {round.number} ends{" "}
          {formatDay(lastNight)}.
        </p>
      )}
    </div>
  );
}
