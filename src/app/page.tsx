import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { getPublicStandings } from "@/lib/leagues";
import { formatRating } from "@/rules";

export default async function Home() {
  const { userId } = await auth();
  if (userId) redirect("/league");
  const standings = await getPublicStandings().catch(() => null);

  return (
    <>
      <header className="border-b border-neutral-200">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-5">
          <Logo />
          <Link href="/sign-in" className="text-sm font-medium text-neutral-700 hover:text-neutral-950">
            Sign in
          </Link>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 py-14 lg:grid-cols-2">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Find squash leagues around you</h1>
          <p className="mt-5 max-w-md text-lg text-neutral-600">
            For squash players: pick a level with a spot left, then enter your scores and follow the standings.
          </p>
          <Button render={<Link href="/sign-up" />} size="lg" className="mt-8 h-11 px-6 text-[15px]" nativeButton={false}>
            Create account
          </Button>
        </div>
        {standings && (
          <div className="rounded-2xl border border-neutral-200 p-4 sm:p-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[15px] font-semibold">{standings.league}</h2>
              <span className="text-xs whitespace-nowrap text-neutral-500">
                Level {standings.level} · Round {standings.round}
              </span>
            </div>
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                  <th className="w-8 py-2 font-medium">#</th>
                  <th className="py-2 font-medium">Player</th>
                  <th className="w-12 py-2 text-right font-medium sm:w-16">Rating</th>
                  <th className="hidden w-16 py-2 text-right font-medium sm:table-cell">Played</th>
                  <th className="w-12 py-2 text-right font-medium sm:w-24">
                    <span className="sm:hidden">Won</span>
                    <span className="hidden sm:inline">Games won</span>
                  </th>
                  <th className="w-14 py-2 pl-3 font-medium sm:w-16 sm:pl-4">Move</th>
                </tr>
              </thead>
              <tbody>
                {standings.rows.map((row) => (
                  <tr key={row.place} className="border-b border-neutral-100 last:border-0">
                    <td className="py-2.5 tabular-nums text-neutral-500">{row.place}</td>
                    <td className="py-2">
                      <span className="flex items-center gap-2.5 whitespace-nowrap">
                        <Avatar player={row.face} className="size-7 text-[10px]" />
                        {row.name}
                      </span>
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-neutral-600">
                      {row.rating === null ? "" : formatRating(row.rating)}
                    </td>
                    <td className="hidden py-2.5 text-right tabular-nums sm:table-cell">{row.played}</td>
                    <td className="py-2.5 text-right font-medium tabular-nums">{row.gamesWon}</td>
                    <td className={row.move === "up" ? "py-2.5 pl-3 text-emerald-700 sm:pl-4" : "py-2.5 pl-3 text-orange-700 sm:pl-4"}>
                      {row.move === "up" ? "Up" : row.move === "down" ? "Down" : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
