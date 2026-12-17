import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { getPlayer } from "@/lib/session";
import { NameForm } from "./name-form";

export default async function NamePage() {
  const { userId, player } = await getPlayer();
  if (!userId) redirect("/sign-in");
  if (player) redirect("/league");

  const user = await currentUser();
  const defaultName = [user?.firstName, user?.lastName].filter(Boolean).join(" ");

  return (
    <>
      <header className="border-b border-neutral-200">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center px-5">
          <Logo />
        </div>
      </header>
      <main className="mx-auto w-full max-w-sm flex-1 px-5 py-16">
        <h1 className="text-2xl font-semibold tracking-tight">Your name</h1>
        <NameForm defaultName={defaultName} />
      </main>
    </>
  );
}
