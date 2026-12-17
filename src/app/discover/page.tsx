import { AppHeader } from "@/components/app-header";
import { listLeagues } from "@/lib/leagues";
import { requirePlayer } from "@/lib/session";
import { LeagueBrowser } from "./league-browser";

export default async function DiscoverPage() {
  const player = await requirePlayer();
  const leagues = await listLeagues(player.id);

  return (
    <>
      <AppHeader player={player} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">Join a league</h1>
        <LeagueBrowser leagues={leagues} />
      </main>
    </>
  );
}
