"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { joinLeague } from "@/app/actions";
import { Button } from "@/components/ui/button";
import type { LevelRow } from "@/lib/leagues";

export function LevelPicker({ slug, levels }: { slug: string; levels: LevelRow[] }) {
  const [state, action, pending] = useActionState(joinLeague, {});
  const [picked, setPicked] = useState<number | null>(null);
  const level = levels.some((row) => row.level === picked && row.spotsLeft > 0) ? picked : null;

  return (
    <form action={action} className="mt-6">
      <input type="hidden" name="slug" value={slug} />
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-neutral-200 text-left text-xs font-medium text-neutral-500">
            <th className="w-10 py-2" />
            <th className="py-2 font-medium">Level</th>
            <th className="py-2 text-right font-medium">Spots left</th>
          </tr>
        </thead>
        <tbody>
          {levels.map((row) => {
            const full = row.spotsLeft === 0;
            const id = `level-${row.level}`;
            return (
              <tr key={row.level} className="border-b border-neutral-100">
                <td className="py-3">
                  <input
                    id={id}
                    type="radio"
                    name="level"
                    value={row.level}
                    disabled={full}
                    checked={level === row.level}
                    onChange={() => setPicked(row.level)}
                    className="size-4 accent-neutral-950 disabled:opacity-40"
                  />
                </td>
                <td className="py-3">
                  <label htmlFor={id} className={full ? "text-neutral-400" : "cursor-pointer font-medium"}>
                    Level {row.level}
                  </label>
                </td>
                <td className={full ? "py-3 text-right text-neutral-400" : "py-3 text-right tabular-nums"}>
                  {full ? "Full" : row.spotsLeft}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {state.error && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {state.error}
        </p>
      )}
      <div className="mt-6 flex items-center gap-4">
        <Button type="submit" disabled={pending || level === null} className="h-10 px-5 text-[15px]">
          Join league
        </Button>
        <Link href="/discover" className="text-sm font-medium text-neutral-600 hover:text-neutral-950">
          Back to leagues
        </Link>
      </div>
    </form>
  );
}
