import Link from "next/link";

// A squash racquet and ball.
function Racquet({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <ellipse cx="14.4" cy="8.6" rx="5" ry="6.4" transform="rotate(38 14.4 8.6)" />
      <path d="M10.4 13.8 4.6 20.4" />
      <path d="M6.3 18.5 4 21" strokeWidth="3" />
      <path d="M12.3 5.2l5.7 6.1M10.7 8l5 5.3M14.9 3.9l4.1 4.6" strokeWidth="0.8" />
      <path d="M17.4 5.3l-6.2 5.9M18.7 8.3l-5.1 4.8M15.1 3.9l-4.6 4.4" strokeWidth="0.8" />
      <circle cx="19.8" cy="19" r="1.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 text-[17px] font-semibold tracking-tight text-neutral-950">
      <span className="flex size-7 items-center justify-center rounded-lg bg-neutral-950 text-white">
        <Racquet className="size-[18px]" />
      </span>
      Boast
    </Link>
  );
}
