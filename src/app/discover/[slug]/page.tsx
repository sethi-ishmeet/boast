import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { buttonVariants } from "@/components/ui/button";
import { getJoinView } from "@/lib/leagues";
import { requirePlayer } from "@/lib/session";
import { LevelPicker } from "./level-picker";

export default async function JoinLeaguePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const player = await requirePlayer();
  const view = await getJoinView(slug, player.id);
  if (!view) notFound();

  return (
    <>
      <AppHeader player={player} />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">{view.name}</h1>
        <p className="mt-1 text-sm text-neutral-600">
          {view.club} · Round {view.round}, week {view.week} of {view.weeks}
        </p>
        {view.joinedLevel ? (
          <div className="mt-6">
            <p className="text-sm">You are in Level {view.joinedLevel}.</p>
            <div className="mt-6 flex items-center gap-4">
              <Link href={`/league/${view.slug}`} className={buttonVariants({ className: "h-10 px-5 text-[15px]" })}>
                Open league
              </Link>
              <Link href="/discover" className="text-sm font-medium text-neutral-600 hover:text-neutral-950">
                Back to leagues
              </Link>
            </div>
          </div>
        ) : (
          <LevelPicker slug={view.slug} levels={view.levels} />
        )}
      </main>
    </>
  );
}
