import React from 'react'
import { Pencil, Check, Lock } from 'lucide-react'
import { Button } from '../../design-system/components/Primitives'

/** A polished read-only summary card for a completed onboarding section. */
export function SummaryCard({
  title,
  rows,
  onEdit,
  locked = false,
  lockedHint,
}: {
  title: string;
  rows: { label: string; value: string }[];
  onEdit?: () => void;
  locked?: boolean;
  lockedHint?: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_2px_16px_-8px_rgb(15_38_74/0.15)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
        {locked ? (
          <span
            className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground"
            title={lockedHint}
          >
            <Lock size={12} aria-hidden="true" />
            {lockedHint || 'Managed by organiser'}
          </span>
        ) : onEdit ? (
          <Button variant="secondary" size="sm" onClick={onEdit} aria-label={'Edit ' + title}>
            <Pencil size={14} aria-hidden="true" />
            Edit
          </Button>
        ) : null}
      </div>
      <dl className="divide-y divide-border/70 text-sm">
        {rows
          .filter((row) => row.value)
          .map((row) => (
            <div key={row.label} className="flex items-start justify-between gap-4 py-2">
              <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
              <dd className="text-right font-medium text-foreground [overflow-wrap:anywhere]">{row.value}</dd>
            </div>
          ))}
      </dl>
    </div>
  );
}

/** An optional step gets a visible "optional" marker next to its heading. */
export function StepBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
      {children}
    </span>
  );
}

/** A completed-check chip used on the welcome checklist. */
export function DoneChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Check size={10} strokeWidth={3} aria-hidden="true" />
      </span>
      {children}
    </span>
  );
}
