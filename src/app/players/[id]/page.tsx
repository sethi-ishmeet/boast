import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { Info } from "@/components/info";
import { Logo } from "@/components/logo";
import { formatDay, formatShort, formatTime, ordinal } from "@/lib/dates";
import { getProfile } from "@/lib/profiles";
import type { ProfileMatch } from "@/lib/profiles";
import { getPlayer } from "@/lib/session";
import { cn } from "@/lib/utils";
import { formatChange, formatRating, ratingRules } from "@/rules";
import { RatingChart } from "./rating-chart";

function result(match: ProfileMatch): string {
  const score = `${match.mine}–${match.theirs}`;
  if (match.outcome === "played") return `${match.mine > match.theirs ? "Won" : "Lost"} ${score}`;
  return `Walkover ${score}`;
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-xs text-neutral-500">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-neutral-500">{note}</dd>}
    </div>
  );
}

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId, player: viewer } = await getPlayer();
  const profile = await getProfile(id, viewer?.id ?? null);
  if (!profile) notFound();
  const isMe = viewer?.id === profile.player.id;

  return (
    <>
      {viewer ? (
        <AppHeader player={viewer} />
      ) : (
        <header className="border-b border-neutral-200">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-5">
            <Logo />
            <Link href={userId ? "/league" : "/sign-in"} className="text-sm font-medium text-neutral-700 hover:text-neutral-950">
              {userId ? "Continue" : "Sign in"}
            </Link>
          </div>
        </header>
      )}
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <div className="flex items-center gap-4">
          <Avatar player={profile.player} />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{profile.player.name}</h1>
            <p className="mt-0.5 text-sm text-neutral-600">
              {profile.leagues.length > 0
                ? profile.leagues.map((league) => league.club).join(" · ")
                : "Not in a league right now"}
              {isMe && " · You"}
            </p>
            {profile.openToHit && (
              <p className="mt-0.5 text-sm text-emerald-700">
                Open to a hit{profile.hitNote && <span className="text-neutral-600"> · {profile.hitNote}</span>}
              </p>
            )}
          </div>
        </div>

        {profile.headToHead && (
          <section aria-labelledby="head-to-head" className="mt-6 rounded-xl bg-neutral-50 px-4 py-3 text-sm">
            <h2 id="head-to-head" className="font-semibold">
              You and {profile.player.name.split(" ")[0]}
            </h2>
            {profile.headToHead.last ? (
              <p className="mt-1 text-neutral-700">
                Matches{" "}
                <span className="font-medium tabular-nums text-neutral-950">
                  {profile.headToHead.won}–{profile.headToHead.lost}
                </span>{" "}
                · Games{" "}
                <span className="font-medium tabular-nums text-neutral-950">
                  {profile.headToHead.gamesWon}–{profile.headToHead.gamesLost}
                </span>{" "}
                · Last met {formatDay(profile.headToHead.last.date)}, you{" "}
                {profile.headToHead.last.mine > profile.headToHead.last.theirs ? "won" : "lost"} {profile.headToHead.last.mine}–
                {profile.headToHead.last.theirs}
              </p>
            ) : (
              <p className="mt-1 text-neutral-700">You have not played each other yet.</p>
            )}
            {profile.headToHead.next && (
              <p className="mt-1 text-neutral-700">
                Next match {formatDay(profile.headToHead.next.date)} at {formatTime(profile.headToHead.next.time)}
              </p>
            )}
          </section>
        )}

        <div className="mt-8 flex flex-wrap items-end justify-between gap-6 rounded-2xl border border-neutral-200 p-5">
          <div>
            <div className="text-xs text-neutral-500">Rating</div>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span className="text-4xl font-semibold tracking-tight tabular-nums">{formatRating(profile.rating)}</span>
              {profile.provisional && (
                <span className="inline-flex items-center gap-1 self-center">
                  <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600">Provisional</span>
                  <Info label="What provisional means">
                    Fewer than {profile.provisionalUntil} matches have been rated, so this rating can still move a lot. It
                    settles once {profile.provisionalUntil} are rated.
                  </Info>
                </span>
              )}
            </div>
            <div className="mt-1 text-sm text-neutral-600">
              {profile.rank
                ? `${ordinal(profile.rank)} of ${profile.rankedPlayers} players`
                : "Ranked once in a league"}
            </div>
          </div>
          <RatingChart points={profile.trend} />
        </div>

        <dl className="mt-6 grid grid-cols-3 gap-4">
          <Stat label="Matches" value={`${profile.record.won}–${profile.record.lost}`} note="won–lost" />
          <Stat label="Games" value={`${profile.record.gamesWon}–${profile.record.gamesLost}`} note="won–lost" />
          <Stat
            label="Rated matches"
            value={String(profile.rated)}
            note={profile.provisional ? `provisional until ${profile.provisionalUntil}` : undefined}
          />
        </dl>

        <section className="mt-10">
          <h2 className="text-sm font-semibold">Leagues</h2>
          {profile.leagues.length === 0 ? (
            <p className="mt-2 text-sm text-neutral-600">Not in a league right now.</p>
          ) : (
            <div className="-mx-5 mt-2 overflow-x-auto px-5">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                    <th className="py-2 font-medium">League</th>
                    <th className="w-16 py-2 font-medium sm:w-20">Level</th>
                    <th className="w-20 py-2 font-medium sm:w-28">
                      <span className="sm:hidden">Place</span>
                      <span className="hidden sm:inline">Place in level</span>
                    </th>
                    <th className="w-20 py-2 font-medium sm:w-32">
                      <span className="sm:hidden">Rank</span>
                      <span className="hidden sm:inline">Rating rank</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {profile.leagues.map((league) => (
                    <tr key={league.slug} className="border-b border-neutral-100">
                      <td className="py-2.5 font-medium">{league.name}</td>
                      <td className="py-2.5 tabular-nums">Level {league.level}</td>
                      <td className="py-2.5 tabular-nums">
                        {ordinal(league.place)} of {league.inLevel}
                      </td>
                      <td className="py-2.5 tabular-nums">
                        {ordinal(league.ratingRank)} of {league.inLeague}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="mt-10">
          <h2 className="text-sm font-semibold">Matches</h2>
          {profile.matches.length === 0 ? (
            <p className="mt-2 text-sm text-neutral-600">No matches played yet.</p>
          ) : (
            <div className="-mx-5 mt-2 overflow-x-auto px-5">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                    <th className="w-14 py-2 font-medium sm:w-28">Date</th>
                    <th className="py-2 font-medium">Opponent</th>
                    <th className="w-20 py-2 font-medium sm:w-28">Result</th>
                    <th className="w-24 py-2 text-right font-medium sm:w-32">Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.matches.slice(0, 15).map((match) => (
                    <tr key={match.id} className="border-b border-neutral-100">
                      <td className="py-2.5 whitespace-nowrap text-neutral-600">
                        <span className="sm:hidden">{formatShort(match.date)}</span>
                        <span className="hidden sm:inline">{formatDay(match.date)}</span>
                      </td>
                      <td className="py-2.5">
                        <span className="inline-flex items-center gap-2 align-middle">
                          <Avatar player={match.opponent} className="size-6 text-[10px]" />
                          <Link
                            href={`/players/${match.opponent.id}`}
                            className="font-medium underline decoration-neutral-300 underline-offset-4 hover:decoration-neutral-950"
                          >
                            {match.opponent.name}
                          </Link>
                        </span>
                        <span className="ml-2 hidden text-xs text-neutral-500 sm:inline">{match.league}</span>
                      </td>
                      <td className="py-2.5 whitespace-nowrap">{result(match)}</td>
                      <td className="py-2.5 text-right whitespace-nowrap tabular-nums">
                        {match.rating === null || match.change === null ? (
                          <span className="text-neutral-400">Not rated</span>
                        ) : (
                          <>
                            {formatRating(match.rating)}
                            <span
                              className={cn(
                                "ml-1.5 inline-block w-9 text-xs sm:ml-2 sm:w-10",
                                match.change > 0 && "text-emerald-600",
                                match.change < 0 && "text-red-600",
                                match.change === 0 && "text-neutral-500",
                              )}
                            >
                              {formatChange(match.change)}
                            </span>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {profile.rounds.length > 0 && (
          <section className="mt-10">
            <h2 className="text-sm font-semibold">Rounds</h2>
            <div className="-mx-5 mt-2 overflow-x-auto px-5">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                    <th className="py-2 font-medium">Round</th>
                    <th className="w-16 py-2 font-medium sm:w-20">Level</th>
                    <th className="w-[68px] py-2 font-medium sm:w-24">Finished</th>
                    <th className="w-[88px] py-2 font-medium sm:w-28">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.rounds.map((round) => (
                    <tr key={round.key} className="border-b border-neutral-100">
                      <td className="py-2.5">
                        {round.league} <span className="text-neutral-500">· Round {round.round}</span>
                      </td>
                      <td className="py-2.5 tabular-nums">Level {round.level}</td>
                      <td className="py-2.5 tabular-nums">
                        {round.status === "current" ? "In play" : round.place ? ordinal(round.place) : "–"}
                      </td>
                      <td
                        className={cn(
                          "py-2.5",
                          round.movement === "up" && "text-emerald-700",
                          round.movement === "down" && "text-orange-700",
                        )}
                      >
                        {round.movement === "up" ? "Moved up" : round.movement === "down" ? "Moved down" : round.movement === "stay" ? "Stayed" : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <details className="mt-10 text-sm text-neutral-600">
          <summary className="cursor-pointer font-medium text-neutral-900">How ratings work</summary>
          <div className="mt-2 space-y-1.5">
            <p>
              This is Boast&apos;s own rating. It uses the {formatRating(ratingRules.min)} to 7 scale that squash clubs know,
              but it is not your Club Locker rating.
            </p>
            <p>
              A player starts at the rating of the first level they join: {formatRating(ratingRules.startByLevel[0])} in Level
              1, and {formatRating(ratingRules.startByLevel[0] - ratingRules.startByLevel[1])} lower for each level below.
            </p>
            <p>
              After each match with a score the rating moves by how the games went against what the two ratings expected.
              Winning 3–0 moves it more than winning 3–2, both players move by the same amount, and one match moves a
              rating by at most {formatRating(ratingRules.k)}.
            </p>
            <p>A rating is provisional until {profile.provisionalUntil} matches are rated.</p>
          </div>
        </details>
      </main>
    </>
  );
}
