import type { Player } from "@/db/entities";
import { myLeagues } from "@/lib/leagues";
import { LeagueMenu } from "./league-menu";
import { Logo } from "./logo";

export async function AppHeader({ player, currentSlug }: { player: Player; currentSlug?: string }) {
  const leagues = await myLeagues(player.id);
  return (
    <header className="border-b border-neutral-200">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-5">
        <Logo href="/league" />
        <LeagueMenu
          playerName={player.name}
          currentSlug={currentSlug}
          leagues={leagues.map(({ slug, name, toEnter }) => ({ slug, name, toEnter }))}
        />
      </div>
    </header>
  );
}
