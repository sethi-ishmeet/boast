import type { AvatarPlayer } from "@/components/avatar";
import { getDb } from "@/db";
import { HitRequest, Player } from "@/db/entities";
import type { Club, HitStatus } from "@/db/entities";
import { addDays, formatDay, formatTime, todayIn } from "./dates";
import { shortName } from "./names";
import { loadLeagueData, ratingsFrom } from "./ratings";

export type Partner = {
  face: AvatarPlayer;
  rating: number;
  // their rating minus yours, in hundredths
  gap: number;
  club: string;
  // plays at one of the viewer's own clubs
  sameClub: boolean;
  note: string | null;
  asked: boolean;
};

export type HitAsk = {
  id: string;
  other: AvatarPlayer;
  date: string;
  time: string;
  note: string | null;
  status: HitStatus;
};

export type PartnerView = {
  inLeague: boolean;
  open: boolean;
  note: string;
  today: string;
  lastDay: string;
  // the three best fits: close in rating, with the viewer's own club first
  recommended: Partner[];
  // every player in the viewer's city who is open to a hit, closest rating first
  partners: Partner[];
  incoming: HitAsk[];
  outgoing: HitAsk[];
  arranged: HitAsk[];
};

export type ActionResult = { ok: true; message: string } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAYS_AHEAD = 30;
const FALLBACK_ZONE = "America/Toronto";

// Players who are open to a hit, in the viewer's city, closest rating first,
// with the asks the viewer has sent and received.
export async function getPartnerView(playerId: string): Promise<PartnerView> {
  const db = await getDb();
  const data = await loadLeagueData();
  const ratings = ratingsFrom(data);
  const me = data.players.find((p) => p.id === playerId);

  const current = new Map(data.rounds.filter((r) => r.status === "current").map((r) => [r.id, r]));
  const leagues = new Map(data.leagues.map((l) => [l.id, l]));
  const clubs = new Map(data.clubs.map((c) => [c.id, c]));
  const homeClub = new Map<string, Club>();
  const clubIds = new Map<string, Set<string>>();
  const cities = new Map<string, Set<string>>();
  for (const spot of data.spots) {
    const round = spot.playerId ? current.get(spot.roundId) : undefined;
    const club = round ? clubs.get(leagues.get(round.leagueId)?.clubId ?? "") : undefined;
    if (!spot.playerId || !club) continue;
    if (!homeClub.has(spot.playerId)) homeClub.set(spot.playerId, club);
    const list = cities.get(spot.playerId) ?? new Set<string>();
    list.add(club.city);
    cities.set(spot.playerId, list);
    const played = clubIds.get(spot.playerId) ?? new Set<string>();
    played.add(club.id);
    clubIds.set(spot.playerId, played);
  }

  const face = (p: Player): AvatarPlayer => ({ id: p.id, name: p.name, imageUrl: p.imageUrl, illustrated: p.clerkUserId === null });
  const faces = new Map(data.players.map((p) => [p.id, face(p)]));
  const today = todayIn(homeClub.get(playerId)?.timezone ?? FALLBACK_ZONE);
  const myCities = cities.get(playerId) ?? new Set<string>();
  const myRating = ratings.get(playerId)?.rating ?? 0;

  const requests = await db.manager.find(HitRequest, {
    where: [{ fromPlayerId: playerId }, { toPlayerId: playerId }],
    order: { createdAt: "DESC" },
  });
  const waiting = new Set(requests.filter((r) => r.fromPlayerId === playerId && r.status === "pending").map((r) => r.toPlayerId));
  const ask = (r: HitRequest): HitAsk => {
    const otherId = r.fromPlayerId === playerId ? r.toPlayerId : r.fromPlayerId;
    return {
      id: r.id,
      other: faces.get(otherId) ?? { id: otherId, name: "A player", imageUrl: null, illustrated: false },
      date: r.playDate,
      time: r.startTime,
      note: r.note,
      status: r.status,
    };
  };

  const myClubs = clubIds.get(playerId) ?? new Set<string>();
  const partners = data.players
    .filter((p) => p.openToHit && p.id !== playerId && [...(cities.get(p.id) ?? [])].some((city) => myCities.has(city)))
    .map((p): Partner => {
      const rating = ratings.get(p.id)?.rating ?? 0;
      return {
        face: face(p),
        rating,
        gap: rating - myRating,
        club: homeClub.get(p.id)?.name ?? "",
        sameClub: [...(clubIds.get(p.id) ?? [])].some((id) => myClubs.has(id)),
        note: p.hitNote,
        asked: waiting.has(p.id),
      };
    })
    .sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap) || a.face.name.localeCompare(b.face.name));
  // a player at another club counts as a quarter of a rating point further away
  const fit = (p: Partner) => Math.abs(p.gap) + (p.sameClub ? 0 : 25);
  const recommended = [...partners].sort((a, b) => fit(a) - fit(b)).slice(0, 3);

  return {
    inLeague: myCities.size > 0,
    open: me?.openToHit ?? false,
    note: me?.hitNote ?? "",
    today,
    lastDay: addDays(today, DAYS_AHEAD),
    recommended,
    partners,
    incoming: requests.filter((r) => r.toPlayerId === playerId && r.status === "pending").map(ask),
    outgoing: requests.filter((r) => r.fromPlayerId === playerId && r.status !== "accepted").slice(0, 6).map(ask),
    arranged: requests
      .filter((r) => r.status === "accepted" && r.playDate >= today)
      .map(ask)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)),
  };
}

