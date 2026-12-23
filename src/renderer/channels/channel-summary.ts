import type { Channel } from "@shared/channels/channel";
import { formatCount } from "@/format/formats";

/** Writes how long a channel's episodes stay relevant, e.g. "relevant for 2 days". */
function describeRelevance(relevanceDays: number | null): string {
  return relevanceDays === null
    ? "always relevant"
    : `relevant for ${formatCount(relevanceDays, "day")}`;
}

/** Writes a length filter (a channel's or a source's), e.g. "20 to 90 min"; null when it has none. */
export function describeLengthFilter({
  minimumLengthMinutes,
  maximumLengthMinutes,
}: Pick<Channel, "minimumLengthMinutes" | "maximumLengthMinutes">): string | null {
  if (minimumLengthMinutes !== null && maximumLengthMinutes !== null) {
    return `${minimumLengthMinutes} to ${maximumLengthMinutes} min`;
  }
  if (minimumLengthMinutes !== null) {
    return `at least ${minimumLengthMinutes} min`;
  }
  return maximumLengthMinutes === null ? null : `up to ${maximumLengthMinutes} min`;
}

/**
 * Writes a channel's settings in a line, e.g. "2 sources, relevant for 2 days, 20 to 90 min, automatic
 * download".
 */
export function describeChannel(channel: Channel): string {
  return [
    formatCount(channel.sources.length, "source"),
    describeRelevance(channel.relevanceDays),
    describeLengthFilter(channel),
    channel.isDownloadedAutomatically ? "automatic download" : null,
  ]
    .filter((part) => part !== null)
    .join(", ");
}
