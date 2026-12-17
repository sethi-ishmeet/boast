"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LeagueCard } from "@/components/league-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dayName } from "@/lib/dates";
import type { LeagueCard as Card } from "@/lib/leagues";

type TimeOfDay = "any" | "morning" | "lunchtime" | "evening";
type Sort = "next" | "spots";

function timeOfDay(startTime: string): Exclude<TimeOfDay, "any"> | "afternoon" {
  if (startTime < "11:30") return "morning";
  if (startTime < "14:00") return "lunchtime";
  if (startTime < "16:00") return "afternoon";
  return "evening";
}

const selectClass =
  "h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-sm outline-none focus-visible:border-neutral-950";

function Cards({ cards }: { cards: Card[] }) {
  return (
    <ul className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {cards.map((card) => (
        <LeagueCard key={card.slug} card={card}>
          <h3 className="truncate text-[15px] font-semibold">
            <Link
              href={card.joinedLevel ? `/league/${card.slug}` : `/discover/${card.slug}`}
              className="outline-none after:absolute after:inset-0 after:rounded-xl"
            >
              {card.name}
            </Link>
          </h3>
        </LeagueCard>
      ))}
    </ul>
  );
}

export function LeagueBrowser({ leagues }: { leagues: Card[] }) {
  const [search, setSearch] = useState("");
  const [day, setDay] = useState("any");
  const [time, setTime] = useState<TimeOfDay>("any");
  const [spotsOnly, setSpotsOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("next");

  const shown = useMemo(() => {
    const words = search.trim().toLowerCase();
    const list = leagues.filter(
      (card) =>
        (!words || `${card.name} ${card.club} ${card.area}`.toLowerCase().includes(words)) &&
        (day === "any" || card.matchDay === Number(day)) &&
        (time === "any" || timeOfDay(card.startTime) === time) &&
        (!spotsOnly || card.spotsLeft > 0),
    );
    return list.sort((a, b) =>
      sort === "spots"
        ? b.spotsLeft - a.spotsLeft || a.nextNight.localeCompare(b.nextNight)
        : a.nextNight.localeCompare(b.nextNight) || a.startTime.localeCompare(b.startTime),
    );
  }, [leagues, search, day, time, spotsOnly, sort]);
  const open = shown.filter((card) => !card.joinedLevel);
  const joined = shown.filter((card) => card.joinedLevel);

  const filtered = search.trim() !== "" || day !== "any" || time !== "any" || spotsOnly;

  function clear() {
    setSearch("");
    setDay("any");
    setTime("any");
    setSpotsOnly(false);
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Club or area"
          aria-label="Club or area"
          className="h-9 w-full sm:w-64"
        />
        <select aria-label="Day" value={day} onChange={(event) => setDay(event.target.value)} className={selectClass}>
          <option value="any">Any day</option>
          {[1, 2, 3, 4, 5, 6, 0].map((value) => (
            <option key={value} value={value}>
              {dayName(value, true)}
            </option>
          ))}
        </select>
        <select
          aria-label="Time"
          value={time}
          onChange={(event) => setTime(event.target.value as TimeOfDay)}
          className={selectClass}
        >
          <option value="any">Any time</option>
          <option value="morning">Morning</option>
          <option value="lunchtime">Lunchtime</option>
          <option value="evening">Evening</option>
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={spotsOnly}
            onChange={(event) => setSpotsOnly(event.target.checked)}
            className="size-4 accent-neutral-950"
          />
          Spots left
        </label>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(event) => setSort(event.target.value as Sort)}
          className={`${selectClass} sm:ml-auto`}
        >
          <option value="next">Next match first</option>
          <option value="spots">Most spots left</option>
        </select>
      </div>

      {open.length > 0 ? (
        <>
          <p className="mt-6 text-sm text-neutral-500">
            {open.length} {open.length === 1 ? "league" : "leagues"}
          </p>
          <Cards cards={open} />
        </>
      ) : (
        <div className="mt-10 text-sm">
          <p className="text-neutral-700">
            {!filtered
              ? "You are in every league."
              : joined.length > 0
                ? "No other leagues match these filters."
                : "No leagues match these filters."}
          </p>
          {filtered && (
            <Button type="button" variant="outline" onClick={clear} className="mt-3 h-9">
              Clear filters
            </Button>
          )}
        </div>
      )}

      {joined.length > 0 && (
        <section aria-labelledby="your-leagues" className="mt-12">
          <h2 id="your-leagues" className="text-sm font-semibold">
            Your leagues
          </h2>
          <Cards cards={joined} />
        </section>
      )}
    </div>
  );
}
