/** Calls a function at a fixed interval while started; starting it again while it runs changes nothing. */
export class RepeatingTimer {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly intervalMilliseconds: number,
    private readonly onTick: () => void,
  ) {}

  /** Starts calling the function, the first time one interval from now; does nothing while started. */
  start(): void {
    this.timer ??= setInterval(this.onTick, this.intervalMilliseconds);
  }

  /** Stops calling the function. */
  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}
