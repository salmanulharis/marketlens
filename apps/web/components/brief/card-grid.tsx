import type { ReactNode } from 'react';
import { Loading, SkeletonBar } from '@/components/ui/loading';

export function CardGrid({ children }: { children: ReactNode }) {
  return <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{children}</ul>;
}

export function CardGridSkeleton() {
  return (
    <Loading label="Loading the brief">
      <SkeletonBar className="mb-4 h-5 w-64 max-w-full" />
      <CardGrid>
        {Array.from({ length: 6 }, (_, index) => (
          <li
            key={index}
            className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4 sm:p-5"
          >
            <div className="space-y-2">
              <SkeletonBar className="h-4 w-28" />
              <SkeletonBar className="h-3.5 w-48 max-w-full" />
            </div>
            <SkeletonBar className="h-7 w-36" />
            <SkeletonBar className="h-14 w-full" />
            <SkeletonBar className="h-6 w-40" />
            <SkeletonBar className="h-10 w-full" />
          </li>
        ))}
      </CardGrid>
    </Loading>
  );
}
