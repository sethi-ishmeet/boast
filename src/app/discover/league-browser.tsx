"use client";

import { LocateFixedIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LeagueCard } from "@/components/league-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { dayName, formatTime } from "@/lib/dates";
import { distanceKm, formatDistance } from "@/lib/geo";
import type { Point } from "@/lib/geo";
import type { LeagueCard as Card } from "@/lib/leagues";
import { cn } from "@/lib/utils";
import type { Pin } from "./league-map";

const LeagueMap = dynamic(() => import("./league-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-xl" />,
});

type TimeOfDay = "any" | "morning" | "lunchtime" | "evening";
type Sort = "near" | "next" | "spots";
type Shown = Card & { km: number | null };

const PLACE_KEY = "boast.place";

function timeOfDay(startTime: string): Exclude<TimeOfDay, "any"> | "afternoon" {
  if (startTime < "11:30") return "morning";
  if (startTime < "14:00") return "lunchtime";
  if (startTime < "16:00") return "afternoon";
  return "evening";
}

function spotsText(card: Card): string {
  if (card.joinedLevel) return `Level ${card.joinedLevel}`;
  if (card.spotsLeft === 0) return "Full";
  return `${card.spotsLeft} ${card.spotsLeft === 1 ? "spot" : "spots"} left`;
}

const selectClass =
  "h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-sm outline-none focus-visible:border-neutral-950";

