import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <>
      <div className="h-14 border-b border-neutral-200" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8" aria-busy="true">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="mt-2 h-4 w-40" />
        <div className="mt-8 grid gap-10 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-14">
          <div className="space-y-5">
            <Skeleton className="h-4 w-28" />
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
          <div className="space-y-3">
            <Skeleton className="h-9" />
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
