import type { ReactNode } from 'react';

/** Keep KPI values readable and instant; no rolling digit or entrance animation. */
export function CountUp({ children }: { children: ReactNode }) {
  return <span className="tabular-nums">{children}</span>;
}
