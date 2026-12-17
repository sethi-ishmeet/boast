"use client";

import { useRouter } from "next/navigation";
import type { RoundOption } from "@/lib/leagues";

export function RoundPicker({ slug, rounds, value }: { slug: string; rounds: RoundOption[]; value: number }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-neutral-500">Round</span>
      <select
        value={value}
        onChange={(event) => router.push(`/league/${slug}?round=${event.target.value}`)}
        className="h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-neutral-300"
      >
        {rounds.map((round) => (
          <option key={round.number} value={round.number}>
            {round.label}
          </option>
        ))}
      </select>
    </label>
  );
}
