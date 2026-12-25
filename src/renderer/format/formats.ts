// How the pages write sizes, lengths, times, and dates.

import type { WorkTimes } from "@shared/timing/work-times";

const BYTES_PER_KILOBYTE = 1024;
const BYTES_PER_MEGABYTE = 1024 * 1024;
const BYTES_PER_GIGABYTE = 1024 * 1024 * 1024;
const BYTES_PER_TERABYTE = 1024 * 1024 * 1024 * 1024;

/** A unit sizes are written in. */
interface SizeUnit {
  label: string;
  bytes: number;
}

const LARGEST_SIZE_UNIT: SizeUnit = { label: "TB", bytes: BYTES_PER_TERABYTE };

/** The units sizes are written in, the smallest first. */
const SIZE_UNITS: readonly SizeUnit[] = [
  { label: "KB", bytes: BYTES_PER_KILOBYTE },
  { label: "MB", bytes: BYTES_PER_MEGABYTE },
  { label: "GB", bytes: BYTES_PER_GIGABYTE },
  LARGEST_SIZE_UNIT,
];

/**
 * Writes a size as Windows does, so the two can be compared: in three digits, cut off rather than rounded,
 * e.g. "9.99 MB", "72.4 MB", "131 MB", and from 1000 of a unit on in the next one ("0.97 GB").
 */
export function formatSize(sizeBytes: number): string {
  const unit = chooseSizeUnit(sizeBytes);
  return `${formatInUnit(sizeBytes, unit, countSizeDecimals(sizeBytes, unit))} ${unit.label}`;
}

/**
 * Writes how much of a size is done, both in the whole size's unit and with as many decimals, e.g.
 * "12.0 / 72.4 MB", "4.50 / 7.79 GB".
 */
export function formatSizeProgress(doneBytes: number, totalBytes: number): string {
  const unit = chooseSizeUnit(totalBytes);
  const decimals = countSizeDecimals(totalBytes, unit);
  return `${formatInUnit(Math.min(doneBytes, totalBytes), unit, decimals)} / ${formatSize(totalBytes)}`;
}

function chooseSizeUnit(sizeBytes: number): SizeUnit {
  return SIZE_UNITS.find(({ bytes }) => sizeBytes < 1000 * bytes) ?? LARGEST_SIZE_UNIT;
}

/** Returns how many decimals make a size three digits in its unit; none for nothing at all. */
function countSizeDecimals(sizeBytes: number, { bytes }: SizeUnit): number {
  if (sizeBytes === 0 || sizeBytes >= 100 * bytes) {
    return 0;
  }
  return sizeBytes >= 10 * bytes ? 1 : 2;
}

/** How many of a unit the next larger one has. */
const UNITS_PER_LARGER_UNIT = 1024;

/**
 * Writes a size's number in a unit, cut off after the given number of decimals. Windows cuts the size off to
 * whole units of the next smaller one first, so the last decimal is only the same when this does too.
 */
function formatInUnit(sizeBytes: number, { bytes }: SizeUnit, decimals: number): string {
  const wholeSmallerUnits = Math.floor((sizeBytes / bytes) * UNITS_PER_LARGER_UNIT);
  const scale = 10 ** decimals;
  return (Math.floor((wholeSmallerUnits * scale) / UNITS_PER_LARGER_UNIT) / scale).toFixed(
    decimals,
  );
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

/** Writes a speed, e.g. "850 KB/s", "3.8 MB/s". */
export function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond >= BYTES_PER_MEGABYTE) {
    return `${(bytesPerSecond / BYTES_PER_MEGABYTE).toFixed(1)} MB/s`;
  }
  return `${Math.round(bytesPerSecond / BYTES_PER_KILOBYTE)} KB/s`;
}

const MILLISECONDS_PER_SECOND = 1000;

/** How far past its expected end a piece of work still counts as about to end. */
const LATE_END_TOLERANCE_MILLISECONDS = 3000;

/**
 * Writes how long a piece of work has gone on, as of now, of its whole expected time, e.g.
 * "Time: 0:12 / 0:20"; "Time: 0:12 / …" while its end can't be told: before the first estimate, and once
 * it goes on beyond its estimate.
 */
export function formatWorkTimes(times: WorkTimes, nowMilliseconds: number): string {
  const elapsedMilliseconds = Math.max(0, nowMilliseconds - times.startedAtMilliseconds);
  const leftMilliseconds = readLeftMilliseconds(times, nowMilliseconds);
  const totalText =
    leftMilliseconds === null
      ? "…"
      : formatMilliseconds(elapsedMilliseconds + Math.max(0, leftMilliseconds));
  return `Time: ${formatMilliseconds(elapsedMilliseconds)} / ${totalText}`;
}

/** Writes how long a piece of work still takes, e.g. "Remaining 0:08"; null while that can't be told. */
export function formatRemainingTime(times: WorkTimes, nowMilliseconds: number): string | null {
  const leftMilliseconds = readLeftMilliseconds(times, nowMilliseconds);
  return leftMilliseconds === null
    ? null
    : `Remaining ${formatMilliseconds(Math.max(0, leftMilliseconds))}`;
}

/**
 * Returns how long a piece of work still takes (a little below 0 when it is about to end but late); null
 * while that can't be told.
 */
function readLeftMilliseconds(times: WorkTimes, nowMilliseconds: number): number | null {
  if (times.expectedEndAtMilliseconds === null) {
    return null;
  }
  const leftMilliseconds = times.expectedEndAtMilliseconds - nowMilliseconds;
  return leftMilliseconds < -LATE_END_TOLERANCE_MILLISECONDS ? null : leftMilliseconds;
}

function formatMilliseconds(milliseconds: number): string {
  return formatLength(milliseconds / MILLISECONDS_PER_SECOND);
}

/** Writes how long a finished piece of work took, e.g. "Completed in 2:05". */
export function formatCompletedIn(
  startedAtMilliseconds: number,
  endedAtMilliseconds: number,
): string {
  return `Completed in ${formatMilliseconds(Math.max(0, endedAtMilliseconds - startedAtMilliseconds))}`;
}

/** Writes a time of day in the local time, e.g. "11:40". */
export function formatTimeOfDay(atMilliseconds: number): string {
  const time = new Date(atMilliseconds);
  return `${time.getHours()}:${String(time.getMinutes()).padStart(2, "0")}`;
}

/**
 * Writes the day a time falls on in the local time as tags store a date, e.g. "2026-12-19"; empty for
 * a time that can't be read.
 */
export function formatSortableDate(isoTime: string): string {
  const date = new Date(isoTime);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Writes a day in the local time, e.g. "19.12.2026". */
export function formatDate(isoTime: string): string {
  const time = new Date(isoTime);
  return `${time.getDate()}.${time.getMonth() + 1}.${time.getFullYear()}`;
}

/** Writes a day and time in the local time, e.g. "24.12, 14:05". */
export function formatDayAndTime(atMilliseconds: number): string {
  const time = new Date(atMilliseconds);
  return `${time.getDate()}.${time.getMonth() + 1}, ${formatTimeOfDay(atMilliseconds)}`;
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
