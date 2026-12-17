"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { saveScore } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDay, ordinal } from "@/lib/dates";
import type { MyMatch } from "@/lib/leagues";
import type { ScoreInput } from "@/lib/scores";
import { cn } from "@/lib/utils";
import { checkScore, getRuleSet, placeAfter, walkoverResult } from "@/rules";
import type { GameInput, MatchRecord } from "@/rules";

type Props = {
  match: MyMatch;
  leagueName: string;
  ruleSet: string;
  level: number;
  position: number;
  positions: number[];
  records: MatchRecord[];
  primary?: boolean;
};

type Mode = "played" | "walkover";

function toNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function ScoreButton({ match, leagueName, ruleSet, level, position, positions, records, primary }: Props) {
  const router = useRouter();
  const rules = getRuleSet(ruleSet);
  const opponent = match.opponent ?? "";
  const entered = Boolean(match.outcome);
  const wasWalkover = match.outcome === "walkover_final" || match.outcome === "walkover_provisional";

  const blank = () =>
    Array.from({ length: rules.match.bestOf }, (_, i) => {
      const game = match.outcome === "played" ? match.games?.[i] : undefined;
      return game ? [String(game[0]), String(game[1])] : ["", ""];
    });

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>(wasWalkover ? "walkover" : "played");
  const [games, setGames] = useState<string[][]>(blank);
  const [touched, setTouched] = useState(false);
  const [absent, setAbsent] = useState<"opponent" | "me">(wasWalkover && match.mine < match.theirs ? "me" : "opponent");
  const [reason, setReason] = useState<"cancelled" | "no_show">(match.outcome === "walkover_final" ? "no_show" : "cancelled");
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const parsed = useMemo(() => games.map(([a, b]): GameInput => [toNumber(a), toNumber(b)]), [games]);
  const check = useMemo(() => checkScore(parsed, rules), [parsed, rules]);

  // The result as it would be stored, from this player's side of the match.
  const outcome = useMemo(() => {
    if (mode === "played") {
      if (check.status !== "valid") return null;
      return { kind: "played" as const, mine: check.gamesA, theirs: check.gamesB };
    }
    const result = walkoverResult(absent === "opponent" ? "a" : "b", reason, rules);
    return { kind: result.outcome, mine: result.gamesA, theirs: result.gamesB };
  }, [mode, check, absent, reason, rules]);

  const place = useMemo(() => {
    if (!outcome) return null;
    const record: MatchRecord =
      match.side === "a"
        ? { a: position, b: match.opponentPosition, outcome: outcome.kind, gamesA: outcome.mine, gamesB: outcome.theirs }
        : { a: match.opponentPosition, b: position, outcome: outcome.kind, gamesA: outcome.theirs, gamesB: outcome.mine };
    const { before, after } = placeAfter(position, positions, records, record, rules);
    return before === after ? `Stays ${ordinal(after)}` : `${ordinal(before)} → ${ordinal(after)}`;
  }, [outcome, match, position, positions, records, rules]);

  let resultLine = "";
  if (outcome?.kind === "played") {
    resultLine =
      outcome.mine > outcome.theirs
        ? `You win ${outcome.mine}–${outcome.theirs}`
        : `${opponent} wins ${outcome.theirs}–${outcome.mine}`;
  } else if (outcome) {
    const score = `${rules.walkover.gamesAwarded}–0`;
    const who = outcome.mine > outcome.theirs ? `You get a ${score}` : `${opponent} gets a ${score}`;
    resultLine = outcome.kind === "walkover_provisional" ? `${who}, until the match is played` : who;
  }

  function show() {
    setMode(wasWalkover ? "walkover" : "played");
    setGames(blank());
    setTouched(false);
    setFailed(null);
    setOpen(true);
  }

  function setGame(index: number, column: 0 | 1, value: string) {
    setFailed(null);
    setGames((current) => current.map((game, i) => (i === index ? (column === 0 ? [value, game[1]] : [game[0], value]) : game)));
  }

  function submit() {
    if (!outcome) return;
    const input: ScoreInput =
      mode === "played"
        ? { matchId: match.id, mode: "played", games: parsed }
        : { matchId: match.id, mode: "walkover", absent, reason };
    setFailed(null);
    startTransition(async () => {
      try {
        const result = await saveScore(input);
        if (!result.ok) {
          setFailed(result.error);
          return;
        }
        setOpen(false);
        toast.success(result.message);
        router.refresh();
      } catch {
        const kept =
          outcome.kind === "played"
            ? outcome.mine > outcome.theirs
              ? `Your ${outcome.mine}–${outcome.theirs} win over ${opponent}`
              : `Your ${outcome.mine}–${outcome.theirs} loss to ${opponent}`
            : "The walkover";
        setFailed(`Couldn't save ${mode === "played" ? "score" : "walkover"}. ${kept} is still in the form.`);
      }
    });
  }

  const showError = mode === "played" && check.status === "invalid" && touched;
  const saveLabel = failed?.startsWith("Couldn't") ? "Try again" : mode === "played" ? "Save score" : "Save walkover";

  return (
    <>
      <Button
        type="button"
        variant={primary && !entered ? "default" : "outline"}
        onClick={show}
        className={cn(primary ? "h-9 w-full text-sm" : "h-8 px-3 text-[13px] whitespace-nowrap")}
      >
        {entered ? "Change score" : "Enter score"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{entered ? "Change score" : "Enter score"}</DialogTitle>
            <DialogDescription>
              You vs {opponent} · {formatDay(match.date)} · {leagueName}
            </DialogDescription>
            {entered && match.enteredBy && <p className="text-xs text-neutral-500">Entered by {match.enteredBy}</p>}
          </DialogHeader>

          <div role="tablist" aria-label="How the match ended" className="grid grid-cols-2 rounded-lg bg-neutral-100 p-1">
            {(["played", "walkover"] as Mode[]).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={mode === value}
                onClick={() => {
                  setMode(value);
                  setFailed(null);
                }}
                className={cn(
                  "h-8 rounded-md text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-neutral-400",
                  mode === value ? "bg-white text-neutral-950 shadow-sm" : "text-neutral-600",
                )}
              >
                {value === "played" ? "Played" : "Walkover"}
              </button>
            ))}
          </div>

          {mode === "played" ? (
            <div>
              <div className="grid grid-cols-[1fr_72px_72px] items-center gap-x-3 gap-y-2">
                <span />
                <span className="text-center text-xs font-medium text-neutral-500">You</span>
                <span className="truncate text-center text-xs font-medium text-neutral-500" title={opponent}>
                  {opponent.split(" ")[0]}
                </span>
                {games.map((game, index) => (
                  <div key={index} className="contents">
                    <span className="text-sm text-neutral-700">Game {index + 1}</span>
                    {([0, 1] as const).map((column) => (
                      <input
                        key={column}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={2}
                        value={game[column]}
                        onChange={(event) => setGame(index, column, event.target.value.replace(/\D/g, ""))}
                        onBlur={() => setTouched(true)}
                        aria-label={`Game ${index + 1}, ${column === 0 ? "you" : opponent}`}
                        className="h-9 w-full rounded-lg border border-neutral-200 text-center text-sm tabular-nums outline-none focus-visible:border-neutral-950"
                      />
                    ))}
                  </div>
                ))}
              </div>
              <p role={showError ? "alert" : undefined} className={cn("mt-3 min-h-5 text-sm", showError ? "text-red-600" : "text-neutral-500")}>
                {showError && check.status === "invalid"
                  ? check.message
                  : check.status === "valid"
                    ? ""
                    : `A match is the best of ${rules.match.bestOf} games.`}
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-sm">
              <fieldset>
                <legend className="text-xs font-medium text-neutral-500">Who could not play</legend>
                <div className="mt-2 space-y-2">
                  {(["opponent", "me"] as const).map((value) => (
                    <label key={value} className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="radio"
                        name="absent"
                        checked={absent === value}
                        onChange={() => setAbsent(value)}
                        className="size-4 accent-neutral-950"
                      />
                      {value === "opponent" ? opponent : "You"}
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="text-xs font-medium text-neutral-500">What happened</legend>
                <div className="mt-2 space-y-2">
                  {(["cancelled", "no_show"] as const).map((value) => (
                    <label key={value} className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="radio"
                        name="reason"
                        checked={reason === value}
                        onChange={() => setReason(value)}
                        className="size-4 accent-neutral-950"
                      />
                      {value === "cancelled"
                        ? "Cancelled with notice"
                        : `Did not show, or was over ${rules.walkover.lateAfterMinutes} minutes late`}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          {outcome && (
            <dl className="space-y-1.5 border-t border-neutral-200 pt-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">Result</dt>
                <dd className="text-right font-medium">{resultLine}</dd>
              </div>
              {place && (
                <div className="flex justify-between gap-4">
                  <dt className="text-neutral-500">Your place in Level {level}</dt>
                  <dd className="text-right font-medium tabular-nums">{place}</dd>
                </div>
              )}
            </dl>
          )}

          {failed && (
            <p role="alert" className="text-sm text-red-600">
              {failed}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="h-9">
              Cancel
            </Button>
            <Button type="button" onClick={submit} disabled={!outcome || pending} className="h-9">
              {saveLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
