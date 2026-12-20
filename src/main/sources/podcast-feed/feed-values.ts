// Reads the values a podcast feed writes as text: an episode's length, and the time it came out.

/** A length as plain seconds, e.g. "3444" or "3444.5". */
const SECONDS_PATTERN = /^\d+(?:\.\d+)?$/;

/** A length as clock parts, e.g. "48:45", "1:06:51", "01:10:02". */
const CLOCK_PATTERN = /^(?:(\d+):)?(\d+):(\d{1,2}(?:\.\d+)?)$/;

/**
 * Reads an episode's length as a feed writes it (`itunes:duration`): plain seconds, minutes and seconds,
 * or hours, minutes and seconds. Returns whole seconds, or null for no length, a zero, or any other form.
 */
export function readFeedLengthSeconds(lengthText: string | undefined): number | null {
  const text = lengthText?.trim() ?? "";
  const clockParts = CLOCK_PATTERN.exec(text);
  let seconds: number;
  if (SECONDS_PATTERN.test(text)) {
    seconds = Number(text);
  } else if (clockParts) {
    const [, hours = "0", minutes = "0", lastPart = "0"] = clockParts;
    seconds = Number(hours) * 3600 + Number(minutes) * 60 + Number(lastPart);
  } else {
    return null;
  }
  const wholeSeconds = Math.round(seconds);
  return wholeSeconds > 0 ? wholeSeconds : null;
}

/** The parts of a date as feeds write it (RFC 822), e.g. "Fri, 18 Dec 2026 17:44:00 -0000". */
const FEED_DATE_PATTERN =
  /^(?:[a-z]{3,9},?\s+)?(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+(\d{2,4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([+-]\d{2}:?\d{2}|[a-z]{1,5})?$/i;

const MONTH_NAMES = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

/** The time zones RFC 822 names, as hours from UTC. */
const NAMED_ZONE_HOURS: Readonly<Record<string, number>> = {
  ut: 0,
  utc: 0,
  gmt: 0,
  z: 0,
  est: -5,
  edt: -4,
  cst: -6,
  cdt: -5,
  mst: -7,
  mdt: -6,
  pst: -8,
  pdt: -7,
};

/**
 * Reads the time an episode came out as a feed writes it (`pubDate`, RFC 822; other forms the usual way).
 * Returns it as ISO time, or null when it can't be read.
 */
export function readFeedDate(dateText: string | undefined): string | null {
  const text = dateText?.trim() ?? "";
  if (text === "") {
    return null;
  }
  const milliseconds = readRfc822Milliseconds(text) ?? Date.parse(text);
  return Number.isNaN(milliseconds) ? null : new Date(milliseconds).toISOString();
}

/** Reads an RFC 822 date as milliseconds since 1970 (UTC); null when the text is not one. */
function readRfc822Milliseconds(text: string): number | null {
  const parts = FEED_DATE_PATTERN.exec(text);
  if (!parts) {
    return null;
  }
  const [, day = "", monthName = "", year = "", hours = "", minutes = "", seconds = "0", zone] =
    parts;
  const monthIndex = MONTH_NAMES.indexOf(monthName.toLowerCase());
  const zoneMinutes = readZoneMinutes(zone);
  if (monthIndex < 0 || zoneMinutes === null) {
    return null;
  }
  const utcMilliseconds = Date.UTC(
    toFullYear(Number(year)),
    monthIndex,
    Number(day),
    Number(hours),
    Number(minutes),
    Number(seconds),
  );
  return utcMilliseconds - zoneMinutes * 60_000;
}

/** Returns a time zone's distance from UTC in minutes: UTC for none, null for a name that isn't known. */
function readZoneMinutes(zone: string | undefined): number | null {
  if (zone === undefined) {
    return 0;
  }
  const offset = /^([+-])(\d{2}):?(\d{2})$/.exec(zone);
  if (offset) {
    const [, sign, hours = "0", minutes = "0"] = offset;
    return (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes));
  }
  const namedHours = NAMED_ZONE_HOURS[zone.toLowerCase()];
  return namedHours === undefined ? null : namedHours * 60;
}

/** Returns the year a feed means: one written with two digits is of 1970 to 2069. */
function toFullYear(year: number): number {
  if (year >= 100) {
    return year;
  }
  return year < 70 ? 2000 + year : 1900 + year;
}

/** Tidies a text from a feed (a title, a name): trimmed, with every run of whitespace as one space. */
export function tidyFeedText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
