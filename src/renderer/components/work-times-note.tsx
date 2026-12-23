import { cn } from "cn";
import type { WorkTimes } from "@shared/timing/work-times";
import { WithTooltip } from "@/components/with-tooltip";
import { formatRemainingTime, formatWorkTimes } from "@/format/formats";
import { useNow } from "@/hooks/use-now";

/** How often the times are written anew. */
const RENEW_INTERVAL_MILLISECONDS = 1000;

/** Props of `WorkTimesNote`. */
interface WorkTimesNoteProps {
  times: WorkTimes;
  className?: string;
}

/**
 * How long a piece of work has gone on of its whole expected time, e.g. "Time: 0:12 / 0:20", or
 * "Time: 0:12 / …" while its end can't be told; the remaining time on hover. Written anew every second.
 */
export function WorkTimesNote({ times, className }: WorkTimesNoteProps) {
  const now = useNow(RENEW_INTERVAL_MILLISECONDS);
  return (
    <WithTooltip text={formatRemainingTime(times, now.getTime()) ?? undefined} side="top">
      <span
        className={cn(
          "self-start text-xs whitespace-nowrap text-muted-foreground tabular-nums",
          className,
        )}
      >
        {formatWorkTimes(times, now.getTime())}
      </span>
    </WithTooltip>
  );
}
