import { useSlide } from '@/components/motion/useSlide'
import { Button as UiButton } from '@/components/ui/button'
import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { Exhibition } from '../firebase/kaptService';
import { formatMonthName, toIsoDate, toMonthKey } from '../utils/format';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function isoOf(year: number, month1: number, day: number): string {
  const mm = String(month1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function shiftMonthKey(key: string, delta: number): string {
  const [yearRaw, monthRaw] = key.split('-').map(Number);
  const year = Number.isFinite(yearRaw) ? yearRaw : new Date().getFullYear();
  const month = Number.isFinite(monthRaw) ? monthRaw : new Date().getMonth() + 1;
  const shifted = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function MonthGridCalendar({
  exhibitions,
  monthKey,
  onMonthKeyChange,
  onOpenExhibition,
}: {
  exhibitions: Exhibition[];
  /** `YYYY-MM` */
  monthKey: string;
  onMonthKeyChange: (key: string) => void;
  onOpenExhibition: (exhibition: Exhibition) => void;
}) {
  const safeKey = /^\d{4}-\d{2}$/.test(monthKey)
    ? monthKey
    : toMonthKey();
  const [year, month] = safeKey.split('-').map(Number);
  const slide = useSlide<HTMLDivElement>(year * 12 + month)

  const firstWeekday = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7; // Monday start
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  const eventsByDate = useMemo(() => {
    const map = new Map<string, Exhibition[]>();
    for (const ex of exhibitions) {
      const start = ex.startDate;
      const end = ex.endDate || ex.startDate;
      // Only mark cells inside the visible month; multi-day events mark every
      // day they cover.
      const monthStart = `${safeKey}-01`;
      const monthEndDay = daysInMonth;
      const monthEnd = `${safeKey}-${String(monthEndDay).padStart(2, '0')}`;
      const clampStart = start > monthStart ? start : monthStart;
      const clampEnd = end < monthEnd ? end : monthEnd;
      let cursor = clampStart;
      let guard = 0;
      while (cursor <= clampEnd && guard < 62) {
        guard++;
        if (cursor.slice(0, 7) === safeKey) {
          const list = map.get(cursor) ?? [];
          list.push(ex);
          map.set(cursor, list);
        }
        const next = new Date(`${cursor}T00:00:00Z`);
        next.setUTCDate(next.getUTCDate() + 1);
        cursor = next.toISOString().slice(0, 10);
      }
    }
    return map;
  }, [exhibitions, safeKey, daysInMonth]);

  const cells: ({ date: string; day: number; inMonth: boolean } | null)[] = [];
  for (let i = 0; i < cellCount; i++) {
    const dayNumber = i - firstWeekday + 1;
    if (dayNumber < 1 || dayNumber > daysInMonth) cells.push(null);
    else cells.push({ date: isoOf(year, month, dayNumber), day: dayNumber, inMonth: true });
  }

  const todayIso = toIsoDate();

  return (
    <div className="rounded-[16px] border border-[#E5E7EB] bg-white p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <UiButton variant="ghost" size="icon"
            type="button"
            aria-label="Previous month"
            onClick={() => onMonthKeyChange(shiftMonthKey(safeKey, -1))}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-white text-[#525866] hover:bg-[#F6F7F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </UiButton>
          <UiButton variant="ghost" size="icon"
            type="button"
            aria-label="Next month"
            onClick={() => onMonthKeyChange(shiftMonthKey(safeKey, 1))}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-white text-[#525866] hover:bg-[#F6F7F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </UiButton>
          <UiButton variant="outline" size="sm"
            type="button"
            onClick={() => onMonthKeyChange(toMonthKey())}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[8px] border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#111315] hover:bg-[#F6F7F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Today
          </UiButton>
        </div>
        <h2 className="font-display text-[17px] font-semibold text-[#111315]" aria-live="polite">
          {formatMonthName(safeKey)}
        </h2>
      </div>

      <div className="divide-y divide-[#E5E7EB] md:hidden">
        {eventsByDate.size === 0 && <p className="py-6 text-sm text-[#525866]">No exhibitions this month.</p>}
        {cells.map(cell => {
          if (!cell || !eventsByDate.has(cell.date)) return null;
          return <section key={cell.date} className="space-y-2 py-4">
            <h3 className="text-sm font-semibold">
              <time dateTime={cell.date}>{new Date(cell.date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</time>
              {cell.date === todayIso && ' · Today'}
            </h3>
            {eventsByDate.get(cell.date)?.map(ex => (
              <UiButton variant="plain" size="custom" key={ex.id} type="button" className="block min-h-11 w-full rounded-xl bg-[#F2F4F7] p-3 text-left text-sm font-medium [overflow-wrap:anywhere] hover:bg-[#E5E7EB] focus-visible:ring-2" onClick={() => onOpenExhibition(ex)}>
                {ex.name}
                <span className="block font-normal text-[#525866]">{ex.city}, {ex.country}</span>
              </UiButton>
            ))}
          </section>;
        })}
      </div>
      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-7 gap-px rounded-t-[12px] bg-[#E5E7EB]">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="bg-[#F6F7F9] px-2 py-2 text-center text-[12px] font-semibold text-[#525866]"
              >
                {day}
              </div>
            ))}
          </div>
          <div
            ref={slide} role="grid"
            aria-label={`Exhibitions in ${formatMonthName(safeKey)}`}
            className="grid grid-cols-7 gap-px rounded-b-[12px] bg-[#E5E7EB]"
          >
            {cells.map((cell, index) =>
              cell === null ? (
                <div key={`blank-${index}`} className="min-h-[112px] bg-[#F9FAFB]" aria-hidden="true" />
              ) : (
                <div
                  key={cell.date}
                  role="gridcell"
                  aria-label={cell.date}
                  className={`min-h-[112px] bg-white p-1.5 ${cell.date === todayIso ? 'ring-1 ring-inset ring-[#111315]' : ''}`}
                >
                  <div
                    className={`mb-1 text-right text-[12px] tabular-nums ${
                      cell.date === todayIso ? 'font-semibold text-[#111315]' : 'text-[#525866]'
                    }`}
                  >
                    {cell.day}
                  </div>
                  <div className="space-y-1">
                    {(eventsByDate.get(cell.date) ?? []).slice(0, 3).map((ex) => (
                      <UiButton variant="plain" size="custom"
                        key={ex.id}
                        type="button"
                        title={`${ex.name} · ${ex.city}, ${ex.country}`}
                        onClick={() => onOpenExhibition(ex)}
                        className="block w-full truncate rounded-[4px] border border-[#E5E7EB] bg-[#F2F4F7] px-1.5 py-1.5 text-left text-[12px] font-medium text-[#111315] transition-colors hover:border-[#111315]/40 hover:bg-[#E5E7EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] cursor-pointer"
                      >
                        {ex.name}
                      </UiButton>
                    ))}
                    {(eventsByDate.get(cell.date) ?? []).length > 3 && (
                      <UiButton variant="plain" size="custom"
                        type="button"
                        onClick={() => {
                          const first = (eventsByDate.get(cell.date) ?? [])[3];
                          if (first) onOpenExhibition(first);
                        }}
                        className="block w-full truncate rounded-[4px] px-1.5 py-1.5 text-left text-[12px] font-medium text-[#525866] hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] cursor-pointer"
                      >
                        +{(eventsByDate.get(cell.date) ?? []).length - 3} more
                      </UiButton>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export { shiftMonthKey };
