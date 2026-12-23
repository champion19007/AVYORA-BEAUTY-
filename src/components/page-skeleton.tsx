import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/**
 * Shown the moment a staff or account link is clicked, until the page's data
 * arrives. The title bar has the real heading's height, so nothing shifts.
 * The pulse stops under reduced motion (globals.css).
 */
export function PageSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-9 w-48" />
      <Skeleton className="mt-2 h-5 w-full max-w-sm" />
      <Skeleton className="mt-8 h-64 w-full rounded-xl" />
    </div>
  );
}

/** The same for customer account pages, which bring their own container. `width` matches the page's. */
export function AccountSkeleton({ width, breadcrumb = true }: { width: string; breadcrumb?: boolean }) {
  return (
    <div role="status" className={cn('container mx-auto px-4 py-16', width)}>
      <span className="sr-only">Loading…</span>
      {breadcrumb && <Skeleton className="mb-3 h-5 w-48" />}
      <Skeleton className="h-10 w-64 md:h-12" />
      <Skeleton className="mt-10 h-64 w-full rounded-xl" />
    </div>
  );
}
