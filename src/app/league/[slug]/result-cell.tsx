"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDay } from "@/lib/dates";
import type { GridCell } from "@/lib/leagues";
import { cn } from "@/lib/utils";

type Cell = NonNullable<GridCell>;

const NOTE: Record<string, string> = {
  walkover_final: "Walkover. No games were played.",
  walkover_provisional: "Walkover for now. A played score replaces it.",
  no_game: "No score was entered before the round ended.",
};

// A result in the grid. Opens the match's game scores, to read only.
export function ResultCell({ cell }: { cell: Cell }) {
  const { detail } = cell;
  return (
    <Popover>
      <PopoverTrigger
        aria-label={`${detail.players[0]} v ${detail.players[1]}, ${cell.score}. Show game scores`}
        className="cursor-pointer rounded-md px-1 py-0.5 tabular-nums underline decoration-neutral-300 underline-offset-4 outline-none hover:decoration-neutral-950 focus-visible:ring-2 focus-visible:ring-neutral-300 data-[popup-open]:decoration-neutral-950"
      >
        {cell.score}
        {cell.note && <span className="ml-0.5 inline-block text-[10px] text-neutral-500 no-underline">w/o</span>}
      </PopoverTrigger>
      <PopoverContent align="center" className="w-60 text-left text-sm">
        <div className="font-medium text-neutral-950">
          {detail.players[0]} v {detail.players[1]}
        </div>
        <div className="mt-0.5 text-xs text-neutral-500">
          {formatDay(detail.date)} · {detail.court}
        </div>
        {detail.games ? (
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-xs text-neutral-500">
                <th className="py-1 text-left font-medium">Game</th>
                <th className="w-16 truncate py-1 text-right font-medium">{detail.players[0].split(" ")[0]}</th>
                <th className="w-16 truncate py-1 text-right font-medium">{detail.players[1].split(" ")[0]}</th>
              </tr>
            </thead>
            <tbody>
              {detail.games.map(([first, second], index) => (
                <tr key={index} className="border-t border-neutral-100">
                  <td className="py-1.5 text-neutral-600">{index + 1}</td>
                  <td className={cn("py-1.5 text-right tabular-nums", first > second && "font-semibold")}>{first}</td>
                  <td className={cn("py-1.5 text-right tabular-nums", second > first && "font-semibold")}>{second}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-3 text-neutral-700">{NOTE[detail.outcome] ?? ""}</p>
        )}
        {detail.enteredBy && <div className="mt-3 text-xs text-neutral-500">Entered by {detail.enteredBy}</div>}
      </PopoverContent>
    </Popover>
  );
}
