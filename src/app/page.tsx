import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { UserButton } from "@clerk/nextjs";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default async function Home() {
  const { userId } = await auth();

  return (
    <>
      <header className="border-b border-neutral-200">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-5">
          <Logo />
          {userId ? (
            <UserButton />
          ) : (
            <Link href="/sign-in" className="text-sm font-medium text-neutral-700 hover:text-neutral-950">
              Sign in
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 py-14 lg:grid-cols-2">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Find squash leagues around you</h1>
          <p className="mt-5 max-w-md text-lg text-neutral-600">
            For squash players: pick a level with a spot left, then enter your scores and follow the standings.
          </p>
          {!userId && (
            <Button render={<Link href="/sign-up" />} size="lg" className="mt-8 h-11 px-6 text-[15px]" nativeButton={false}>
              Create account
            </Button>
          )}
        </div>
      </main>
    </>
  );
}
