import { cn } from "cn";
import type { WorkTimes } from "@shared/timing/work-times";
import { formatWorkTimes } from "@/format/formats";
import { useNow } from "@/hooks/use-now";

/** How often the times are written anew. */
const RENEW_INTERVAL_MILLISECONDS = 1000;

/** Props of `WorkTimesNote`. */
interface WorkTimesNoteProps {
  times: WorkTimes;
  className?: string;
}

/**
 * How long a piece of work takes, as of now: e.g. "1:20 left of 3:05", or "0:04 so far" while its end
 * can't be told yet. Written anew every second.
 */
export function WorkTimesNote({ times, className }: WorkTimesNoteProps) {
  const now = useNow(RENEW_INTERVAL_MILLISECONDS);
  return (
    <span className={cn("text-xs whitespace-nowrap text-muted-foreground tabular-nums", className)}>
      {formatWorkTimes(times, now.getTime())}
    </span>
  );
}
