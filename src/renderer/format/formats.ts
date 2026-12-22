// How the pages write sizes, lengths, and dates.

const BYTES_PER_KILOBYTE = 1024;
const BYTES_PER_MEGABYTE = 1024 * 1024;
const BYTES_PER_GIGABYTE = 1024 * 1024 * 1024;

/** Writes a size, e.g. "850 KB", "72 MB", "1.4 GB". */
export function formatSize(sizeBytes: number): string {
  if (sizeBytes >= BYTES_PER_GIGABYTE) {
    return `${(sizeBytes / BYTES_PER_GIGABYTE).toFixed(1)} GB`;
  }
  if (sizeBytes >= BYTES_PER_MEGABYTE) {
    return `${Math.round(sizeBytes / BYTES_PER_MEGABYTE)} MB`;
  }
  // Nothing at all is 0; any other small size at least 1
  const kilobytes = sizeBytes > 0 ? Math.max(1, Math.round(sizeBytes / BYTES_PER_KILOBYTE)) : 0;
  return `${kilobytes} KB`;
}

/** Writes a length, e.g. "48:45", "1:07:12". */
export function formatLength(lengthSeconds: number): string {
  const wholeSeconds = Math.round(lengthSeconds);
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const seconds = wholeSeconds % 60;
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${twoDigits(minutes)}:${twoDigits(seconds)}`
    : `${minutes}:${twoDigits(seconds)}`;
}

/** Writes a day in the local time, e.g. "19.12.2026". */
export function formatDate(isoTime: string): string {
  const time = new Date(isoTime);
  return `${time.getDate()}.${time.getMonth() + 1}.${time.getFullYear()}`;
}

const MILLISECONDS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * 60;

/**
 * Writes how long ago a time was, e.g. "just now", "5 minutes ago", "3 hours ago", "yesterday"; from two
 * days on, the day itself ("17.12.2026").
 */
export function formatTimeAgo(isoTime: string, now: Date): string {
  const minutesAgo = Math.floor(
    (now.getTime() - new Date(isoTime).getTime()) / MILLISECONDS_PER_MINUTE,
  );
  if (minutesAgo < 1) {
    return "just now";
  }
  if (minutesAgo < MINUTES_PER_HOUR) {
    return minutesAgo === 1 ? "a minute ago" : `${minutesAgo} minutes ago`;
  }
  if (minutesAgo < MINUTES_PER_DAY) {
    const hoursAgo = Math.floor(minutesAgo / MINUTES_PER_HOUR);
    return hoursAgo === 1 ? "an hour ago" : `${hoursAgo} hours ago`;
  }
  return minutesAgo < 2 * MINUTES_PER_DAY ? "yesterday" : formatDate(isoTime);
}

/** Writes a count with its noun, e.g. "1 file", "3 files". */
export function formatCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
