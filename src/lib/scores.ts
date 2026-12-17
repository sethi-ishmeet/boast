import { In } from "typeorm";
import { getDb } from "@/db";
import { League, Match, Player, Round, Spot } from "@/db/entities";
import { matchIsOn } from "@/db/rounds";
import { checkScore, formatRating, getRuleSet, walkoverResult } from "@/rules";
import { ratingOf } from "./ratings";
import type { GameInput } from "@/rules";

export type ScoreInput =
  | { matchId: string; mode: "played"; games: GameInput[] }
  | { matchId: string; mode: "walkover"; absent: "me" | "opponent"; reason: "cancelled" | "no_show" };

export type ScoreResult = { ok: true; message: string } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A score counts as soon as either player enters it. Only the two players in
// the match can enter or change it, and only while the round is open.
export async function recordScore(playerId: string, input: ScoreInput): Promise<ScoreResult> {
  if (!UUID.test(input.matchId)) return { ok: false, error: "This match could not be found." };
  const db = await getDb();

  return db.transaction(async (em): Promise<ScoreResult> => {
    await em.query("select id from league_match where id = $1 for update", [input.matchId]);
    const match = await em.findOne(Match, { where: { id: input.matchId } });
    if (!match) return { ok: false, error: "This match could not be found." };

    const round = await em.findOneOrFail(Round, { where: { id: match.roundId } });
    if (round.status !== "current") {
      return { ok: false, error: `Round ${round.number} has ended. Its scores can't be changed.` };
    }
    const league = await em.findOneOrFail(League, { where: { id: round.leagueId } });
    const rules = getRuleSet(league.ruleSet);

    const spots = await em.find(Spot, {
      where: { roundId: round.id, level: match.level, position: In([match.spotA, match.spotB]) },
    });
    const a = spots.find((s) => s.position === match.spotA);
    const b = spots.find((s) => s.position === match.spotB);
    if (!a?.playerId || !b?.playerId || !matchIsOn(match, a, b)) {
      return { ok: false, error: "This match is not on the schedule." };
    }
    const side = a.playerId === playerId ? "a" : b.playerId === playerId ? "b" : null;
    if (!side) return { ok: false, error: "Only the two players in a match can enter its score." };

    const opponentId = side === "a" ? b.playerId : a.playerId;
    const opponent = (await em.findOne(Player, { where: { id: opponentId } }))?.name ?? "your opponent";
    const changed = Boolean(match.outcome);
    let message: string;

    if (input.mode === "played") {
      const games = (Array.isArray(input.games) ? input.games : []).map(
        ([mine, theirs]): GameInput => (side === "a" ? [mine, theirs] : [theirs, mine]),
      );
      while (games.length < rules.match.bestOf) games.push([null, null]);
      const check = checkScore(games.slice(0, rules.match.bestOf), rules);
      if (check.status === "invalid") return { ok: false, error: check.message };
      if (check.status === "incomplete") return { ok: false, error: check.hint };

      match.outcome = "played";
      match.games = check.games;
      match.gamesA = check.gamesA;
      match.gamesB = check.gamesB;
      const mine = side === "a" ? check.gamesA : check.gamesB;
      const theirs = side === "a" ? check.gamesB : check.gamesA;
      message = `${changed ? "Score changed" : "Score saved"}. You ${mine > theirs ? "beat" : "lost to"} ${opponent} ${mine}–${theirs}.`;
    } else {
      const winner = input.absent === "opponent" ? side : side === "a" ? "b" : "a";
      const result = walkoverResult(winner, input.reason === "no_show" ? "no_show" : "cancelled", rules);
      match.outcome = result.outcome;
      match.games = null;
      match.gamesA = result.gamesA;
      match.gamesB = result.gamesB;
      const score = `${rules.walkover.gamesAwarded}–0`;
      const forNow = result.outcome === "walkover_provisional" ? " for now" : "";
      message =
        winner === side
          ? `Walkover saved. You get a ${score} against ${opponent}${forNow}.`
          : `Walkover saved. ${opponent} gets a ${score}${forNow}.`;
    }

    match.enteredBy = playerId;
    match.enteredAt = new Date();
    await em.save(match);
    return { ok: true, message };
  });
}

// Saves the score and adds what it did to the player's rating to the message.
export async function recordScoreWithRating(playerId: string, input: ScoreInput): Promise<ScoreResult> {
  const before = await ratingOf(playerId);
  const result = await recordScore(playerId, input);
  if (!result.ok) return result;
  const after = await ratingOf(playerId);
  if (before === null || after === null || before === after) return result;
  return { ok: true, message: `${result.message} Your rating: ${formatRating(before)} → ${formatRating(after)}.` };
}
