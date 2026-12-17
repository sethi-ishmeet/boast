import type { Player } from "@/db/entities";
import { myLeagues } from "@/lib/leagues";
import { pendingAsks } from "@/lib/partners";
import { LeagueMenu } from "./league-menu";
import { Logo } from "./logo";

export async function AppHeader({
  player,
  currentSlug,
  wide,
}: {
  player: Player;
  currentSlug?: string;
  // full-width pages line the header up with the page edges
  wide?: boolean;
}) {
  const [leagues, asks] = await Promise.all([myLeagues(player.id), pendingAsks(player.id)]);
  return (
    <header className="border-b border-neutral-200">
      <div
        className={
          wide
            ? "flex h-14 w-full items-center justify-between gap-4 px-5 lg:px-8"
            : "mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-5"
        }
      >
        <Logo href="/league" />
        <LeagueMenu
          playerId={player.id}
          playerName={player.name}
          imageUrl={player.imageUrl}
          asks={asks}
          currentSlug={currentSlug}
          leagues={leagues.map(({ slug, name, toEnter }) => ({ slug, name, toEnter }))}
        />
      </div>
    </header>
  );
}
