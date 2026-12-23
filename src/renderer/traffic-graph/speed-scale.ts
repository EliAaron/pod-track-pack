const KILOBYTE = 1024;
const MEGABYTE = 1024 * 1024;

/** The top of a speed graph. */
interface SpeedScale {
  /** The speed at the graph's top, in bytes a second. */
  topBytesPerSecond: number;
  /** The top as written beside the graph, e.g. "5 MB/s". */
  label: string;
}

/** The tops a graph can have, the lowest first: round speeds, each about twice the one before it. */
const SPEED_SCALES: readonly SpeedScale[] = [
  ...[100, 200, 500].map((kilobytes) => ({
    topBytesPerSecond: kilobytes * KILOBYTE,
    label: `${kilobytes} KB/s`,
  })),
  ...[1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].map((megabytes) => ({
    topBytesPerSecond: megabytes * MEGABYTE,
    label: `${megabytes} MB/s`,
  })),
];

/** Returns the lowest round top that the highest of the given speeds stays under. */
export function chooseSpeedScale(speedsBytesPerSecond: readonly (number | null)[]): SpeedScale {
  const highestSpeed = speedsBytesPerSecond.reduce<number>(
    (highest, speed) => Math.max(highest, speed ?? 0),
    0,
  );
  const fittingScale =
    SPEED_SCALES.find(({ topBytesPerSecond }) => highestSpeed <= topBytesPerSecond) ??
    SPEED_SCALES.at(-1);
  if (!fittingScale) {
    throw new Error("There are no speed scales.");
  }
  return fittingScale;
}
