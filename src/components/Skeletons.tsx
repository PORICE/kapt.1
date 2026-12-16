import React from 'react';
import { cn } from '@/lib/utils';
import { Skeleton, SurfaceCard } from '../design-system/components/Primitives';

export function WorkspaceSkeleton({
  withHeader = false,
  label = 'Loading workspace…',
}: {
  withHeader?: boolean;
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite" aria-label={label} className="space-y-6">
      <span className="sr-only">{label}</span>

      {withHeader && (
        <div className="space-y-2">
          <Skeleton className="h-4 w-48 max-w-full" />
          <Skeleton className="h-8 w-72 max-w-full" />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8">
          <SurfaceCard className="h-full space-y-6">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-5 w-48 max-w-full" />
              <Skeleton className="h-4 w-28" />
            </div>

            <div className="grid grid-cols-5 gap-2">
              {[0, 1, 2, 3, 4].map((col) => (
                <div key={col} className="space-y-2">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-7 w-12 max-w-full" />
                </div>
              ))}
            </div>

            <div className="h-44 grid grid-cols-5 gap-2 items-end pt-2 border-b border-border">
              <Skeleton className="h-20 w-full rounded-t-md" />
              <Skeleton className="h-40 w-full rounded-t-md" />
              <Skeleton className="h-28 w-full rounded-t-md" />
              <Skeleton className="h-32 w-full rounded-t-md" />
              <Skeleton className="h-16 w-full rounded-t-md" />
            </div>

            <Skeleton className="h-4 w-64 max-w-full" />
          </SurfaceCard>
        </div>

        <div className="lg:col-span-4">
          <SurfaceCard className="h-full flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-4 w-20" />
              </div>
              <div className="flex items-baseline gap-2">
                <Skeleton className="h-9 w-36" />
                <Skeleton className="h-4 w-20" />
              </div>
            </div>

            <div className="space-y-4">
              {[0, 1, 2].map((row) => (
                <div key={row} className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                  <Skeleton className="h-3 w-full" />
                </div>
              ))}
            </div>

            <Skeleton className="h-8 w-32" />
          </SurfaceCard>
        </div>
      </div>

      <SurfaceCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Skeleton className="h-5 w-48 max-w-full" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-8 w-24" />
          </div>
        </div>
        <div className="divide-y divide-secondary">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center justify-between gap-4 py-3">
              <div className="space-y-2 flex-1 min-w-0">
                <Skeleton className="h-4 w-48 max-w-full" />
                <Skeleton className="h-3 w-64 max-w-full" />
              </div>
              <Skeleton className="h-4 w-20 shrink-0" />
            </div>
          ))}
        </div>
      </SurfaceCard>
    </div>
  );
}

export function ListSkeleton({
  rows = 4,
  label = 'Loading records…',
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite" aria-label={label} className="divide-y divide-secondary">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-3">
          <div className="space-y-2 flex-1 min-w-0">
            <Skeleton className={`h-4 ${i % 2 === 0 ? 'w-48' : 'w-36'} max-w-full`} />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="h-4 w-20 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({
  count = 6,
  label = 'Loading items…',
  className,
}: {
  count?: number;
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={cn('grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4', className)}
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, n) => (
        <SurfaceCard key={n} className="h-56 flex flex-col justify-between">
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <div className="flex items-center justify-between gap-2 pt-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-20" />
          </div>
        </SurfaceCard>
      ))}
    </div>
  );
}

export function ChartSkeleton({ label = 'Loading chart…' }: { label?: string }) {
  return (
    <SurfaceCard className="space-y-4">
      <div role="status" aria-live="polite" aria-label={label} className="space-y-4">
        <span className="sr-only">{label}</span>
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    </SurfaceCard>
  );
}

export function CalendarPopoverSkeleton({ label = 'Loading calendar…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-label={label} className="w-64 p-4 space-y-4">
      <span className="sr-only">{label}</span>
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-5 w-28" />
        <div className="flex gap-2">
          <Skeleton className="h-7 w-7" />
          <Skeleton className="h-7 w-7" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 28 }, (_, i) => (
          <Skeleton key={i} className="h-7 w-full" />
        ))}
      </div>
    </div>
  );
}

const tableSkeletonColumns = {
  4: 'md:grid-cols-4',
  5: 'md:grid-cols-5',
  6: 'md:grid-cols-6',
  8: 'md:grid-cols-8',
} as const;

export function TableSkeleton({ label, columns = 4 }: { label: string; columns?: keyof typeof tableSkeletonColumns }) {
  const columnClass = tableSkeletonColumns[columns];
  const cells = Array.from({ length: columns }, (_, index) => index);
  return (
    <div role="status" aria-label={label} data-loading-layout="table">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-11 min-w-40 flex-1" />
          <Skeleton className="h-11 w-32" />
          <Skeleton className="h-11 w-24" />
        </div>
        <div className="divide-y divide-border rounded-xl border border-border">
          <div className={'hidden gap-4 bg-muted/30 px-4 py-2 md:grid ' + columnClass}>
            {cells.map(column => <Skeleton key={column} className="h-4 w-3/4" />)}
          </div>
          {[0, 1, 2].map(row => (
            <div key={row} className={'grid grid-cols-2 items-center gap-4 px-4 py-4 ' + columnClass}>
              {cells.map(column => (
                <Skeleton key={column} className={column === columns - 1 ? 'h-9 w-24 max-w-full justify-self-end' : 'h-4 w-3/4'} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
