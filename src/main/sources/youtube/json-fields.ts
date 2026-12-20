// Reads fields of the JSON that yt-dlp and YouTube write, whose names are theirs (e.g. "live_status").

/** Returns a field that is a text with something in it; null when it is missing or anything else. */
export function readTextField(record: Record<string, unknown>, fieldName: string): string | null {
  const value = record[fieldName];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/** Returns a field that is a number; null when it is missing or anything else. */
export function readNumberField(record: Record<string, unknown>, fieldName: string): number | null {
  const value = record[fieldName];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Returns a time given in seconds since 1970 as ISO time; null for no time. */
export function toIsoTime(secondsSince1970: number | null): string | null {
  return secondsSince1970 === null ? null : new Date(secondsSince1970 * 1000).toISOString();
}

/** Returns a text's JSON value; undefined for a text that is not JSON. */
export function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
