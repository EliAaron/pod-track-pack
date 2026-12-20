import { cn } from "cn";

/** Props of `ProgressBar`. */
interface ProgressBarProps {
  /** How far the work is (0 to 1); null while that isn't known: the bar then pulses. */
  fraction: number | null;
  /** What the bar measures, for screen readers, e.g. "Downloading". */
  label: string;
  /** Its width and place, e.g. "w-24". */
  className?: string;
}

/** A thin bar that fills smoothly as work goes on. */
export function ProgressBar({ fraction, label, className }: ProgressBarProps) {
  const percent = fraction === null ? null : Math.min(1, Math.max(0, fraction)) * 100;
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent === null ? undefined : Math.round(percent)}
      className={cn("block h-1 overflow-hidden rounded-full bg-white/10", className)}
    >
      <span
        className={cn(
          "block h-full rounded-full bg-sky-300/80 transition-[width] duration-standard",
          percent === null && "w-full animate-pulse",
        )}
        style={percent === null ? undefined : { width: `${percent}%` }}
      />
    </span>
  );
}
