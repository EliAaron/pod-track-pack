import type { Download } from "@shared/downloads/download";
import { formatTimeOfDay } from "@/format/formats";

/**
 * Writes why a download is on hold and when it is tried again, a line each; undefined when neither is
 * known.
 */
export function describeDownloadHold({
  failureReason,
  retryAtMilliseconds,
}: Pick<Download, "failureReason" | "retryAtMilliseconds">): string | undefined {
  const retryLine =
    retryAtMilliseconds === null ? null : `Next try at ${formatTimeOfDay(retryAtMilliseconds)}.`;
  const lines = [failureReason, retryLine].filter((line) => line !== null);
  return lines.length === 0 ? undefined : lines.join("\n");
}
