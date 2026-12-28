import { toComparableWords } from "@shared/text/comparable-text";

// Telling that two entries, listed by different sources, are the same episode (SPEC 2): their titles are
// nearly the same, they came out within a few days of each other, and their lengths are close where both
// are known.

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** How far apart two sources may publish the same episode. */
const SAME_EPISODE_DAYS_APART = 3;

/** The share of the shorter title's words that the longer title must have for the titles to be alike. */
const ALIKE_TITLES_SHARED_WORDS = 0.75;

/** Lengths this close are the same episode's (a source may add an opening or advertisements). */
const CLOSE_LENGTHS = { seconds: 120, share: 0.1 } as const;

/** Lengths this close tell the same episode even under different titles, between sources of one show. */
const TWIN_LENGTHS = { seconds: 60, share: 0.025 } as const;

/** How many episodes two sources must share by title before lengths alone may pair the rest. */
const SAME_SHOW_SHARED_EPISODES = 3;

/** Words that only announce an episode's number, and say nothing about which episode a title is of. */
const EPISODE_NUMBER_WORDS: ReadonlySet<string> = new Set(["ep", "eps", "episode", "פרק"]);

/**
 * How rough a time is that a source gave only as "N days / weeks / months / years ago", by how long ago
 * that is: the real time lies up to one such unit earlier. ("6 days ago" is under 7 days back, "4 weeks
 * ago" under 29.5, "11 months ago" under 364.5.)
 */
const ROUGH_TIME_UNITS: readonly { upToDaysAgo: number; unitDays: number }[] = [
  { upToDaysAgo: 7, unitDays: 1 },
  { upToDaysAgo: 29.5, unitDays: 7 },
  { upToDaysAgo: 364.5, unitDays: 31 },
  { upToDaysAgo: Infinity, unitDays: 366 },
];

/** What matching reads of an episode. */
export interface MatchableEpisode {
  title: string;
  /** When it came out (ISO time); null when not known. */
  publishedAt: string | null;
  isPublishedAtApproximate: boolean;
  lengthSeconds: number | null;
}

/** An episode prepared for matching (see `profileEpisode`). */
export interface EpisodeProfile {
  /** The title's words that tell the episode, in comparable form. */
  words: ReadonlySet<string>;
  /** The numbers in the title (an episode's number, a date). */
  numbers: ReadonlySet<string>;
  /** The earliest and the latest time it may have come out; null when not known. */
  timeRange: { earliestMilliseconds: number; latestMilliseconds: number } | null;
  lengthSeconds: number | null;
}

/**
 * Prepares an episode for matching.
 *
 * @param ignoredWords Words in comparable form that are set aside in titles: those of the show's own
 *   name (see `toIgnoredTitleWords`).
 * @param now The time rough dates are measured from.
 */
export function profileEpisode(
  episode: MatchableEpisode,
  ignoredWords: ReadonlySet<string>,
  now: Date,
): EpisodeProfile {
  const words = new Set<string>();
  const numbers = new Set<string>();
  for (const word of toComparableWords(episode.title)) {
    if (/^\p{N}+$/u.test(word)) {
      numbers.add(word);
    } else if (!EPISODE_NUMBER_WORDS.has(word) && !ignoredWords.has(word)) {
      words.add(word);
    }
  }
  return {
    words,
    numbers,
    timeRange: toTimeRange(episode, now),
    lengthSeconds: episode.lengthSeconds,
  };
}

/** Returns the words to set aside in titles: those of the given names (a channel's, its sources'). */
export function toIgnoredTitleWords(names: readonly string[]): ReadonlySet<string> {
  return new Set(names.flatMap(toComparableWords));
}

/** Returns when an episode may have come out: its time, widened backwards when the time is rough. */
function toTimeRange(episode: MatchableEpisode, now: Date): EpisodeProfile["timeRange"] {
  const time = episode.publishedAt === null ? Number.NaN : Date.parse(episode.publishedAt);
  if (Number.isNaN(time)) {
    return null;
  }
  if (!episode.isPublishedAtApproximate) {
    return { earliestMilliseconds: time, latestMilliseconds: time };
  }
  const daysAgo = (now.getTime() - time) / MILLISECONDS_PER_DAY;
  // Cast: the last unit covers every age
  const { unitDays } = ROUGH_TIME_UNITS.find((unit) => daysAgo <= unit.upToDaysAgo) as {
    unitDays: number;
  };
  return {
    earliestMilliseconds: time - unitDays * MILLISECONDS_PER_DAY,
    // A rough time is cut to the start of its day
    latestMilliseconds: time + MILLISECONDS_PER_DAY,
  };
}

