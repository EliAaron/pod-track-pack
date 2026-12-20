/** A calendar day in this computer's time zone. */
export interface LocalDay {
  year: number;
  /** 1 (January) to 12 (December). */
  month: number;
  day: number;
}

/**
 * Returns the day, in this computer's time zone, that a time (ISO) falls on; null when there is no time
 * or it can't be read.
 */
export function toLocalDay(isoTime: string | null): LocalDay | null {
  if (isoTime === null) {
    return null;
  }
  const time = new Date(isoTime);
  return Number.isNaN(time.getTime())
    ? null
    : { year: time.getFullYear(), month: time.getMonth() + 1, day: time.getDate() };
}

/** Returns a day as text that sorts by time, e.g. "2026-12-19". */
export function formatSortableDay(day: LocalDay): string {
  return `${padNumber(day.year, 4)}-${padNumber(day.month, 2)}-${padNumber(day.day, 2)}`;
}

/** Returns a day as day and month, e.g. "19.12". */
export function formatDayAndMonth(day: LocalDay): string {
  return `${padNumber(day.day, 2)}.${padNumber(day.month, 2)}`;
}

function padNumber(value: number, digitCount: number): string {
  return String(value).padStart(digitCount, "0");
}
