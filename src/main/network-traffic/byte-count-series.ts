const MILLISECONDS_PER_SECOND = 1000;

/** Over how long a speed is measured. */
const SPEED_WINDOW_MILLISECONDS = 1000;

/** Counts that come closer together than this are kept as one. */
const SHORTEST_SPACING_MILLISECONDS = 100;

/** The longest time between two counts through which the count between them is told. */
const LONGEST_SPACING_MILLISECONDS = 1500;

/** What a count of bytes had come to at one moment. */
interface CountPoint {
  atMilliseconds: number;
  byteCount: number;
}

/**
 * A count of bytes that only grows, as it was at the moments it was noted, by which the speed at any
 * moment between them is told. Counts must be noted in the order of their times.
 */
export class ByteCountSeries {
  private points: CountPoint[] = [];

  /** @param keptMilliseconds How far back speeds can be told. */
  constructor(private readonly keptMilliseconds: number) {}

  /** Notes what the count has come to. One below the last count starts the series over. */
  note(byteCount: number, atMilliseconds: number): void {
    const latestPoint = this.points.at(-1);
    if (latestPoint && byteCount < latestPoint.byteCount) {
      this.points = [];
    }
    const pointBefore = this.points.at(-2);
    if (
      pointBefore &&
      atMilliseconds - pointBefore.atMilliseconds < SHORTEST_SPACING_MILLISECONDS
    ) {
      this.points.pop();
    }
    this.points.push({ atMilliseconds, byteCount });
    this.dropOutdatedPoints(atMilliseconds);
  }

  /** Returns the count noted last and when that was; null before any was. */
  getLatest(): Readonly<CountPoint> | null {
    return this.points.at(-1) ?? null;
  }

  /**
   * Returns how fast the count grew in the second up to each of the given times, in bytes a second; null
   * for a time around which it wasn't noted. The times must come in order, the earliest first.
   */
  readSpeeds(timesMilliseconds: readonly number[]): (number | null)[] {
    const countsAtStart = this.readCounts(
      timesMilliseconds.map((atMilliseconds) => atMilliseconds - SPEED_WINDOW_MILLISECONDS),
    );
    const countsAtEnd = this.readCounts(timesMilliseconds);
    return countsAtEnd.map((countAtEnd, index) => {
      const countAtStart = countsAtStart[index] ?? null;
      return countAtEnd === null || countAtStart === null
        ? null
        : ((countAtEnd - countAtStart) * MILLISECONDS_PER_SECOND) / SPEED_WINDOW_MILLISECONDS;
    });
  }

  /** Returns the count at each of the times; null where it can't be told. */
  private readCounts(timesMilliseconds: readonly number[]): (number | null)[] {
    let nextIndex = 0;
    return timesMilliseconds.map((atMilliseconds) => {
      while ((this.points[nextIndex]?.atMilliseconds ?? Infinity) < atMilliseconds) {
        nextIndex++;
      }
      return readCountBetween(this.points[nextIndex - 1], this.points[nextIndex], atMilliseconds);
    });
  }

  /** Drops the points no speed is told by any more: all but the last one before the oldest time. */
  private dropOutdatedPoints(nowMilliseconds: number): void {
    const oldestTime = nowMilliseconds - this.keptMilliseconds - SPEED_WINDOW_MILLISECONDS;
    const firstKeptIndex = this.points.findLastIndex((point) => point.atMilliseconds <= oldestTime);
    if (firstKeptIndex > 0) {
      this.points.splice(0, firstKeptIndex);
    }
  }
}

/**
 * Returns the count at a time between two notes of it, as if it grew evenly between them; null where they
 * lie too far apart to tell (unless nothing was added between them), or one is missing.
 */
function readCountBetween(
  before: CountPoint | undefined,
  after: CountPoint | undefined,
  atMilliseconds: number,
): number | null {
  if (after?.atMilliseconds === atMilliseconds) {
    return after.byteCount;
  }
  if (!before || !after) {
    return null;
  }
  const addedBytes = after.byteCount - before.byteCount;
  const spacingMilliseconds = after.atMilliseconds - before.atMilliseconds;
  if (addedBytes > 0 && spacingMilliseconds > LONGEST_SPACING_MILLISECONDS) {
    return null;
  }
  const passedShare = (atMilliseconds - before.atMilliseconds) / spacingMilliseconds;
  return before.byteCount + addedBytes * passedShare;
}