function Cards({
  cards,
  active,
  onHover,
}: {
  cards: Shown[];
  active: string | null;
  onHover: (slug: string | null) => void;
}) {
  return (
    <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
      {cards.map((card) => (
        <LeagueCard
          key={card.slug}
          card={card}
          distance={card.km === null ? undefined : formatDistance(card.km)}
          active={active === card.slug}
          onHover={onHover}
        >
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
  const [city, setCity] = useState("any");
  const [day, setDay] = useState("any");
  const [time, setTime] = useState<TimeOfDay>("any");
  const [spotsOnly, setSpotsOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("next");
  const [place, setPlace] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "map">("list");

  const cities = useMemo(() => [...new Set(leagues.map((card) => card.city).filter(Boolean))].sort(), [leagues]);

  function nearestCity(from: Point): string | null {
    let best: { city: string; km: number } | null = null;
    for (const card of leagues) {
      if (card.lat === null || card.lng === null || !card.city) continue;
      const km = distanceKm(from, { lat: card.lat, lng: card.lng });
      if (!best || km < best.km) best = { city: card.city, km };
    }
    return best?.city ?? null;
  }

  // A place shared earlier is kept in this browser only.
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(PLACE_KEY) ?? "null");
      if (saved && typeof saved.lat === "number" && typeof saved.lng === "number") {
        setPlace({ lat: saved.lat, lng: saved.lng });
        setSort("near");
      }
    } catch {
      window.localStorage.removeItem(PLACE_KEY);
    }
  }, []);

  function toggleLocation() {
    setLocationNote(null);
    if (place) {
      window.localStorage.removeItem(PLACE_KEY);
      setPlace(null);
      setSort("next");
      return;
    }
    if (!("geolocation" in navigator)) {
      setLocationNote("This browser can't share a location. Pick a city instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const found = { lat: position.coords.latitude, lng: position.coords.longitude };
        window.localStorage.setItem(PLACE_KEY, JSON.stringify(found));
        setPlace(found);
        setSort("near");
        setCity(nearestCity(found) ?? "any");
        setLocating(false);
      },
      (error) => {
        setLocating(false);
        setLocationNote(
          error.code === error.PERMISSION_DENIED
            ? "Location is turned off for this site. Pick a city instead."
            : "Your location couldn't be found. Pick a city instead.",
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  }

  const shown = useMemo(() => {
    const words = search.trim().toLowerCase();
    const list: Shown[] = leagues
      .filter(
        (card) =>
          (!words || `${card.name} ${card.club} ${card.area} ${card.city}`.toLowerCase().includes(words)) &&
          (city === "any" || card.city === city) &&
          (day === "any" || card.matchDay === Number(day)) &&
          (time === "any" || timeOfDay(card.startTime) === time) &&
          (!spotsOnly || card.spotsLeft > 0),
      )
      .map((card) => ({
        ...card,
        km: place && card.lat !== null && card.lng !== null ? distanceKm(place, { lat: card.lat, lng: card.lng }) : null,
      }));
    const byNext = (a: Shown, b: Shown) => a.nextNight.localeCompare(b.nextNight) || a.startTime.localeCompare(b.startTime);
    return list.sort((a, b) => {
      if (sort === "near") return (a.km ?? Infinity) - (b.km ?? Infinity) || byNext(a, b);
      if (sort === "spots") return b.spotsLeft - a.spotsLeft || byNext(a, b);
      return byNext(a, b);
    });
  }, [leagues, search, city, day, time, spotsOnly, sort, place]);

  const open = shown.filter((card) => !card.joinedLevel);
  const joined = shown.filter((card) => card.joinedLevel);
  const filtered = search.trim() !== "" || city !== "any" || day !== "any" || time !== "any" || spotsOnly;

  const pins = useMemo(
    () =>
      shown.flatMap((card): Pin[] =>
        card.lat === null || card.lng === null
          ? []
          : [
              {
                slug: card.slug,
                lat: card.lat,
                lng: card.lng,
                title: card.club,
                lines: [card.name, `${dayName(card.matchDay)} ${formatTime(card.startTime)} · ${spotsText(card)}`],
                href: card.joinedLevel ? `/league/${card.slug}` : `/discover/${card.slug}`,
                action: card.joinedLevel ? "Open league" : "View levels",
              },
            ],
      ),
    [shown],
  );

  function clear() {
    setSearch("");
    setCity("any");
    setDay("any");
    setTime("any");
    setSpotsOnly(false);
  }

  function selectPin(slug: string) {
    setActive(slug);
    document.getElementById(`league-${slug}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <div className="lg:grid lg:grid-cols-2">
      <div className="px-5 py-8 lg:px-8">
      <h1 className="text-2xl font-semibold tracking-tight">Join a league</h1>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Club or area"
          aria-label="Club or area"
          className="h-9 w-full sm:w-56"
        />
        <Button
          type="button"
          variant={place ? "default" : "outline"}
          aria-pressed={Boolean(place)}
          onClick={toggleLocation}
          disabled={locating}
          className="h-9 gap-1.5 px-3"
        >
          <LocateFixedIcon className="size-4" />
          {locating ? "Finding you" : place ? "Using my location" : "Use my location"}
        </Button>
        <select aria-label="City" value={city} onChange={(event) => setCity(event.target.value)} className={selectClass}>
          <option value="any">Any city</option>
          {cities.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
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
          className={selectClass}
        >
          {place && <option value="near">Nearest first</option>}
          <option value="next">Next match first</option>
          <option value="spots">Most spots left</option>
        </select>
      </div>

      {locationNote && (
        <p role="status" className="mt-3 text-sm text-neutral-700">
          {locationNote}
        </p>
      )}

      <div role="tablist" aria-label="View" className="mt-5 grid w-full max-w-[220px] grid-cols-2 rounded-lg bg-neutral-100 p-1 lg:hidden">
        {(["list", "map"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={view === value}
            onClick={() => setView(value)}
            className={cn(
              "h-8 rounded-md text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-neutral-400",
              view === value ? "bg-white text-neutral-950 shadow-sm" : "text-neutral-600",
            )}
          >
            {value === "list" ? "List" : "Map"}
          </button>
        ))}
      </div>

        <div className={cn("mt-6", view === "map" && "hidden lg:block")}>
          {open.length > 0 ? (
            <>
              <p className="text-sm text-neutral-500">
                {open.length} {open.length === 1 ? "league" : "leagues"}
              </p>
              <Cards cards={open} active={active} onHover={setActive} />
            </>
          ) : (
            <div className="text-sm">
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
              <Cards cards={joined} active={active} onHover={setActive} />
            </section>
          )}
        </div>

      </div>

      <div className={cn("px-5 pb-8 lg:block lg:p-0", view === "list" && "hidden")}>
        <div className="h-[62vh] min-h-[360px] overflow-hidden rounded-xl border border-neutral-200 lg:sticky lg:top-0 lg:h-screen lg:rounded-none lg:border-0 lg:border-l">
          <LeagueMap pins={pins} me={place} active={active} onSelect={selectPin} refreshKey={view} />
        </div>
      </div>
    </div>
  );
}
