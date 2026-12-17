import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { buttonVariants } from "@/components/ui/button";
import { formatDay, formatTime } from "@/lib/dates";
import { getPartnerView } from "@/lib/partners";
import type { HitAsk } from "@/lib/partners";
import { requirePlayer } from "@/lib/session";
import { formatRating } from "@/rules";
import { AnswerButtons, AskButton, OpenForm } from "./controls";

const LINK = "font-medium underline decoration-neutral-300 underline-offset-4 hover:decoration-neutral-950";

function gapText(gap: number): string {
  if (gap === 0) return "Same rating";
  return `${formatRating(Math.abs(gap))} ${gap > 0 ? "above" : "below"} you`;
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
        {ask.other.name}
      </Link>
    </span>
  );
}

export default async function PartnersPage() {
  const player = await requirePlayer();
  const view = await getPartnerView(player.id);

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

        <section className="mt-10">
          <h2 className="text-sm font-semibold">Players near your rating</h2>
          {!view.inLeague ? (
            <div className="mt-3 text-sm">
              <p className="text-neutral-700">Join a league to see players near you.</p>
              <Link href="/discover" className={buttonVariants({ className: "mt-3 h-9 px-4" })}>
                Join a league
              </Link>
            </div>
          ) : view.partners.length === 0 ? (
            <p className="mt-3 text-sm text-neutral-700">No one in your city is open to a hit right now.</p>
          ) : (
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                  <th className="py-2 font-medium">Player</th>
                  <th className="w-16 py-2 text-right font-medium">Rating</th>
                  <th className="hidden w-40 py-2 pl-5 font-medium md:table-cell">Free</th>
                  <th className="w-24 py-2" />
                </tr>
              </thead>
              <tbody>
                {view.partners.map((partner) => (
                  <tr key={partner.face.id} className="border-b border-neutral-100">
                    <td className="py-2.5">
                      <span className="flex items-center gap-2.5">
                        <Avatar player={partner.face} className="size-8 text-[10px]" />
                        <span className="min-w-0">
                          <Link href={`/players/${partner.face.id}`} className={LINK}>
                            {partner.face.name}
                          </Link>
                          <span className="block truncate text-xs text-neutral-500">
                            {partner.club}
                            <span className="md:hidden">{partner.note && ` · ${partner.note}`}</span>
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">
                      {formatRating(partner.rating)}
                      <span className="block text-xs whitespace-nowrap text-neutral-500">{gapText(partner.gap)}</span>
                    </td>
                    <td className="hidden py-2.5 pl-5 text-neutral-700 md:table-cell">{partner.note}</td>
                    <td className="py-2.5 text-right">
                      <AskButton
                        toId={partner.face.id}
                        name={partner.face.name}
                        today={view.today}
                        lastDay={view.lastDay}
                        asked={partner.asked}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </>
  );
}
