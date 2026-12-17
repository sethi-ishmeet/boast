import { AppHeader } from "@/components/app-header";
import { listLeagues } from "@/lib/leagues";
import { requirePlayer } from "@/lib/session";
import { LeagueBrowser } from "./league-browser";

export default async function DiscoverPage() {
  const player = await requirePlayer();
  const leagues = await listLeagues(player.id);

  return (
    <>
      <AppHeader player={player} wide />
      <main className="flex-1">
        <LeagueBrowser leagues={leagues} />
      </main>
    </>
  );
}
