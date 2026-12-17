import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { getLeagueView, myLeagues } from "@/lib/leagues";
import { requirePlayer } from "@/lib/session";
import { Notice } from "./notice";
import { OpenSpots } from "./open-spots";
import { RescheduleButton } from "./reschedule-button";
import { RoundPicker } from "./round-picker";
import { ScoreButton } from "./score-button";
import { LevelTabs, ResultsGrid, StandingsTable } from "./standings";
import { YourMatches } from "./your-matches";

type Query = { round?: string; level?: string; joined?: string };

export default async function LeaguePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Query>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const player = await requirePlayer();

  const leagues = await myLeagues(player.id);
  if (!leagues.some((league) => league.slug === slug)) redirect(`/discover/${slug}`);

  const view = await getLeagueView(slug, player.id, {
    round: Number(query.round) || undefined,
    level: Number(query.level) || undefined,
  });
  if (!view) notFound();

  const joined = Number(query.joined);
  const notice = joined ? `You joined Level ${joined} of the ${view.name}.` : null;

  return (
    <>
      <AppHeader player={player} currentSlug={slug} />
      <Notice message={notice} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{view.name}</h1>
            <p className="mt-1 text-sm text-neutral-600">{view.club}</p>
          </div>
          <RoundPicker slug={slug} rounds={view.rounds} value={view.round.number} />
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-14">
          <section aria-labelledby="your-matches">
            <h2 id="your-matches" className="text-sm font-semibold">
              Your matches
            </h2>
            <YourMatches
              view={view}
              action={
                view.round.status === "current" && view.me && view.myLevel
                  ? (match) => (
                      <div className={match.when === "today" ? "space-y-2" : "flex items-center gap-2"}>
                        {!match.outcome && match.when !== "today" && (
                          <RescheduleButton
                            key={`move:${match.id}:${match.date}:${match.startTime}`}
                            match={match}
                            leagueName={view.name}
                            today={view.today}
                            lastNight={view.round.nights[view.round.nights.length - 1]}
                            roundNumber={view.round.number}
                          />
                        )}
                        <ScoreButton
                          key={`${match.id}:${match.outcome}:${match.mine}:${match.theirs}`}
                          match={match}
                          leagueName={view.name}
                          ruleSet={view.ruleSet}
                          level={view.me!.level}
                          position={view.me!.position}
                          positions={view.myLevel!.positions}
                          records={view.myLevel!.records}
                          primary={match.when === "today"}
                        />
                        {!match.outcome && match.when === "today" && (
                          <RescheduleButton
                            key={`move:${match.id}:${match.date}:${match.startTime}`}
                            match={match}
                            leagueName={view.name}
                            today={view.today}
                            lastNight={view.round.nights[view.round.nights.length - 1]}
                            roundNumber={view.round.number}
                            withLabel
                          />
                        )}
                      </div>
                    )
                  : undefined
              }
            />
          </section>

          {view.round.status !== "upcoming" && (
            <section aria-label="Standings and results" className="min-w-0">
              <LevelTabs view={view} />
              <StandingsTable view={view} />
              {view.round.status === "current" && <OpenSpots slug={slug} level={view.level} spotsLeft={view.spotsLeft} />}
              <ResultsGrid view={view} />
            </section>
          )}
        </div>
      </main>
    </>
  );
}
