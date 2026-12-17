import { redirect } from "next/navigation";
import { myLeagues } from "@/lib/leagues";
import { requirePlayer } from "@/lib/session";

export default async function LeagueIndex() {
  const player = await requirePlayer();
  const leagues = await myLeagues(player.id);
  redirect(leagues.length ? `/league/${leagues[0].slug}` : "/discover");
}
