"use server";

import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { Player } from "@/db/entities";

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
