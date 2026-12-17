import { In } from "typeorm";
import { getDb } from "@/db";
import { Club, Email, League, Match, Player, Round, Spot } from "@/db/entities";
import { matchIsOn } from "@/db/rounds";
import { formatDay, formatTime, todayIn } from "./dates";

export type RescheduleInput = { matchId: string; date: string; time: string };
export type RescheduleResult = { ok: true; message: string } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// Either player can move a match that has no score yet, to any day from today
// until the round's last match night. Both players get an email about it.
export async function rescheduleMatch(playerId: string, input: RescheduleInput): Promise<RescheduleResult> {
  if (!UUID.test(input.matchId)) return { ok: false, error: "This match could not be found." };
  if (!DATE.test(input.date) || Number.isNaN(Date.parse(`${input.date}T12:00:00Z`))) return { ok: false, error: "Pick a date." };
  if (!TIME.test(input.time)) return { ok: false, error: "Pick a time." };
  const db = await getDb();

  return db.transaction(async (em): Promise<RescheduleResult> => {
    await em.query("select id from league_match where id = $1 for update", [input.matchId]);
    const match = await em.findOne(Match, { where: { id: input.matchId } });
    if (!match) return { ok: false, error: "This match could not be found." };

    const round = await em.findOneOrFail(Round, { where: { id: match.roundId } });
    if (round.status !== "current") return { ok: false, error: `Round ${round.number} has ended. Its matches can't be moved.` };
    if (match.outcome) return { ok: false, error: "This match already has a score, so it can't be moved." };

    const league = await em.findOneOrFail(League, { where: { id: round.leagueId } });
    const club = await em.findOneOrFail(Club, { where: { id: league.clubId } });
    const spots = await em.find(Spot, {
      where: { roundId: round.id, level: match.level, position: In([match.spotA, match.spotB]) },
    });
    const a = spots.find((s) => s.position === match.spotA);
    const b = spots.find((s) => s.position === match.spotB);
    if (!a?.playerId || !b?.playerId || !matchIsOn(match, a, b)) return { ok: false, error: "This match is not on the schedule." };
    if (a.playerId !== playerId && b.playerId !== playerId) {
      return { ok: false, error: "Only the two players in a match can move it." };
    }

    const today = todayIn(club.timezone);
    const lastNight = round.nights[round.nights.length - 1];
    if (input.date < today) return { ok: false, error: "Pick today or a later date." };
    if (input.date > lastNight) {
      return { ok: false, error: `Pick a date up to ${formatDay(lastNight)}, when Round ${round.number} ends.` };
    }
    if (input.date === match.playedOn && input.time === match.startTime) {
      return { ok: false, error: "That is the time the match is already set for." };
    }

    const was = `${formatDay(match.playedOn)} at ${formatTime(match.startTime)}`;
    const now = `${formatDay(input.date)} at ${formatTime(input.time)}`;
    match.rescheduledFrom = match.rescheduledFrom ?? match.playedOn;
    match.playedOn = input.date;
    match.startTime = input.time;
    await em.save(match);

    const players = await em.find(Player, { where: { id: In([a.playerId, b.playerId]) } });
    const name = (id: string) => players.find((p) => p.id === id)?.name ?? "your opponent";
    const emails = [a.playerId, b.playerId].map((to) => {
      const other = to === a.playerId ? b.playerId : a.playerId;
      const mover = to === playerId ? "You" : name(playerId);
      return {
        playerId: to as string,
        matchId: match.id,
        kind: "match_rescheduled",
        subject: `Your match against ${name(other as string)} has moved to ${formatDay(input.date)}`,
        body: [
          `Hi ${name(to as string).split(" ")[0]},`,
          "",
          `${mover} moved your ${league.name} match against ${name(other as string)}.`,
          "",
          `Was: ${was}`,
          `Now: ${now}, ${match.court}`,
          "",
          club.name,
        ].join("\n"),
      };
    });
    await em.insert(Email, emails);

    const opponent = name(a.playerId === playerId ? b.playerId : a.playerId);
    return { ok: true, message: `Match moved to ${now}. An email to you and ${opponent} is queued.` };
  });
}
