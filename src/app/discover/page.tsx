import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { LeagueCard } from "@/components/league-card";
import { listLeagues } from "@/lib/leagues";
import { requirePlayer } from "@/lib/session";

export default async function DiscoverPage() {
  const player = await requirePlayer();
  const leagues = await listLeagues(player.id);
  leagues.sort((a, b) => a.nextNight.localeCompare(b.nextNight) || a.startTime.localeCompare(b.startTime));

  return (
    <>
      <AppHeader player={player} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">Join a league</h1>
        <p className="mt-6 text-sm text-neutral-500">
          {leagues.length} {leagues.length === 1 ? "league" : "leagues"}
        </p>
        <ul className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {leagues.map((card) => (
            <LeagueCard key={card.slug} card={card}>
              <h2 className="truncate text-[15px] font-semibold">
                <Link
                  href={card.joinedLevel ? `/league/${card.slug}` : `/discover/${card.slug}`}
                  className="outline-none after:absolute after:inset-0 after:rounded-xl"
                >
                  {card.name}
                </Link>
              </h2>
            </LeagueCard>
          ))}
        </ul>
      </main>
    </>
  );
}
