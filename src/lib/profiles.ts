import type { AvatarPlayer } from "@/components/avatar";
import type { Match, Spot } from "@/db/entities";
import { levelStandings } from "@/db/rounds";
import { rankByRating, ratingRules } from "@/rules";
import { formatShort } from "./dates";
import type { MatchOutcome, Movement } from "@/rules";
import { loadLeagueData, ratingsFrom, spotHolders } from "./ratings";

export type ProfileLeague = {
  slug: string;
  name: string;
  club: string;
  level: number;
  place: number;
  inLevel: number;
  ratingRank: number;
  inLeague: number;
};

export type ProfileMatch = {
  id: string;
  date: string;
  league: string;
  opponent: AvatarPlayer;
  outcome: MatchOutcome;
  mine: number;
  theirs: number;
  // rating after the match and how far it moved
  rating: number | null;
  change: number | null;
};

export type ProfileRound = {
  key: string;
  league: string;
  round: number;
  status: "finished" | "current";
  level: number;
  place: number | null;
  movement: Movement | null;
};

export type HeadToHead = {
  won: number;
  lost: number;
  gamesWon: number;
  gamesLost: number;
  last: { date: string; mine: number; theirs: number } | null;
  next: { date: string; time: string } | null;
};

export type Profile = {
  player: AvatarPlayer;
  openToHit: boolean;
  hitNote: string | null;
  // the signed-in viewer's record against this player, from the viewer's side
  headToHead: HeadToHead | null;
  rating: number;
  rated: number;
  provisional: boolean;
  provisionalUntil: number;
  rank: number | null;
  rankedPlayers: number;
  record: { won: number; lost: number; gamesWon: number; gamesLost: number };
  // rating at the start and after each rated match, oldest first
  trend: { rating: number; change: number | null; date: string | null; detail: string }[];
  leagues: ProfileLeague[];
  matches: ProfileMatch[];
  rounds: ProfileRound[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getProfile(playerId: string, viewerId: string | null = null): Promise<Profile | null> {
  if (!UUID.test(playerId)) return null;
  const data = await loadLeagueData();
  const player = data.players.find((p) => p.id === playerId);
  if (!player) return null;

  const ratings = ratingsFrom(data);
  const mine = ratings.get(playerId);
  const faces = new Map(
    data.players.map((p): [string, AvatarPlayer] => [
      p.id,
      { id: p.id, name: p.name, imageUrl: p.imageUrl, illustrated: p.clerkUserId === null },
    ]),
  );
  const rounds = new Map(data.rounds.map((r) => [r.id, r]));
  const leagues = new Map(data.leagues.map((l) => [l.id, l]));
  const clubs = new Map(data.clubs.map((c) => [c.id, c]));
  const holders = spotHolders(data.spots);
  const leagueOf = (roundId: string) => leagues.get(rounds.get(roundId)?.leagueId ?? "");

  const spotsByRound = new Map<string, Spot[]>();
  for (const spot of data.spots) {
    const list = spotsByRound.get(spot.roundId);
    if (list) list.push(spot);
    else spotsByRound.set(spot.roundId, [spot]);
  }
  const matchesByRound = new Map<string, Match[]>();
  for (const match of data.matches) {
    const list = matchesByRound.get(match.roundId);
    if (list) list.push(match);
    else matchesByRound.set(match.roundId, [match]);
  }

  // everyone holding a spot in a current round is ranked
  const active = [
    ...new Set(
      data.spots.flatMap((s) => (s.playerId && rounds.get(s.roundId)?.status === "current" ? [s.playerId] : [])),
    ),
  ];
  const overall = rankByRating(active, ratings);
  const overallIndex = overall.indexOf(playerId);

  const mySpots = data.spots.filter((s) => s.playerId === playerId);

  const inLeagues: ProfileLeague[] = [];
  for (const spot of mySpots) {
    const round = rounds.get(spot.roundId);
    const league = leagueOf(spot.roundId);
    if (!round || !league || round.status !== "current") continue;
    const roundSpots = spotsByRound.get(round.id) ?? [];
    const standings = levelStandings(league, spot.level, roundSpots, matchesByRound.get(round.id) ?? []);
    const members = roundSpots.flatMap((s) => (s.playerId ? [s.playerId] : []));
    inLeagues.push({
      slug: league.slug,
      name: league.name,
      club: clubs.get(league.clubId)?.name ?? "",
      level: spot.level,
      place: standings.find((row) => row.spot === spot.position)?.place ?? standings.length,
      inLevel: standings.length,
      ratingRank: rankByRating(members, ratings).indexOf(playerId) + 1,
      inLeague: members.length,
    });
  }
  inLeagues.sort((a, b) => a.name.localeCompare(b.name));

  const steps = new Map((mine?.history ?? []).map((step) => [step.matchId, step]));
  const record = { won: 0, lost: 0, gamesWon: 0, gamesLost: 0 };
  const played: ProfileMatch[] = [];
  for (const match of data.matches) {
    if (!match.outcome || match.outcome === "no_game") continue;
    const a = holders.get(`${match.roundId}:${match.level}:${match.spotA}`);
    const b = holders.get(`${match.roundId}:${match.level}:${match.spotB}`);
    if (!a || !b || (a !== playerId && b !== playerId)) continue;
    const isA = a === playerId;
    const gamesFor = isA ? match.gamesA : match.gamesB;
    const gamesAgainst = isA ? match.gamesB : match.gamesA;
    record.gamesWon += gamesFor;
    record.gamesLost += gamesAgainst;
    if (gamesFor > gamesAgainst) record.won += 1;
    else record.lost += 1;
    const step = steps.get(match.id);
    const opponentId = isA ? b : a;
    played.push({
      id: match.id,
      date: match.playedOn,
      league: leagueOf(match.roundId)?.name ?? "",
      opponent: faces.get(opponentId) ?? { id: opponentId, name: "", imageUrl: null, illustrated: false },
      outcome: match.outcome,
      mine: gamesFor,
      theirs: gamesAgainst,
      rating: step?.after ?? null,
      change: step?.change ?? null,
    });
  }
  played.sort((x, y) => y.date.localeCompare(x.date) || y.id.localeCompare(x.id));

  const history: ProfileRound[] = mySpots
    .flatMap((spot): ProfileRound[] => {
      const round = rounds.get(spot.roundId);
      const league = leagueOf(spot.roundId);
      if (!round || !league || round.status === "upcoming") return [];
      return [
        {
          key: `${league.slug}:${round.number}`,
          league: league.name,
          round: round.number,
          status: round.status,
          level: spot.level,
          place: spot.finalPlace,
          movement: spot.movement,
        },
      ];
    })
    .sort((x, y) => x.league.localeCompare(y.league) || y.round - x.round);

  let headToHead: HeadToHead | null = null;
  if (viewerId && viewerId !== playerId) {
    headToHead = { won: 0, lost: 0, gamesWon: 0, gamesLost: 0, last: null, next: null };
    for (const match of data.matches) {
      const a = holders.get(`${match.roundId}:${match.level}:${match.spotA}`);
      const b = holders.get(`${match.roundId}:${match.level}:${match.spotB}`);
      const viewerIsA = a === viewerId && b === playerId;
      if (!viewerIsA && !(a === playerId && b === viewerId)) continue;
      if (!match.outcome) {
        const open = rounds.get(match.roundId)?.status === "current";
        if (open && (!headToHead.next || match.playedOn < headToHead.next.date)) {
          headToHead.next = { date: match.playedOn, time: match.startTime };
        }
        continue;
      }
      if (match.outcome === "no_game") continue;
      const forViewer = viewerIsA ? match.gamesA : match.gamesB;
      const against = viewerIsA ? match.gamesB : match.gamesA;
      headToHead.gamesWon += forViewer;
      headToHead.gamesLost += against;
      if (forViewer > against) headToHead.won += 1;
      else headToHead.lost += 1;
      if (!headToHead.last || match.playedOn > headToHead.last.date) {
        headToHead.last = { date: match.playedOn, mine: forViewer, theirs: against };
      }
    }
  }

  const start = mine?.history[0]?.before ?? mine?.rating ?? ratingRules.startByLevel[ratingRules.startByLevel.length - 1];
  return {
    player: faces.get(player.id) as AvatarPlayer,
    openToHit: player.openToHit,
    hitNote: player.hitNote,
    headToHead,
    rating: mine?.rating ?? start,
    rated: mine?.rated ?? 0,
    provisional: mine?.provisional ?? true,
    provisionalUntil: ratingRules.provisionalUntil,
    rank: overallIndex === -1 ? null : overallIndex + 1,
    rankedPlayers: overall.length,
    record,
    trend: [
      { rating: start, change: null, date: null, detail: "Starting rating" },
      ...(mine?.history ?? []).map((step) => ({
        rating: step.after,
        change: step.change,
        date: formatShort(step.date),
        detail: `${formatShort(step.date)} · ${step.gamesFor > step.gamesAgainst ? "Won" : "Lost"} ${step.gamesFor}–${step.gamesAgainst} v ${faces.get(step.opponent)?.name ?? ""}`,
      })),
    ],
    leagues: inLeagues,
    matches: played,
    rounds: history,
  };
}
