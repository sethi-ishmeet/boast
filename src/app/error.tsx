"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-24 text-center">
      <h1 className="text-xl font-semibold tracking-tight">This page couldn&apos;t load</h1>
      <p className="mt-2 text-sm text-neutral-600">Nothing was lost. Try again in a moment.</p>
      <Button type="button" onClick={() => reset()} className="mt-6 h-10 px-5">
        Try again
      </Button>
    </main>
  );
}
