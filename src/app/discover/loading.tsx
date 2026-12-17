import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <>
      <div className="h-14 border-b border-neutral-200" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8" aria-busy="true">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="mt-6 h-9 w-full max-w-2xl" />
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[98px] rounded-xl" />
          ))}
        </div>
      </main>
    </>
  );
}
