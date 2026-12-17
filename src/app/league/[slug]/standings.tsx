import Link from "next/link";
import { Avatar } from "@/components/avatar";
import type { LeagueView } from "@/lib/leagues";
import { cn } from "@/lib/utils";
import { formatRating } from "@/rules";

export function LevelTabs({ view }: { view: LeagueView }) {
  return (
    <nav aria-label="Levels" className="-mx-5 overflow-x-auto px-5">
      <ul className="flex min-w-max gap-1 border-b border-neutral-200">
        {Array.from({ length: view.levels }, (_, i) => i + 1).map((level) => (
          <li key={level}>
            <Link
              href={`/league/${view.slug}?round=${view.round.number}&level=${level}`}
              scroll={false}
              aria-current={level === view.level ? "page" : undefined}
              className={cn(
                "-mb-px block border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap",
                level === view.level
                  ? "border-neutral-950 text-neutral-950"
                  : "border-transparent text-neutral-500 hover:text-neutral-900",
              )}
            >
              Level {level}
              {view.me?.level === level && <span className="ml-1.5 text-xs font-normal text-neutral-500">you</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const MOVE = {
  current: { up: "Up", down: "Down" },
  finished: { up: "Moved up", down: "Moved down" },
};

export function StandingsTable({ view }: { view: LeagueView }) {
  const finished = view.round.status === "finished";
  if (view.standings.length === 0) {
    return <p className="mt-4 text-sm text-neutral-600">Nobody is in Level {view.level} yet.</p>;
  }
  return (
    <table className="mt-2 w-full text-sm">
      <thead>
        <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
          <th className="w-8 py-2 font-medium">#</th>
          <th className="py-2 font-medium">Player</th>
          <th className="hidden w-20 py-2 text-right font-medium sm:table-cell">Rating</th>
          <th className="w-14 py-2 text-right font-medium sm:w-16">Played</th>
          <th className="w-14 py-2 text-right font-medium sm:w-24">
            <span className="sm:hidden">Won</span>
            <span className="hidden sm:inline">Games won</span>
          </th>
          <th className="w-16 py-2 pl-3 font-medium sm:w-28 sm:pl-4">{finished ? "Result" : "Move"}</th>
        </tr>
      </thead>
      <tbody>
        {view.standings.map((row) => (
          <tr key={row.position} className={cn("border-b border-neutral-100", row.isMe && "bg-neutral-50")}>
            <td className="py-2.5 tabular-nums text-neutral-500">{row.place}</td>
            <td className={cn("py-2", row.isMe && "font-semibold")}>
              <span className="flex items-center gap-2.5">
                <Avatar player={row.face} className="size-7 text-[10px]" />
                <Link href={`/players/${row.playerId}`} className="underline decoration-neutral-300 underline-offset-4 hover:decoration-neutral-950">
                  {row.isMe ? "You" : row.name}
                </Link>
              </span>
            </td>
            <td className="hidden py-2.5 text-right tabular-nums text-neutral-600 sm:table-cell">
              {row.rating === null ? "" : formatRating(row.rating)}
            </td>
            <td className="py-2.5 text-right tabular-nums">{row.played}</td>
            <td className="py-2.5 text-right font-medium tabular-nums">{row.gamesWon}</td>
            <td
              className={cn(
                "py-2.5 pl-3 whitespace-nowrap sm:pl-4",
                row.move === "up" && "text-emerald-700",
                row.move === "down" && "text-orange-700",
              )}
            >
              {row.move && (
                <>
                  <span className="sm:hidden">{MOVE.current[row.move]}</span>
                  <span className="hidden sm:inline">{MOVE[finished ? "finished" : "current"][row.move]}</span>
                </>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ResultsGrid({ view }: { view: LeagueView }) {
  if (view.standings.length < 2) return null;
  return (
    <div className="mt-10">
      <h3 className="text-sm font-semibold">Results</h3>
      <div className="-mx-5 mt-2 overflow-x-auto px-5">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-xs text-neutral-500">
              <th className="py-2 text-left font-medium">Player</th>
              {view.standings.map((row) => (
                <th key={row.position} className="w-14 py-2 text-center font-medium tabular-nums">
                  {row.place}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.standings.map((row, r) => (
              <tr key={row.position} className="border-b border-neutral-100">
                <th scope="row" className={cn("py-2.5 pr-3 text-left font-normal whitespace-nowrap", row.isMe && "font-semibold")}>
                  <span className="mr-2 tabular-nums text-neutral-500">{row.place}</span>
                  <Link href={`/players/${row.playerId}`} className="underline decoration-neutral-300 underline-offset-4 hover:decoration-neutral-950">
                    {row.isMe ? "You" : row.name}
                  </Link>
                </th>
                {view.grid[r].map((cell, c) => (
                  <td
                    key={view.standings[c].position}
                    className={cn("py-2.5 text-center tabular-nums", r === c && "bg-neutral-100")}
                    title={cell?.note}
                  >
                    {r === c ? "" : cell ? (
                      <>
                        {cell.score}
                        {cell.note && <span className="ml-0.5 text-[10px] text-neutral-500">w/o</span>}
                      </>
                    ) : (
                      <span className="text-neutral-300">—</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
