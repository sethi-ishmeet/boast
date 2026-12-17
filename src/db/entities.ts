import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import type { GameScore, MatchOutcome, Movement } from "../rules/types";

export type RoundStatus = "finished" | "current" | "upcoming";

@Entity({ name: "club" })
export class Club {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "text" })
  name: string;

  @Column({ type: "text" })
  area: string;

  @Column({ type: "text" })
  timezone: string;

  @Column({ type: "text", default: "" })
  city: string;

  @Column({ type: "double precision", nullable: true })
  latitude: number | null;

  @Column({ type: "double precision", nullable: true })
  longitude: number | null;
}

@Entity({ name: "league" })
export class League {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "club_id" })
  clubId: string;

  @Index({ unique: true })
  @Column({ type: "text" })
  slug: string;

  @Column({ type: "text" })
  name: string;

  // 0 = Sunday … 6 = Saturday
  @Column({ type: "int", name: "match_day" })
  matchDay: number;

  // "HH:MM" start times on a match night, earliest first
  @Column({ type: "jsonb", name: "start_times" })
  startTimes: string[];

  @Column({ type: "text", name: "rule_set" })
  ruleSet: string;
}

@Entity({ name: "league_round" })
@Index(["leagueId", "number"], { unique: true })
export class Round {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "league_id" })
  leagueId: string;

  @Column({ type: "int" })
  number: number;

  @Column({ type: "text" })
  status: RoundStatus;

  // match nights as "YYYY-MM-DD", in the club's time zone
  @Column({ type: "jsonb" })
  nights: string[];
}

@Entity({ name: "player" })
export class Player {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index({ unique: true })
  @Column({ type: "text", name: "clerk_user_id", nullable: true })
  clerkUserId: string | null;

  @Column({ type: "text" })
  name: string;

  @Column({ type: "text", name: "image_url", nullable: true })
  imageUrl: string | null;

  // open to an extra hit outside league matches, and when they are free
  @Column({ type: "boolean", name: "open_to_hit", default: false })
  openToHit: boolean;

  @Column({ type: "text", name: "hit_note", nullable: true })
  hitNote: string | null;
}

@Entity({ name: "spot" })
@Index(["roundId", "level", "position"], { unique: true })
@Index(["playerId"])
export class Spot {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "round_id" })
  roundId: string;

  @Column({ type: "int" })
  level: number;

  @Column({ type: "int" })
  position: number;

  @Column({ type: "uuid", name: "player_id", nullable: true })
  playerId: string | null;

  // set when a player takes the spot after the round has started
  @Column({ type: "text", name: "joined_on", nullable: true })
  joinedOn: string | null;

  @Column({ type: "int", name: "final_place", nullable: true })
  finalPlace: number | null;

  @Column({ type: "text", nullable: true })
  movement: Movement | null;
}

@Entity({ name: "league_match" })
@Index(["roundId", "level"])
export class Match {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "round_id" })
  roundId: string;

  @Column({ type: "int" })
  level: number;

  @Column({ type: "int" })
  week: number;

  @Column({ type: "int", name: "spot_a" })
  spotA: number;

  @Column({ type: "int", name: "spot_b" })
  spotB: number;

  @Column({ type: "text", name: "played_on" })
  playedOn: string;

  @Column({ type: "text", name: "start_time" })
  startTime: string;

  @Column({ type: "text" })
  court: string;

  @Column({ type: "text", nullable: true })
  outcome: MatchOutcome | null;

  @Column({ type: "jsonb", nullable: true })
  games: GameScore[] | null;

  @Column({ type: "int", name: "games_a", default: 0 })
  gamesA: number;

  @Column({ type: "int", name: "games_b", default: 0 })
  gamesB: number;

  @Column({ type: "uuid", name: "entered_by", nullable: true })
  enteredBy: string | null;

  @Column({ type: "timestamptz", name: "entered_at", nullable: true })
  enteredAt: Date | null;

  // the date the match was first drawn for, kept once a player moves it
  @Column({ type: "text", name: "rescheduled_from", nullable: true })
  rescheduledFrom: string | null;
}

// Notices to players, such as a moved match. Nothing sends them yet.
@Entity({ name: "outbox_email" })
@Index(["playerId"])
export class Email {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "player_id" })
  playerId: string;

  @Column({ type: "uuid", name: "match_id", nullable: true })
  matchId: string | null;

  @Column({ type: "text" })
  kind: string;

  @Column({ type: "text" })
  subject: string;

  @Column({ type: "text" })
  body: string;

  @Column({ type: "timestamptz", name: "created_at", default: () => "now()" })
  createdAt: Date;

  @Column({ type: "timestamptz", name: "sent_at", nullable: true })
  sentAt: Date | null;
}

export type HitStatus = "pending" | "accepted" | "declined" | "cancelled";

// One player asking another for a hit at a day and time. One ask, one answer.
@Entity({ name: "hit_request" })
@Index(["toPlayerId", "status"])
@Index(["fromPlayerId"])
export class HitRequest {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "from_player_id" })
  fromPlayerId: string;

  @Column({ type: "uuid", name: "to_player_id" })
  toPlayerId: string;

  @Column({ type: "text", name: "play_date" })
  playDate: string;

  @Column({ type: "text", name: "start_time" })
  startTime: string;

  @Column({ type: "text", nullable: true })
  note: string | null;

  @Column({ type: "text", default: "pending" })
  status: HitStatus;

  @Column({ type: "timestamptz", name: "created_at", default: () => "now()" })
  createdAt: Date;

  @Column({ type: "timestamptz", name: "answered_at", nullable: true })
  answeredAt: Date | null;
}

export const entities = [Club, League, Round, Player, Spot, Match, Email, HitRequest];
