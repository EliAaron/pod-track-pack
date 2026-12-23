import { cn } from "cn";

/** Props of `ProgressBar`. */
interface ProgressBarProps {
  /** How far the work is (0 to 1); null while that isn't known: the bar then pulses. */
  fraction: number | null;
  /**
   * How far what the work goes by has come (0 to 1), shown lighter behind the fill, as a player shows
   * what it has buffered (e.g. what has arrived of a file being converted as it arrives).
   */
  bufferedFraction?: number | null;
  /** True while the work stands still (e.g. it is paused): the fill is then gray. */
  isStill?: boolean;
  /** What the bar measures, for screen readers, e.g. "Downloading". */
  label: string;
  /** Its width, height, and place, e.g. "w-24"; 4 pixels high when not given. */
  className?: string;
}

/** A thin bar that fills smoothly as work goes on; text beside it never squeezes it. */
export function ProgressBar({
  fraction,
  bufferedFraction,
  isStill = false,
  label,
  className,
}: ProgressBarProps) {
  const percent = toPercent(fraction);
  const bufferedPercent = toPercent(bufferedFraction ?? null);
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent === null ? undefined : Math.round(percent)}
      className={cn(
        "relative block h-1 shrink-0 overflow-hidden rounded-full bg-white/10",
        className,
      )}
    >
      {percent !== null && bufferedPercent !== null && (
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-sky-300/25 transition-[width] duration-standard"
          style={{ width: `${bufferedPercent}%` }}
        />
      )}
      <span
        className={cn(
          "relative block h-full rounded-full transition-[width,background-color] duration-standard",
          isStill ? "bg-white/40" : "bg-sky-300/80",
          percent === null && "w-full animate-pulse",
        )}
        style={percent === null ? undefined : { width: `${percent}%` }}
      />
    </span>
  );
}

/** Returns a fraction as a percent within 0 to 100; null stays null. */
function toPercent(fraction: number | null): number | null {
  return fraction === null ? null : Math.min(1, Math.max(0, fraction)) * 100;
}
