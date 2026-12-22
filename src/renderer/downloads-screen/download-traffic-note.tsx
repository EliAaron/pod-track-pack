import { useState } from "react";
import type { DownloadTraffic } from "@shared/downloads/download";
import { useDownloadTraffic } from "@/downloads/downloads-status";
import { formatSpeed } from "@/format/formats";
import { TrafficSparkline } from "./traffic-sparkline";

/**
 * How fast all the downloads fetch now, and a small graph of the last minute beside it. Pointing at the
 * graph shows a second's speed in place of the speed now.
 */
export function DownloadTrafficNote() {
  const traffic = useDownloadTraffic();
  const [pointedIndex, setPointedIndex] = useState<number | null>(null);
  return (
    <span className="flex items-center gap-2.5">
      <span className="min-w-32 text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        {describeSpeed(traffic, pointedIndex)}
      </span>
      <TrafficSparkline
        bytesBySecond={traffic.lastMinuteBytesBySecond}
        pointedIndex={pointedIndex}
        onPointedIndexChange={setPointedIndex}
      />
    </span>
  );
}

/** Writes the speed now, e.g. "3.8 MB/s", or a pointed second's, e.g. "12 s ago: 3.2 MB/s". */
function describeSpeed(traffic: DownloadTraffic, pointedIndex: number | null): string {
  const seconds = traffic.lastMinuteBytesBySecond;
  const pointedBytes = pointedIndex === null ? undefined : seconds[pointedIndex];
  if (pointedIndex === null || pointedBytes === undefined) {
    return formatSpeed(traffic.bytesPerSecond);
  }
  return `${seconds.length - pointedIndex} s ago: ${formatSpeed(pointedBytes)}`;
}
