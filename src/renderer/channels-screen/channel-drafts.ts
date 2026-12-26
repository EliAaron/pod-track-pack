import type { Channel } from "@shared/channels/channel";

/** Returns a channel to start a new one from: no name or sources yet, every setting at its default. */
export function createNewChannel(): Channel {
  return {
    id: crypto.randomUUID(),
    name: "",
    tagName: "",
    relevanceDays: null,
    minimumLengthMinutes: null,
    maximumLengthMinutes: null,
    isDownloadedAutomatically: false,
    mp3LibraryIds: [],
    addedAt: new Date().toISOString(),
    sources: [],
  };
}

/** Returns what keeps an edited channel from being saved, in plain words; null when nothing does. */
export function findChannelDraftProblem(channel: Channel): string | null {
  if (channel.name.trim() === "") {
    return "Enter a channel name.";
  }
  const { minimumLengthMinutes, maximumLengthMinutes } = channel;
  if (
    minimumLengthMinutes !== null &&
    maximumLengthMinutes !== null &&
    minimumLengthMinutes > maximumLengthMinutes
  ) {
    return "The minimum length is above the maximum.";
  }
  return channel.sources.length === 0 ? "Add at least one source." : null;
}
