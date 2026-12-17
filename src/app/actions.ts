"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { Player } from "@/db/entities";
import { joinLevel } from "@/lib/leagues";
import { recordScore } from "@/lib/scores";
import type { ScoreInput, ScoreResult } from "@/lib/scores";
import { requirePlayer } from "@/lib/session";

export type FormState = { error?: string };

export async function saveName(_: FormState, formData: FormData): Promise<FormState> {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  if (!name) return { error: "Enter your name." };
  if (name.length > 60) return { error: "Use 60 characters or fewer." };

  const db = await getDb();
  const existing = await db.manager.findOne(Player, { where: { clerkUserId: userId } });
  if (existing) {
    await db.manager.update(Player, { id: existing.id }, { name });
  } else {
    await db.manager.insert(Player, { clerkUserId: userId, name });
  }
  redirect("/league");
}

export async function joinLeague(_: FormState, formData: FormData): Promise<FormState> {
  const player = await requirePlayer();
  const slug = String(formData.get("slug") ?? "");
  const level = Number(formData.get("level"));
  if (!Number.isInteger(level) || level < 1) return { error: "Pick a level." };

  const result = await joinLevel(slug, level, player.id);
  if (!result.ok) {
    revalidatePath(`/discover/${slug}`);
    return { error: result.error };
  }
  redirect(`/league/${slug}?joined=${result.level}`);
}

export async function saveScore(input: ScoreInput): Promise<ScoreResult> {
  const player = await requirePlayer();
  const result = await recordScore(player.id, input);
  if (result.ok) revalidatePath("/league/[slug]", "page");
  return result;
}
