import { Skeleton } from "@/components/ui/skeleton";

/**
 * Squelettes affichés instantanément pendant le chargement d'une page (loading.tsx).
 * Ils permettent à Next.js de naviguer immédiatement et de précharger la route.
 */
export function ContentSkeleton() {
  return (
    <div role="status" aria-label="Chargement">
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[74px] rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 pt-6 pb-10 sm:px-6 md:px-8 md:pt-10 lg:px-12">
      <div className="mb-8 sm:mb-10">
        <Skeleton className="hidden h-8 w-48 md:block" />
        <Skeleton className="mt-2.5 h-4 w-72 max-w-full" />
      </div>
      <ContentSkeleton />
    </div>
  );
}
