import "reflect-metadata";
import { IsNull } from "typeorm";
import type { DataSource, EntityManager } from "typeorm";
import { getRuleSet } from "../rules";
import type { GameScore, RuleSet } from "../rules";
import { addDays, addMinutes, todayIn, weekday } from "../lib/dates";
import { Club, League, Match, Player, Round, Spot } from "./entities";
import { LEVELS, closeCurrentRound, createRoundDraw, matchIsOn, spotKey } from "./rounds";

const TIMEZONE = "America/Toronto";

type LeagueSeed = {
  slug: string;
  name: string;
  club: string;
  area: string;
  city: string;
  latitude: number;
  longitude: number;
  matchDay: number;
  firstStart: string;
  currentRound: number;
  currentWeek: number;
  // level -> spot positions with nobody in them. The lowest open spot in a
  // level always has an opponent in the current week, so a new member's first
  // match night is never empty.
  open: Record<number, number[]>;
};

const LEAGUES: LeagueSeed[] = [
  {
    slug: "northgate-box-league",
    name: "Northgate Box League",
    club: "Northgate Rec Centre",
    area: "North York",
    city: "Toronto",
    latitude: 43.7615,
    longitude: -79.4111,
    matchDay: 3,
    firstStart: "18:40",
    currentRound: 2,
    currentWeek: 4,
    open: { 2: [1], 4: [5, 6], 5: [3], 6: [1, 2, 3] },
  },
  {
    slug: "mill-street-box-league",
    name: "Mill Street Box League",
    club: "Mill Street Squash Club",
    area: "Distillery District",
    city: "Toronto",
    latitude: 43.6503,
    longitude: -79.3596,
    matchDay: 5,
    firstStart: "19:20",
    currentRound: 2,
    currentWeek: 3,
    open: { 1: [4], 3: [2], 5: [6], 6: [5] },
  },
  {
    slug: "lakeside-lunch-league",
    name: "Lakeside Lunch League",
    club: "Lakeside Athletic Club",
    area: "Humber Bay",
    city: "Toronto",
    latitude: 43.6229,
    longitude: -79.478,
    matchDay: 1,
    firstStart: "12:15",
    currentRound: 3,
    currentWeek: 2,
    open: { 4: [3], 6: [6] },
  },
  {
    slug: "harbour-early-birds",
    name: "Harbour Early Birds",
    club: "Harbour Racquet Club",
    area: "Harbourfront",
    city: "Toronto",
    latitude: 43.6389,
    longitude: -79.3817,
    matchDay: 4,
    firstStart: "06:30",
    currentRound: 4,
    currentWeek: 1,
    open: { 2: [2], 3: [4, 6], 4: [1], 5: [2, 3], 6: [4, 5, 6] },
  },
  {
    slug: "elmwood-weekend-boxes",
    name: "Elmwood Weekend Boxes",
    club: "Elmwood Community Centre",
    area: "Notre-Dame-de-Grâce",
    city: "Montreal",
    latitude: 45.4727,
    longitude: -73.6145,
    matchDay: 6,
    firstStart: "10:00",
    currentRound: 2,
    currentWeek: 5,
    open: { 5: [4] },
  },
  {
    slug: "campus-evening-league",
    name: "Campus Evening League",
    club: "Campus Sports Centre",
    area: "Downtown",
    city: "Montreal",
    latitude: 45.5048,
    longitude: -73.5772,
    matchDay: 2,
    firstStart: "20:00",
    currentRound: 2,
    currentWeek: 2,
    open: { 3: [1], 4: [4, 5], 6: [2, 6] },
  },
];

// Northgate Level 2, current round: who holds each spot and what has been played.
const NORTHGATE_LEVEL_2 = {
  names: { 2: "Sam Whitfield", 3: "Kenji Mori", 4: "Priya Nair", 5: "Hannah Clarke", 6: "Omar Haddad" } as Record<number, string>,
  results: { "3:4": [3, 2], "5:6": [3, 1], "2:5": [3, 1], "4:6": [3, 0], "2:6": [3, 2], "3:5": [3, 1] } as Record<string, [number, number]>,
};

