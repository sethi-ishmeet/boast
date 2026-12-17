import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { Player } from "@/db/entities";

export async function getPlayer(): Promise<{ userId: string | null; player: Player | null }> {
  const { userId } = await auth();
  if (!userId) return { userId: null, player: null };
  const db = await getDb();
  const player = await db.manager.findOne(Player, { where: { clerkUserId: userId } });
  return { userId, player };
}

// Signed out goes to sign-in; a new account gives its name first.
export async function requirePlayer(): Promise<Player> {
  const { userId, player } = await getPlayer();
  if (!userId) redirect("/sign-in");
  if (!player) redirect("/name");
  return player;
}
