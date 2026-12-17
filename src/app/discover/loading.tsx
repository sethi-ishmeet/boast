import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <>
      <div className="h-14 border-b border-neutral-200" />
      <main className="w-full flex-1 px-5 py-8 lg:w-1/2 lg:px-8" aria-busy="true">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="mt-6 h-9 w-full max-w-2xl" />
        <div className="mt-8 grid gap-4">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[98px] rounded-xl" />
          ))}
        </div>
      </main>
    </>
  );
}