const FIRST_NAMES = [
  "Alex", "Maya", "Daniel", "Sofia", "Liam", "Aisha", "Noah", "Chloe", "Ravi", "Elena", "Marcus", "Tomas", "Dana",
  "Grace", "Ian", "Lena", "Victor", "Naomi", "Felix", "Ingrid", "Owen", "Zara", "Hugo", "Leila", "Simon", "Tara",
  "Andre", "Mei", "Jonas", "Carmen", "Peter", "Yuki", "Colin", "Farah", "Martin", "Nadia", "Ben", "Rosa", "Kofi", "Emma",
];
const LAST_NAMES = [
  "Bell", "Reyes", "Kowalski", "Okafor", "Mercer", "Fischer", "Tanaka", "Moreau", "Lindqvist", "Abbott", "Castillo",
  "Nguyen", "Hartley", "Rossi", "Baptiste", "Sorensen", "Yilmaz", "Brennan", "Dubois", "Achebe", "Keller", "Marsh",
  "Petrov", "Oyelaran", "Whitlock", "Santos", "Varga", "Iyer", "Cortez", "Lindgren", "Fraser", "Okonkwo", "Hale",
  "Morita", "Bianchi", "Novak", "Sinclair", "Farouk", "Lang", "Pereira",
];

function random(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Game scores for a match that ended gamesA–gamesB. The match winner takes the last game.
function gameScores(gamesA: number, gamesB: number, rules: RuleSet, rand: () => number): GameScore[] {
  const aWon = gamesA > gamesB;
  const order: boolean[] = Array(Math.max(gamesA, gamesB) - 1).fill(aWon);
  for (let i = 0; i < Math.min(gamesA, gamesB); i++) {
    order.splice(Math.floor(rand() * (order.length + 1)), 0, !aWon);
  }
  order.push(aWon);
  const to = rules.match.pointsToWin;
  return order.map((aTakesGame) => {
    const close = rand() < 0.15;
    const winner = close ? to + 1 + Math.floor(rand() * 2) : to;
    const loser = close ? winner - rules.match.winBy : 3 + Math.floor(rand() * (to - 4));
    return aTakesGame ? [winner, loser] : [loser, winner];
  });
}

type PlayOptions = {
  beforeWeek: number;
  fixed?: { level: number; results: Record<string, [number, number]> };
};

async function playMatches(
  em: EntityManager,
  round: Round,
  rules: RuleSet,
  rating: Map<string, number>,
  rand: () => number,
  options: PlayOptions,
): Promise<void> {
  const spots = await em.find(Spot, { where: { roundId: round.id } });
  const matches = await em.find(Match, { where: { roundId: round.id }, order: { level: "ASC", week: "ASC", spotA: "ASC" } });
  const byKey = new Map(spots.map((s) => [spotKey(s.level, s.position), s]));
  const majority = Math.ceil(rules.match.bestOf / 2);
  const changed: Match[] = [];

  for (const match of matches) {
    if (match.week >= options.beforeWeek) continue;
    const a = byKey.get(spotKey(match.level, match.spotA));
    const b = byKey.get(spotKey(match.level, match.spotB));
    if (!a?.playerId || !b?.playerId || !matchIsOn(match, a, b)) continue;

    const fixed = options.fixed?.level === match.level ? options.fixed.results[`${match.spotA}:${match.spotB}`] : undefined;
    if (options.fixed?.level === match.level && !fixed) continue;

    const roll = rand();
    let gamesA: number;
    let gamesB: number;
    if (fixed) {
      [gamesA, gamesB] = fixed;
    } else {
      const edge = (rating.get(a.playerId) ?? 0) - (rating.get(b.playerId) ?? 0);
      const aWins = rand() < 1 / (1 + Math.exp(-edge / 8));
      const lost = rand() < 0.35 ? 0 : rand() < 0.6 ? 1 : 2;
      gamesA = aWins ? majority : lost;
      gamesB = aWins ? lost : majority;
    }

    // a few matches are left without a score
    if (!fixed && roll < 0.04) continue;
    if (!fixed && roll < 0.1) {
      const winnerIsA = gamesA > gamesB;
      match.outcome = roll < 0.07 ? "walkover_final" : "walkover_provisional";
      match.games = null;
      match.gamesA = winnerIsA ? rules.walkover.gamesAwarded : 0;
      match.gamesB = winnerIsA ? 0 : rules.walkover.gamesAwarded;
    } else {
      match.outcome = "played";
      match.games = gameScores(gamesA, gamesB, rules, rand);
      match.gamesA = gamesA;
      match.gamesB = gamesB;
    }
    match.enteredBy = rand() < 0.5 ? a.playerId : b.playerId;
    match.enteredAt = new Date(`${addDays(match.playedOn, 1)}T02:30:00Z`);
    changed.push(match);
  }
  for (let i = 0; i < changed.length; i += 200) {
    await em.upsert(Match, changed.slice(i, i + 200), ["id"]);
  }
}

async function seedLeague(em: EntityManager, seed: LeagueSeed, today: string, takenNames: Set<string>): Promise<void> {
  const rules = getRuleSet("northgate");
  const rand = random(seed.slug);
  const weeks = rules.round.weeks;

  const club = await em.save(
    em.create(Club, {
      name: seed.club,
      area: seed.area,
      timezone: TIMEZONE,
      city: seed.city,
      latitude: seed.latitude,
      longitude: seed.longitude,
    }),
  );
  const league = await em.save(
    em.create(League, {
      clubId: club.id,
      slug: seed.slug,
      name: seed.name,
      matchDay: seed.matchDay,
      startTimes: [seed.firstStart, addMinutes(seed.firstStart, 40), addMinutes(seed.firstStart, 80)],
      ruleSet: rules.id,
    }),
  );

  // The current week's match night is the next one on or after today.
  const currentNight = addDays(today, (seed.matchDay - weekday(today) + 7) % 7);
  const currentStart = addDays(currentNight, -7 * (seed.currentWeek - 1));
  const nightsFor = (round: number) =>
    Array.from({ length: weeks }, (_, i) => addDays(currentStart, 7 * weeks * (round - seed.currentRound) + 7 * i));

  const rating = new Map<string, number>();
  const holders = new Map<string, string>();
  for (let level = 1; level <= LEVELS; level++) {
    for (let position = 1; position <= rules.round.playersPerLevel; position++) {
      let name = "";
      do {
        name = `${FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)]} ${LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)]}`;
      } while (takenNames.has(name));
      takenNames.add(name);
      const player = await em.save(em.create(Player, { name, clerkUserId: null }));
      rating.set(player.id, (LEVELS - level) * 9 + rand() * 14);
      holders.set(spotKey(level, position), player.id);
    }
  }

  const first = await em.save(em.create(Round, { leagueId: league.id, number: 1, status: "current", nights: nightsFor(1) }));
  await em.save(em.create(Round, { leagueId: league.id, number: 2, status: "upcoming", nights: nightsFor(2) }));
  await createRoundDraw(em, league, first, holders);

  for (let number = 1; number < seed.currentRound; number++) {
    const round = await em.findOneOrFail(Round, { where: { leagueId: league.id, number } });
    await playMatches(em, round, rules, rating, rand, { beforeWeek: weeks + 1 });
    await closeCurrentRound(em, league);
  }

  const current = await em.findOneOrFail(Round, { where: { leagueId: league.id, status: "current" } });
  const spots = await em.find(Spot, { where: { roundId: current.id } });
  for (const spot of spots) {
    if (seed.open[spot.level]?.includes(spot.position)) spot.playerId = null;
  }
  if (seed.slug === "northgate-box-league") {
    for (const spot of spots.filter((s) => s.level === 2 && s.playerId)) {
      await em.update(Player, { id: spot.playerId as string }, { name: NORTHGATE_LEVEL_2.names[spot.position] });
    }
  }
  await em.upsert(Spot, spots, ["id"]);

  await playMatches(em, current, rules, rating, rand, {
    beforeWeek: seed.currentWeek,
    fixed: seed.slug === "northgate-box-league" ? { level: 2, results: NORTHGATE_LEVEL_2.results } : undefined,
  });
}

export const SEEDED_OPEN_SPOTS: Record<string, number> = Object.fromEntries(
  LEAGUES.map((league) => [league.slug, Object.values(league.open).flat().length]),
);

// Seeds every league as it would stand on `today`.
export async function seedLeagues(db: DataSource, today: string = todayIn(TIMEZONE)): Promise<void> {
  const takenNames = new Set<string>(Object.values(NORTHGATE_LEVEL_2.names));
  for (const seed of LEAGUES) {
    await db.transaction((em) => seedLeague(em, seed, today, takenNames));
  }
  await markOpenToHit(db);
}

const HIT_NOTES = [
  "Tue and Thu evenings",
  "Weekend mornings",
  "Lunchtimes",
  "Any evening after 7",
  "Early mornings before work",
  "Friday evenings",
];

// Marks about a third of the seeded players as open to a hit, with when they are
// free. Does nothing once any seeded player is marked.
export async function markOpenToHit(db: DataSource): Promise<number> {
  const seeded = await db.manager.find(Player, { where: { clerkUserId: IsNull() } });
  if (seeded.some((player) => player.openToHit)) return 0;
  const open = seeded.filter((player) => {
    const rand = random(`hit:${player.name}`);
    if (rand() >= 0.35) return false;
    player.openToHit = true;
    player.hitNote = HIT_NOTES[Math.floor(rand() * HIT_NOTES.length)];
    return true;
  });
  for (let i = 0; i < open.length; i += 100) await db.manager.upsert(Player, open.slice(i, i + 100), ["id"]);
  return open.length;
}

// Keeps each club's area, city and coordinates in step with the list above.
export async function syncClubPlaces(db: DataSource): Promise<void> {
  for (const seed of LEAGUES) {
    await db.manager.update(
      Club,
      { name: seed.club },
      { area: seed.area, city: seed.city, latitude: seed.latitude, longitude: seed.longitude },
    );
  }
}

// Puts a seeded player in any spot of the seeded round that the list above says
// is taken but that is empty, so a database seeded earlier matches a new one.
export async function fillSeededSpots(db: DataSource): Promise<number> {
  let filled = 0;
  for (const seed of LEAGUES) {
    const league = await db.manager.findOne(League, { where: { slug: seed.slug } });
    if (!league) continue;
    const round = await db.manager.findOne(Round, { where: { leagueId: league.id, status: "current" } });
    if (!round || round.number !== seed.currentRound) continue;

    const taken = new Set((await db.manager.find(Player)).map((p) => p.name));
    const rand = random(`${seed.slug}:fill`);
    const spots = await db.manager.find(Spot, { where: { roundId: round.id }, order: { level: "ASC", position: "ASC" } });
    for (const spot of spots) {
      if (spot.playerId || seed.open[spot.level]?.includes(spot.position)) continue;
      let name = "";
      do {
        name = `${FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)]} ${LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)]}`;
      } while (taken.has(name));
      taken.add(name);
      const player = await db.manager.save(db.manager.create(Player, { name, clerkUserId: null, imageUrl: null }));
      await db.manager.update(Spot, { id: spot.id }, { playerId: player.id });
      filled += 1;
    }
  }
  return filled;
}