/**
 * Returns true when two entries are the same episode: alike titles, times within a few days of each
 * other, and close lengths (a time or a length that is not known doesn't stand in the way).
 */
export function areSameEpisode(first: EpisodeProfile, second: EpisodeProfile): boolean {
  return (
    areTimesWithin(first, second, SAME_EPISODE_DAYS_APART) &&
    areLengthsWithin(first, second, CLOSE_LENGTHS, true) &&
    haveAlikeTitles(first, second)
  );
}

/**
 * Pairs the entries of two lists that are the same episodes, each entry with at most one of the other
 * list: the closest in time first. Between lists that share several episodes by title (two sources of
 * one show), an entry left without a partner is also paired by time and nearly equal length alone, when
 * exactly one such partner is left: the same episode under another title.
 *
 * @param knownPairs The entries known to be the same episodes already, in the form this returns (e.g.
 *   by their ids). They stay paired, and count among the episodes the lists share.
 * @returns For each paired entry of the second list (by its place), the place of its partner in the first.
 */
export function pairSameEpisodes(
  firstList: readonly EpisodeProfile[],
  secondList: readonly EpisodeProfile[],
  knownPairs: ReadonlyMap<number, number> = new Map(),
): Map<number, number> {
  const pairs = pairAlikeEpisodes(firstList, secondList, knownPairs);
  if (pairs.size >= SAME_SHOW_SHARED_EPISODES) {
    pairTwinsLeft(firstList, secondList, pairs);
  }
  return pairs;
}

/**
 * Pairs the entries of two lists that are the same episodes by `areSameEpisode`, each entry with at most
 * one of the other list, the closest in time first (so of a daily show's equally titled episodes, each
 * finds its own day's).
 *
 * @param knownPairs The entries known to be the same episodes already (see `pairSameEpisodes`).
 * @returns For each paired entry of the second list (by its place), the place of its partner in the first.
 */
export function pairAlikeEpisodes(
  firstList: readonly EpisodeProfile[],
  secondList: readonly EpisodeProfile[],
  knownPairs: ReadonlyMap<number, number> = new Map(),
): Map<number, number> {
  const candidates: { firstIndex: number; secondIndex: number; distance: number }[] = [];
  secondList.forEach((second, secondIndex) => {
    firstList.forEach((first, firstIndex) => {
      if (areSameEpisode(first, second)) {
        candidates.push({ firstIndex, secondIndex, distance: measureDistance(first, second) });
      }
    });
  });
  candidates.sort((one, other) => one.distance - other.distance);
  const pairs = new Map(knownPairs);
  const pairedFirstIndexes = new Set(knownPairs.values());
  for (const { firstIndex, secondIndex } of candidates) {
    if (!pairs.has(secondIndex) && !pairedFirstIndexes.has(firstIndex)) {
      pairs.set(secondIndex, firstIndex);
      pairedFirstIndexes.add(firstIndex);
    }
  }
  return pairs;
}

/**
 * Adds the pairs of entries left without a partner that came out around the same time with nearly the
 * same length, where each has exactly one such partner among those left.
 */
function pairTwinsLeft(
  firstList: readonly EpisodeProfile[],
  secondList: readonly EpisodeProfile[],
  pairs: Map<number, number>,
): void {
  const pairedFirstIndexes = new Set(pairs.values());
  const leftFirstIndexes = firstList.flatMap((_, index) =>
    pairedFirstIndexes.has(index) ? [] : [index],
  );
  const leftSecondIndexes = secondList.flatMap((_, index) => (pairs.has(index) ? [] : [index]));
  const areTwins = (firstIndex: number, secondIndex: number) =>
    areTwinEntries(firstList[firstIndex], secondList[secondIndex]);
  for (const secondIndex of leftSecondIndexes) {
    const twinFirstIndexes = leftFirstIndexes.filter((firstIndex) =>
      areTwins(firstIndex, secondIndex),
    );
    const [onlyFirstIndex] = twinFirstIndexes;
    if (onlyFirstIndex === undefined || twinFirstIndexes.length > 1) {
      continue;
    }
    const twinSecondCount = leftSecondIndexes.filter((candidate) =>
      areTwins(onlyFirstIndex, candidate),
    ).length;
    if (twinSecondCount === 1) {
      pairs.set(secondIndex, onlyFirstIndex);
    }
  }
}

