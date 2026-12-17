import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { buttonVariants } from "@/components/ui/button";
import { formatDay, formatTime } from "@/lib/dates";
import { shortName } from "@/lib/names";
import { getPartnerView } from "@/lib/partners";
import type { HitAsk, Partner } from "@/lib/partners";
import { requirePlayer } from "@/lib/session";
import { formatRating } from "@/rules";
import { AnswerButtons, AskButton, OpenForm } from "./controls";

const LINK = "font-medium underline decoration-neutral-300 underline-offset-4 hover:decoration-neutral-950";

// How far a player's rating is from the viewer's: green above, red below.
function Gap({ gap }: { gap: number }) {
  if (gap === 0) return <span className="text-xs whitespace-nowrap text-neutral-500">Same rating</span>;
  const above = gap > 0;
  const Icon = above ? ArrowUpIcon : ArrowDownIcon;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium whitespace-nowrap tabular-nums ${above ? "text-emerald-600" : "text-red-600"}`}
    >
      <Icon aria-hidden className="size-3" />
      {formatRating(Math.abs(gap))}
      <span className="sr-only">{above ? "above you" : "below you"}</span>
    </span>
  );
}

function Recommended({ partner, today, lastDay }: { partner: Partner; today: string; lastDay: string }) {
  const name = shortName(partner.face.name);
  return (
    <li className="flex flex-col rounded-xl border border-neutral-200 p-4">
      <div className="flex items-center gap-3">
        <Avatar player={partner.face} className="size-10 text-xs" />
        <div className="min-w-0">
          <Link href={`/players/${partner.face.id}`} className={`block truncate ${LINK}`}>
            {name}
          </Link>
          <div className="mt-0.5 flex items-center gap-2 text-sm tabular-nums">
            {formatRating(partner.rating)}
            <Gap gap={partner.gap} />
          </div>
        </div>
      </div>
      <p className="mt-3 text-sm text-neutral-800">{partner.sameClub ? "Plays at your club" : "Close to your rating"}</p>
      <p className="truncate text-xs text-neutral-500">
        {partner.club}
        {partner.note && ` · ${partner.note}`}
      </p>
      <div className="mt-4">
        <AskButton toId={partner.face.id} name={name} today={today} lastDay={lastDay} asked={partner.asked} />
      </div>
    </li>
  );
}

function When({ ask }: { ask: HitAsk }) {
  return (
    <span className="whitespace-nowrap">
      {formatDay(ask.date)} at {formatTime(ask.time)}
    </span>
  );
}

function Person({ ask }: { ask: HitAsk }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar player={ask.other} className="size-7 text-[10px]" />
      <Link href={`/players/${ask.other.id}`} className={`truncate ${LINK}`}>
        {shortName(ask.other.name)}
      </Link>
    </span>
  );
}

const FIRST_ROWS = 8;

export default async function PartnersPage({ searchParams }: { searchParams: Promise<{ show?: string; rows?: string }> }) {
  const player = await requirePlayer();
  const view = await getPartnerView(player.id);
  const query = await searchParams;
  const all = query.show === "all";
  const full = all ? view.everyone : view.partners;
  const list = query.rows === "all" ? full : full.slice(0, FIRST_ROWS);
  const hidden = full.length - list.length;

  return (
    <>
      <AppHeader player={player} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">Find a partner</h1>
        <div className="mt-6">
          <OpenForm key={`${view.open}:${view.note}`} open={view.open} note={view.note} />
        </div>

        {view.incoming.length > 0 && (
          <section className="mt-10">
            <h2 className="text-sm font-semibold">Asks for you</h2>
            <ul className="mt-2 divide-y divide-neutral-100 border-y border-neutral-100">
              {view.incoming.map((ask) => (
                <li key={ask.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <Person ask={ask} />
                    <div className="mt-1 text-neutral-600">
                      <When ask={ask} />
                      {ask.note && <span className="text-neutral-500"> · {ask.note}</span>}
                    </div>
                  </div>
                  <AnswerButtons id={ask.id} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {view.arranged.length > 0 && (
          <section className="mt-10">
            <h2 className="text-sm font-semibold">Hits arranged</h2>
            <ul className="mt-2 divide-y divide-neutral-100 border-y border-neutral-100">
              {view.arranged.map((ask) => (
                <li key={ask.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <Person ask={ask} />
                  <span className="text-neutral-700">
                    <When ask={ask} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {view.outgoing.length > 0 && (
          <section className="mt-10">
            <h2 className="text-sm font-semibold">Your asks</h2>
            <ul className="mt-2 divide-y divide-neutral-100 border-y border-neutral-100">
              {view.outgoing.map((ask) => (
                <li key={ask.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <Person ask={ask} />
                    <div className="mt-1 text-neutral-600">
                      <When ask={ask} />
                    </div>
                  </div>
                  <span className={ask.status === "declined" ? "text-neutral-500" : "text-orange-700"}>
                    {ask.status === "declined" ? "Declined" : "Waiting for an answer"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {view.inLeague && view.recommended.length > 0 && (
          <section className="mt-10">
            <h2 className="text-sm font-semibold">Recommended for you</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-3">
              {view.recommended.map((partner) => (
                <Recommended key={partner.face.id} partner={partner} today={view.today} lastDay={view.lastDay} />
              ))}
            </ul>
          </section>
        )}

        <section className="mt-10">
          <h2 className="text-sm font-semibold">Players near your rating</h2>
          {view.inLeague && (
            <nav aria-label="Which players to show" className="mt-3 flex gap-1 border-b border-neutral-200">
              {[
                { href: "/partners", label: `Open to a hit (${view.partners.length})`, on: !all },
                { href: "/partners?show=all", label: `All players (${view.everyone.length})`, on: all },
              ].map((tab) => (
                <Link
                  key={tab.href}
                  href={tab.href}
                  scroll={false}
                  aria-current={tab.on ? "page" : undefined}
                  className={
                    tab.on
                      ? "-mb-px border-b-2 border-neutral-950 px-3 py-2 text-sm font-medium text-neutral-950"
                      : "-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-neutral-500 hover:text-neutral-900"
                  }
                >
                  {tab.label}
                </Link>
              ))}
            </nav>
          )}
          {!view.inLeague ? (
            <div className="mt-3 text-sm">
              <p className="text-neutral-700">Join a league to see players near you.</p>
              <Link href="/discover" className={buttonVariants({ className: "mt-3 h-9 px-4" })}>
                Join a league
              </Link>
            </div>
          ) : list.length === 0 ? (
            <p className="mt-4 text-sm text-neutral-700">
              {all ? "No other players in your city yet." : "No one in your city is open to a hit right now."}
            </p>
          ) : (
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                  <th className="py-2 font-medium">Player</th>
                  <th className="w-20 py-2 text-right font-medium">Rating</th>
                  <th className="hidden w-40 py-2 pl-5 font-medium md:table-cell">Free</th>
                  <th className="w-24 py-2" />
                </tr>
              </thead>
              <tbody>
                {list.map((partner) => (
                  <tr key={partner.face.id} className="border-b border-neutral-100">
                    <td className="py-2.5">
                      <span className="flex items-center gap-2.5">
                        <Avatar player={partner.face} className="size-8 text-[10px]" />
                        <span className="min-w-0">
                          <Link href={`/players/${partner.face.id}`} className={LINK}>
                            {shortName(partner.face.name)}
                          </Link>
                          <span className="block truncate text-xs text-neutral-500">
                            {partner.club}
                            <span className="md:hidden">{partner.note && ` · ${partner.note}`}</span>
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">
                      <span className="block">{formatRating(partner.rating)}</span>
                      <Gap gap={partner.gap} />
                    </td>
                    <td className="hidden py-2.5 pl-5 text-neutral-700 md:table-cell">{partner.note}</td>
                    <td className="py-2.5 text-right">
                      {partner.open ? (
                        <AskButton
                          toId={partner.face.id}
                          name={shortName(partner.face.name)}
                          today={view.today}
                          lastDay={view.lastDay}
                          asked={partner.asked}
                        />
                      ) : (
                        <span className="text-xs whitespace-nowrap text-neutral-400">Not open</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {view.inLeague && hidden > 0 && (
            <Link
              href={all ? "/partners?show=all&rows=all" : "/partners?rows=all"}
              scroll={false}
              className={buttonVariants({ variant: "outline", className: "mt-4 h-9 px-4" })}
            >
              Show {hidden} more
            </Link>
          )}
        </section>
      </main>
    </>
  );
}
