"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { syncAccount } from "@/app/actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type MenuLeague = { slug: string; name: string; toEnter: number };

export function LeagueMenu({
  playerId,
  playerName,
  imageUrl,
  asks,
  leagues,
  currentSlug,
}: {
  playerId: string;
  imageUrl: string | null;
  // asks for a hit waiting on this player
  asks: number;
  playerName: string;
  leagues: MenuLeague[];
  currentSlug?: string;
}) {
  const router = useRouter();
  const { signOut, openUserProfile } = useClerk();
  const { user } = useUser();
  const current = leagues.find((league) => league.slug === currentSlug);

  // keeps the name and picture in step with the ones on the sign-in account
  const picture = user ? (user.hasImage ? user.imageUrl : null) : undefined;
  const accountName = user ? [user.firstName, user.lastName].filter(Boolean).join(" ").trim() : undefined;
  useEffect(() => {
    const pictureChanged = picture !== undefined && picture !== imageUrl;
    const nameChanged = Boolean(accountName) && accountName !== playerName;
    if (pictureChanged || nameChanged) {
      syncAccount().then(() => router.refresh());
    }
  }, [picture, imageUrl, accountName, playerName, router]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-9 max-w-[70vw] items-center gap-1.5 rounded-lg border border-neutral-200 px-3 text-sm font-medium text-neutral-900 outline-none hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-neutral-300">
        <span className="truncate">{current?.name ?? playerName}</span>
        <ChevronDownIcon className="size-4 shrink-0 text-neutral-500" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[340px] max-w-[calc(100vw-24px)] p-1.5">
        <div className="px-2 py-1.5">
          <div className="text-sm font-medium text-neutral-950">{playerName}</div>
          <div className="truncate text-xs text-neutral-500">{user?.primaryEmailAddress?.emailAddress}</div>
        </div>
        <DropdownMenuSeparator />
        {leagues.length > 0 && (
          <DropdownMenuGroup>
            <DropdownMenuLabel>Your leagues</DropdownMenuLabel>
            {leagues.map((league) => (
              <DropdownMenuItem
                key={league.slug}
                className="justify-between gap-3 px-2 py-1.5"
                onClick={() => router.push(`/league/${league.slug}`)}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <CheckIcon className={league.slug === currentSlug ? "size-4" : "size-4 opacity-0"} />
                  <span className="truncate">{league.name}</span>
                </span>
                {league.toEnter > 0 && (
                  <span className="shrink-0 whitespace-nowrap text-xs text-orange-700">
                    {league.toEnter} {league.toEnter === 1 ? "score" : "scores"} to enter
                  </span>
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        )}
        <DropdownMenuItem className="px-2 py-1.5" onClick={() => router.push("/discover")}>
          {leagues.length > 0 ? "Join another league" : "Join a league"}
        </DropdownMenuItem>
        <DropdownMenuItem className="justify-between gap-3 px-2 py-1.5" onClick={() => router.push("/partners")}>
          Find a partner
          {asks > 0 && (
            <span className="shrink-0 whitespace-nowrap text-xs text-orange-700">
              {asks} {asks === 1 ? "ask" : "asks"} for you
            </span>
          )}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="px-2 py-1.5" onClick={() => router.push(`/players/${playerId}`)}>
          Your profile
        </DropdownMenuItem>
        <DropdownMenuItem className="px-2 py-1.5" onClick={() => openUserProfile()}>
          Manage account
        </DropdownMenuItem>
        <DropdownMenuItem className="px-2 py-1.5" onClick={() => signOut({ redirectUrl: "/" })}>
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