export async function pendingAsks(playerId: string): Promise<number> {
  const db = await getDb();
  return db.manager.count(HitRequest, { where: { toPlayerId: playerId, status: "pending" } });
}

export async function setOpenToHit(playerId: string, open: boolean, note: string): Promise<ActionResult> {
  const text = note.trim().replace(/\s+/g, " ");
  if (text.length > 80) return { ok: false, error: "Use 80 characters or fewer." };
  const db = await getDb();
  await db.manager.update(Player, { id: playerId }, { openToHit: open, hitNote: open && text ? text : null });
  return { ok: true, message: open ? "You are open to a hit." : "You are no longer listed." };
}

export async function askToHit(
  playerId: string,
  input: { toId: string; date: string; time: string; note: string },
): Promise<ActionResult> {
  if (!UUID.test(input.toId) || input.toId === playerId) return { ok: false, error: "This player is not open to a hit right now." };
  if (!DATE.test(input.date) || Number.isNaN(Date.parse(`${input.date}T12:00:00Z`))) return { ok: false, error: "Pick a date." };
  if (!TIME.test(input.time)) return { ok: false, error: "Pick a time." };
  const note = input.note.trim().replace(/\s+/g, " ");
  if (note.length > 140) return { ok: false, error: "Use 140 characters or fewer." };

  const db = await getDb();
  const to = await db.manager.findOne(Player, { where: { id: input.toId } });
  if (!to?.openToHit) return { ok: false, error: "This player is not open to a hit right now." };

  const today = todayIn(FALLBACK_ZONE);
  if (input.date < today) return { ok: false, error: "Pick today or a later date." };
  if (input.date > addDays(today, DAYS_AHEAD)) return { ok: false, error: `Pick a date in the next ${DAYS_AHEAD} days.` };

  const waiting = await db.manager.count(HitRequest, {
    where: { fromPlayerId: playerId, toPlayerId: to.id, status: "pending" },
  });
  if (waiting > 0) return { ok: false, error: `You already have an ask waiting with ${shortName(to.name)}.` };

  await db.manager.insert(HitRequest, {
    fromPlayerId: playerId,
    toPlayerId: to.id,
    playDate: input.date,
    startTime: input.time,
    note: note || null,
    status: "pending",
  });
  return { ok: true, message: `Ask sent to ${shortName(to.name)} for ${formatDay(input.date)} at ${formatTime(input.time)}.` };
}

// Only the player who was asked can answer, and only once.
export async function answerHit(playerId: string, requestId: string, accept: boolean): Promise<ActionResult> {
  if (!UUID.test(requestId)) return { ok: false, error: "This ask could not be found." };
  const db = await getDb();
  const request = await db.manager.findOne(HitRequest, { where: { id: requestId } });
  if (!request || request.toPlayerId !== playerId) return { ok: false, error: "This ask could not be found." };
  if (request.status !== "pending") return { ok: false, error: "This ask has already been answered." };

  await db.manager.update(HitRequest, { id: request.id }, { status: accept ? "accepted" : "declined", answeredAt: new Date() });
  const from = shortName((await db.manager.findOne(Player, { where: { id: request.fromPlayerId } }))?.name ?? "the player");
  return {
    ok: true,
    message: accept
      ? `Hit arranged with ${from} for ${formatDay(request.playDate)} at ${formatTime(request.startTime)}.`
      : `Ask from ${from} declined.`,
  };
}

// The player who sent an ask can take it back while it is still waiting.
export async function withdrawAsk(playerId: string, requestId: string): Promise<ActionResult> {
  if (!UUID.test(requestId)) return { ok: false, error: "This ask could not be found." };
  const db = await getDb();
  const request = await db.manager.findOne(HitRequest, { where: { id: requestId } });
  if (!request || request.fromPlayerId !== playerId) return { ok: false, error: "This ask could not be found." };
  if (request.status !== "pending") return { ok: false, error: "This ask has already been answered." };
  await db.manager.delete(HitRequest, { id: request.id });
  return { ok: true, message: "Ask withdrawn." };
}

// Either player can cancel a hit that was arranged.
export async function cancelHit(playerId: string, requestId: string): Promise<ActionResult> {
  if (!UUID.test(requestId)) return { ok: false, error: "This hit could not be found." };
  const db = await getDb();
  const request = await db.manager.findOne(HitRequest, { where: { id: requestId } });
  if (!request || (request.fromPlayerId !== playerId && request.toPlayerId !== playerId)) {
    return { ok: false, error: "This hit could not be found." };
  }
  if (request.status !== "accepted") return { ok: false, error: "This hit is not arranged." };
  await db.manager.update(HitRequest, { id: request.id }, { status: "cancelled", answeredAt: new Date() });
  const otherId = request.fromPlayerId === playerId ? request.toPlayerId : request.fromPlayerId;
  const other = shortName((await db.manager.findOne(Player, { where: { id: otherId } }))?.name ?? "the player");
  return { ok: true, message: `Hit with ${other} cancelled.` };
}
