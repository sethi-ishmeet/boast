import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-24 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 text-sm text-neutral-600">This league or page does not exist.</p>
      <Link href="/league" className={buttonVariants({ className: "mt-6 h-10 px-5" })}>
        Go to your league
      </Link>
    </main>
  );
}
