"use server";

import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { Player } from "@/db/entities";
import { joinLevel } from "@/lib/leagues";
import { answerHit, askToHit, cancelHit, setOpenToHit, withdrawAsk } from "@/lib/partners";
import type { ActionResult } from "@/lib/partners";
import { rescheduleMatch } from "@/lib/reschedule";
import type { RescheduleInput, RescheduleResult } from "@/lib/reschedule";
import { recordScoreWithRating } from "@/lib/scores";
import type { ScoreInput, ScoreResult } from "@/lib/scores";
import { requirePlayer } from "@/lib/session";

export type FormState = { error?: string };

export async function saveName(_: FormState, formData: FormData): Promise<FormState> {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  if (!name) return { error: "Enter your name." };
  if (name.length > 60) return { error: "Use 60 characters or fewer." };

  // The name lives on the sign-in account, so "Manage account" and the profile always agree.
  const [firstName, ...rest] = name.split(" ");
  try {
    const client = await clerkClient();
    await client.users.updateUser(userId, { firstName, lastName: rest.join(" ") });
  } catch {
    // a Clerk application with names turned off refuses this; the name is still saved below
  }

  const user = await currentUser();
  const imageUrl = user?.hasImage ? user.imageUrl : null;
  const db = await getDb();
  const existing = await db.manager.findOne(Player, { where: { clerkUserId: userId } });
  if (existing) {
    await db.manager.update(Player, { id: existing.id }, { name, imageUrl });
  } else {
    await db.manager.insert(Player, { clerkUserId: userId, name, imageUrl });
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
  const result = await recordScoreWithRating(player.id, input);
  if (result.ok) revalidatePath("/league/[slug]", "page");
  return result;
}

// Copies the name and picture from the sign-in account onto the player's profile.
export async function syncAccount(): Promise<void> {
  const user = await currentUser();
  if (!user) return;
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim().slice(0, 60);
  const db = await getDb();
  await db.manager.update(
    Player,
    { clerkUserId: user.id },
    { imageUrl: user.hasImage ? user.imageUrl : null, ...(name ? { name } : {}) },
  );
}

export async function reschedule(input: RescheduleInput): Promise<RescheduleResult> {
  const player = await requirePlayer();
  const result = await rescheduleMatch(player.id, input);
  if (result.ok) revalidatePath("/league/[slug]", "page");
  return result;
}

export async function saveOpenToHit(open: boolean, note: string): Promise<ActionResult> {
  const player = await requirePlayer();
  const result = await setOpenToHit(player.id, open, note);
  if (result.ok) revalidatePath("/partners");
  return result;
}

export async function sendHitAsk(input: { toId: string; date: string; time: string; note: string }): Promise<ActionResult> {
  const player = await requirePlayer();
  const result = await askToHit(player.id, input);
  if (result.ok) revalidatePath("/partners");
  return result;
}

export async function answerHitAsk(requestId: string, accept: boolean): Promise<ActionResult> {
  const player = await requirePlayer();
  const result = await answerHit(player.id, requestId, accept);
  if (result.ok) revalidatePath("/partners");
  return result;
}

export async function withdrawHitAsk(requestId: string): Promise<ActionResult> {
  const player = await requirePlayer();
  const result = await withdrawAsk(player.id, requestId);
  if (result.ok) revalidatePath("/partners");
  return result;
}

export async function cancelArrangedHit(requestId: string): Promise<ActionResult> {
  const player = await requirePlayer();
  const result = await cancelHit(player.id, requestId);
  if (result.ok) revalidatePath("/partners");
  return result;
}
