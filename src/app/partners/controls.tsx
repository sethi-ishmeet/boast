"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { answerHitAsk, cancelArrangedHit, saveOpenToHit, sendHitAsk, withdrawHitAsk } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDay, formatTime } from "@/lib/dates";

const field =
  "h-9 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-sm outline-none focus-visible:border-neutral-950";

export function OpenForm({ open, note }: { open: boolean; note: string }) {
  const router = useRouter();
  const [on, setOn] = useState(open);
  const [text, setText] = useState(note);
  const [pending, startTransition] = useTransition();
  const changed = on !== open || (on && text.trim() !== note);

  function save() {
    startTransition(async () => {
      try {
        const result = await saveOpenToHit(on, text);
        if (result.ok) {
          toast.success(result.message);
          router.refresh();
        } else {
          toast.error(result.error);
        }
      } catch {
        toast.error("Couldn't save. Try again.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-neutral-200 p-4">
      <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
        <input type="checkbox" checked={on} onChange={(event) => setOn(event.target.checked)} className="size-4 accent-neutral-950" />
        Open to a hit
      </label>
      {on && (
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Your availability"
          aria-label="Your availability"
          maxLength={80}
          className="h-9 w-full sm:w-72"
        />
      )}
      <Button type="button" onClick={save} disabled={!changed || pending} className="h-9 px-4 sm:ml-auto">
        Save
      </Button>
    </div>
  );
}

export function AskButton({
  toId,
  name,
  today,
  lastDay,
  asked,
}: {
  toId: string;
  name: string;
  today: string;
  lastDay: string;
  asked: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("19:00");
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ready = date >= today && date <= lastDay && time !== "";

  if (asked) return <span className="text-xs whitespace-nowrap text-neutral-500">Ask sent</span>;

  function submit() {
    setFailed(null);
    startTransition(async () => {
      try {
        const result = await sendHitAsk({ toId, date, time, note });
        if (!result.ok) {
          setFailed(result.error);
          return;
        }
        setOpen(false);
        toast.success(result.message);
        router.refresh();
      } catch {
        setFailed("Couldn't send the ask. Your day, time and note are still in the form.");
      }
    });
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)} className="h-8 px-3 text-[13px] whitespace-nowrap">
        Ask to hit
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ask to hit</DialogTitle>
            <DialogDescription>You and {name}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={`hit-date-${toId}`}>Day</Label>
              <input
                id={`hit-date-${toId}`}
                type="date"
                value={date}
                min={today}
                max={lastDay}
                onChange={(event) => setDate(event.target.value)}
                className={field}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`hit-time-${toId}`}>Time</Label>
              <input
                id={`hit-time-${toId}`}
                type="time"
                step={300}
                value={time}
                onChange={(event) => setTime(event.target.value)}
                className={field}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`hit-note-${toId}`}>Note</Label>
            <Input
              id={`hit-note-${toId}`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Court, or anything they should know"
              maxLength={140}
              className="h-9"
            />
          </div>
          {ready && (
            <p className="text-sm text-neutral-600">
              {formatDay(date)} at {formatTime(time)}
            </p>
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
              {failed?.startsWith("Couldn't") ? "Try again" : "Send ask"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AnswerButtons({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function answer(accept: boolean) {
    startTransition(async () => {
      try {
        const result = await answerHitAsk(id, accept);
        if (result.ok) toast.success(result.message);
        else toast.error(result.error);
        router.refresh();
      } catch {
        toast.error("Couldn't save your answer. Try again.");
      }
    });
  }

  return (
    <span className="flex shrink-0 gap-2">
      <Button type="button" onClick={() => answer(true)} disabled={pending} className="h-8 px-3 text-[13px]">
        Accept
      </Button>
      <Button type="button" variant="outline" onClick={() => answer(false)} disabled={pending} className="h-8 px-3 text-[13px]">
        Decline
      </Button>
    </span>
  );
}

// "Withdraw" on an ask that is still waiting, or "Cancel" on a hit that was
// arranged. Both ask for confirmation first.
export function EndButton({ id, kind, name, when }: { id: string; kind: "withdraw" | "cancel"; name: string; when: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const withdraw = kind === "withdraw";

  function end() {
    startTransition(async () => {
      try {
        const result = withdraw ? await withdrawHitAsk(id) : await cancelArrangedHit(id);
        if (result.ok) toast.success(result.message);
        else toast.error(result.error);
        setOpen(false);
        router.refresh();
      } catch {
        toast.error(withdraw ? "Couldn't withdraw the ask. Try again." : "Couldn't cancel the hit. Try again.");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="cursor-pointer rounded-sm text-[13px] font-medium text-neutral-950 underline decoration-neutral-300 underline-offset-4 outline-none hover:decoration-neutral-950 focus-visible:ring-2 focus-visible:ring-neutral-300"
      >
        {withdraw ? "Withdraw" : "Cancel"}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{withdraw ? "Withdraw this ask?" : "Cancel this hit?"}</DialogTitle>
            <DialogDescription>
              {withdraw
                ? `Your ask to ${name} for ${when} will be removed.`
                : `Your hit with ${name} on ${when} will be cancelled.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="h-9">
              {withdraw ? "Keep ask" : "Keep hit"}
            </Button>
            <Button type="button" onClick={end} disabled={pending} className="h-9">
              {withdraw ? "Withdraw ask" : "Cancel hit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
