import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { LeagueCard } from "@/components/league-card";
import { listLeagues } from "@/lib/leagues";
import type { LeagueCard as Card } from "@/lib/leagues";
import { requirePlayer } from "@/lib/session";

function Cards({ cards }: { cards: Card[] }) {
  return (
    <ul className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {cards.map((card) => (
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
  );
}

export default async function DiscoverPage() {
  const player = await requirePlayer();
  const leagues = await listLeagues(player.id);
  leagues.sort((a, b) => a.nextNight.localeCompare(b.nextNight) || a.startTime.localeCompare(b.startTime));
  const open = leagues.filter((card) => !card.joinedLevel);
  const joined = leagues.filter((card) => card.joinedLevel);

  return (
    <>
      <AppHeader player={player} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">Join a league</h1>
        {open.length > 0 ? (
          <>
            <p className="mt-6 text-sm text-neutral-500">
              {open.length} {open.length === 1 ? "league" : "leagues"}
            </p>
            <Cards cards={open} />
          </>
        ) : (
          <p className="mt-6 text-sm text-neutral-600">You are in every league.</p>
        )}

        {joined.length > 0 && (
          <section aria-labelledby="your-leagues" className="mt-12">
            <h2 id="your-leagues" className="text-sm font-semibold">
              Your leagues
            </h2>
            <Cards cards={joined} />
          </section>
        )}
      </main>
    </>
  );
}
