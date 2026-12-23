/** When a piece of work began and when it is expected to end, in milliseconds since 1970. */
export interface WorkTimes {
  startedAtMilliseconds: number;
  /**
   * When it is expected to end; null while that can't be told yet (e.g. in its first seconds). A time
   * already past tells that the work goes on beyond its estimate.
   */
  expectedEndAtMilliseconds: number | null;
}
