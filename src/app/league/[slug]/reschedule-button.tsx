"use client";

import { CalendarClockIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { reschedule } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { formatDay, formatTime } from "@/lib/dates";
import type { MyMatch } from "@/lib/leagues";

type Props = {
  match: MyMatch;
  leagueName: string;
  today: string;
  // the round's last match night; a match cannot move past it
  lastNight: string;
  roundNumber: number;
  withLabel?: boolean;
};

const field =
  "h-9 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-sm outline-none focus-visible:border-neutral-950";

export function RescheduleButton({ match, leagueName, today, lastNight, roundNumber, withLabel }: Props) {
  const router = useRouter();
  const start = match.date < today ? today : match.date;
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(start);
  const [time, setTime] = useState(match.startTime);
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const outOfRange = date !== "" && (date < today || date > lastNight);
  const unchanged = date === match.date && time === match.startTime;
  const ready = date !== "" && time !== "" && !outOfRange && !unchanged;

  function show() {
    setDate(start);
    setTime(match.startTime);
    setFailed(null);
    setOpen(true);
  }

  function submit() {
    setFailed(null);
    startTransition(async () => {
      try {
        const result = await reschedule({ matchId: match.id, date, time });
        if (!result.ok) {
          setFailed(result.error);
          return;
        }
        setOpen(false);
        toast.success(result.message);
        router.refresh();
      } catch {
        setFailed("Couldn't move the match. Your new date and time are still in the form.");
      }
    });
  }

  return (
    <>
      {withLabel ? (
        <Button type="button" variant="outline" onClick={show} className="h-9 w-full gap-1.5 text-sm">
          <CalendarClockIcon className="size-4" />
          Reschedule
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={show}
          aria-label={`Reschedule match against ${match.opponent}`}
          title="Reschedule"
          className="size-8"
        >
          <CalendarClockIcon className="size-4" />
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reschedule match</DialogTitle>
            <DialogDescription>
              You vs {match.opponent} · {formatDay(match.date)} at {formatTime(match.startTime)} · {leagueName}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={`date-${match.id}`}>Date</Label>
              <input
                id={`date-${match.id}`}
                type="date"
                value={date}
                min={today}
                max={lastNight}
                onChange={(event) => {
                  setDate(event.target.value);
                  setFailed(null);
                }}
                className={field}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`time-${match.id}`}>Time</Label>
              <input
                id={`time-${match.id}`}
                type="time"
                step={300}
                value={time}
                onChange={(event) => {
                  setTime(event.target.value);
                  setFailed(null);
                }}
                className={field}
              />
            </div>
          </div>

          <p role={outOfRange ? "alert" : undefined} className={outOfRange ? "min-h-5 text-sm text-red-600" : "min-h-5 text-sm text-neutral-500"}>
            {outOfRange
              ? date < today
                ? "Pick today or a later date."
                : `Pick a date up to ${formatDay(lastNight)}, when Round ${roundNumber} ends.`
              : `Round ${roundNumber} ends ${formatDay(lastNight)}.`}
          </p>

          {ready && (
            <dl className="border-t border-neutral-200 pt-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">New time</dt>
                <dd className="text-right font-medium">
                  {formatDay(date)} at {formatTime(time)} · {match.court}
                </dd>
              </div>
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
            <Button type="button" onClick={submit} disabled={!ready || pending} className="h-9">
              {failed?.startsWith("Couldn't") ? "Try again" : "Reschedule match"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
