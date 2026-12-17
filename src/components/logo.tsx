import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="text-[17px] font-semibold tracking-tight text-neutral-950">
      Boast
    </Link>
  );
}
