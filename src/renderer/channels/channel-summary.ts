import type { Channel } from "@shared/channels/channel";
import { formatCount } from "@/format/formats";

/** Writes how long a channel's episodes stay worth hearing, e.g. "worth hearing for 2 days". */
function describeRelevance(relevanceDays: number | null): string {
  return relevanceDays === null
    ? "always worth hearing"
    : `worth hearing for ${formatCount(relevanceDays, "day")}`;
}

/** Writes a length filter (a channel's or a source's), e.g. "20 to 90 minutes"; null when it has none. */
export function describeLengthFilter({
  minimumLengthMinutes,
  maximumLengthMinutes,
}: Pick<Channel, "minimumLengthMinutes" | "maximumLengthMinutes">): string | null {
  if (minimumLengthMinutes !== null && maximumLengthMinutes !== null) {
    return `${minimumLengthMinutes} to ${maximumLengthMinutes} minutes`;
  }
  if (minimumLengthMinutes !== null) {
    return `at least ${formatCount(minimumLengthMinutes, "minute")}`;
  }
  return maximumLengthMinutes === null
    ? null
    : `at most ${formatCount(maximumLengthMinutes, "minute")}`;
}

/**
 * Writes a channel's settings in a line, e.g. "2 sources, worth hearing for 2 days, 20 to 90 minutes,
 * downloads automatically".
 */
export function describeChannel(channel: Channel): string {
  return [
    formatCount(channel.sources.length, "source"),
    describeRelevance(channel.relevanceDays),
    describeLengthFilter(channel),
    channel.isDownloadedAutomatically ? "downloads automatically" : null,
  ]
    .filter((part) => part !== null)
    .join(", ");
}
