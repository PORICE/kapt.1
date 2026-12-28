import type { ReactElement } from 'react';

/** Keep list updates instant by rendering the original element with no wrapper or layout animation. */
export function MovingRow({ children }: { as: 'div' | 'li' | 'tr' | 'article' | 'UiButton' | 'TableRow' | 'SurfaceCard'; children: ReactElement; staggerDelay?: number }) {
  return children;
}