/** True for two entries with known times around each other and known, nearly equal lengths. */
function areTwinEntries(
  first: EpisodeProfile | undefined,
  second: EpisodeProfile | undefined,
): boolean {
  return (
    first !== undefined &&
    second !== undefined &&
    first.timeRange !== null &&
    second.timeRange !== null &&
    areTimesWithin(first, second, SAME_EPISODE_DAYS_APART) &&
    areLengthsWithin(first, second, TWIN_LENGTHS, false)
  );
}

/** True when the times two entries may have come out at are within the given days of each other. */
function areTimesWithin(first: EpisodeProfile, second: EpisodeProfile, daysApart: number): boolean {
  if (first.timeRange === null || second.timeRange === null) {
    return true;
  }
  const allowance = daysApart * MILLISECONDS_PER_DAY;
  return (
    first.timeRange.earliestMilliseconds - allowance <= second.timeRange.latestMilliseconds &&
    second.timeRange.earliestMilliseconds - allowance <= first.timeRange.latestMilliseconds
  );
}

/**
 * True when two lengths differ by no more than the given seconds or share of the longer one (whichever
 * allows more). A length that is not known gives `whenUnknown`.
 */
function areLengthsWithin(
  first: EpisodeProfile,
  second: EpisodeProfile,
  closeness: { seconds: number; share: number },
  whenUnknown: boolean,
): boolean {
  if (first.lengthSeconds === null || second.lengthSeconds === null) {
    return whenUnknown;
  }
  const longerSeconds = Math.max(first.lengthSeconds, second.lengthSeconds);
  const allowedSeconds = Math.max(closeness.seconds, longerSeconds * closeness.share);
  return Math.abs(first.lengthSeconds - second.lengthSeconds) <= allowedSeconds;
}

/**
 * True when two titles are alike: most of the shorter one's words are in the longer one, and the numbers
 * of one are all in the other (so "Ep. 2570 - Title" is "Title", but "Briefing 451" is not "Briefing 452",
 * and a show dated 19.12 is not the one dated 20.12).
 */
function haveAlikeTitles(first: EpisodeProfile, second: EpisodeProfile): boolean {
  if (!isSubset(first.numbers, second.numbers) && !isSubset(second.numbers, first.numbers)) {
    return false;
  }
  const fewerWords = Math.min(first.words.size, second.words.size);
  if (fewerWords === 0) {
    // Titles of numbers alone (a date, an episode's number) are alike when the numbers are the same
    return (
      first.words.size === second.words.size &&
      first.numbers.size > 0 &&
      first.numbers.size === second.numbers.size
    );
  }
  let sharedWords = 0;
  for (const word of first.words) {
    if (second.words.has(word)) {
      sharedWords += 1;
    }
  }
  return sharedWords / fewerWords >= ALIKE_TITLES_SHARED_WORDS;
}

function isSubset(part: ReadonlySet<string>, whole: ReadonlySet<string>): boolean {
  for (const item of part) {
    if (!whole.has(item)) {
      return false;
    }
  }
  return true;
}

/** How far apart two entries are, for choosing the closest partner: by time, then by length. */
function measureDistance(first: EpisodeProfile, second: EpisodeProfile): number {
  const timeDistance =
    first.timeRange === null || second.timeRange === null
      ? 0
      : Math.abs(first.timeRange.latestMilliseconds - second.timeRange.latestMilliseconds);
  const lengthDistance =
    first.lengthSeconds === null || second.lengthSeconds === null
      ? 0
      : Math.abs(first.lengthSeconds - second.lengthSeconds);
  // Seconds of length break ties between entries equally far in time
  return timeDistance + lengthDistance;
}
