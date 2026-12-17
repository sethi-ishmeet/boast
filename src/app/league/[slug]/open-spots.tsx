"use client";

import { LinkIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

// Shown under a level's standings while it has room: how many spots are open
// and a link a member can send to someone who wants to join.
export function OpenSpots({ slug, level, spotsLeft }: { slug: string; level: number; spotsLeft: number }) {
  if (spotsLeft <= 0) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/discover/${slug}`);
      toast.success("Invite link copied.");
    } catch {
      toast.error("Couldn't copy the link.");
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm">
      <span className="text-neutral-700">
        {spotsLeft} open {spotsLeft === 1 ? "spot" : "spots"} in Level {level}
      </span>
      <Button type="button" variant="outline" onClick={copy} className="h-8 gap-1.5 bg-white px-3 text-[13px]">
        <LinkIcon className="size-3.5" />
        Copy invite link
      </Button>
    </div>
  );
}
