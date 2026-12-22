// How the pages write sizes, lengths, times, and dates.

import type { WorkTimes } from "@shared/timing/work-times";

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

/** Writes a speed, e.g. "850 KB/s", "3.8 MB/s". */
export function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond >= BYTES_PER_MEGABYTE) {
    return `${(bytesPerSecond / BYTES_PER_MEGABYTE).toFixed(1)} MB/s`;
  }
  return `${Math.round(bytesPerSecond / BYTES_PER_KILOBYTE)} KB/s`;
}

const MILLISECONDS_PER_SECOND = 1000;

/**
 * Writes how long a piece of work takes, as of now: how long is left of its whole expected time, e.g.
 * "1:20 left of 3:05", or how long it has gone on, e.g. "0:04 so far", while its end can't be told yet.
 */
export function formatWorkTimes(times: WorkTimes, nowMilliseconds: number): string {
  const elapsedSeconds =
    Math.max(0, nowMilliseconds - times.startedAtMilliseconds) / MILLISECONDS_PER_SECOND;
  if (times.expectedEndAtMilliseconds === null) {
    return `${formatLength(elapsedSeconds)} so far`;
  }
  const leftSeconds =
    Math.max(0, times.expectedEndAtMilliseconds - nowMilliseconds) / MILLISECONDS_PER_SECOND;
  return `${formatLength(leftSeconds)} left of ${formatLength(elapsedSeconds + leftSeconds)}`;
}

/** Writes how long a piece of work took, e.g. "Took 2:05". */
export function formatTimeTaken(
  startedAtMilliseconds: number,
  endedAtMilliseconds: number,
): string {
  const takenSeconds =
    Math.max(0, endedAtMilliseconds - startedAtMilliseconds) / MILLISECONDS_PER_SECOND;
  return `Took ${formatLength(takenSeconds)}`;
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
