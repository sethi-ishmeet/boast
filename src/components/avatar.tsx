import { cn } from "@/lib/utils";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0][0], parts[parts.length - 1][0]] : [parts[0]?.[0] ?? "?"];
  return letters.join("").toUpperCase();
}

export type AvatarPlayer = {
  id: string;
  name: string;
  // photo from the sign-in account, when there is one
  imageUrl: string | null;
  // seeded players get an illustrated picture; members without a photo get initials
  illustrated: boolean;
};

export function Avatar({ player, className }: { player: AvatarPlayer; className?: string }) {
  const src = player.imageUrl ?? (player.illustrated ? `/avatars/${player.id}` : null);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        loading="lazy"
        className={cn("size-16 shrink-0 rounded-full bg-neutral-100 object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-16 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-lg font-semibold text-neutral-600",
        className,
      )}
    >
      {initials(player.name)}
    </span>
  );
}
