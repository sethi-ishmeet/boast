import { AppHeader } from "@/components/app-header";
import { listLeagues } from "@/lib/leagues";
import { requirePlayer } from "@/lib/session";
import { Cards, LeagueBrowser } from "./league-browser";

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
        <LeagueBrowser leagues={open} />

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
