import type { Channel, Source } from "@shared/channels/channel";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { Outcome } from "@shared/ipc/outcome";
import type { Unsubscribe } from "@shared/ipc/subscription";

/** IPC channel names of the channels feature. */
export const CHANNELS_CHANNELS = {
  requestStatus: "channels:request-status",
  statusChanged: "channels:status-changed",
  saveChannel: "channels:save-channel",
  removeChannel: "channels:remove-channel",
  previewSource: "channels:preview-source",
} as const;

/** How a source's list stands. */
export interface SourceCheckState {
  /** When the source last answered (ISO time); null when it never did. */
  checkedAt: string | null;
  /** Why the last try to reach it failed, in plain words; null when it didn't. */
  failureReason: string | null;
  isBeingChecked: boolean;
}

/** A channel with what its list shows of it. */
export interface ChannelOverview {
  channel: Channel;
  newEpisodeCount: number;
  /** How each of its sources' lists stands, by source id. */
  sourceStates: Record<string, SourceCheckState>;
}

/** The channels, in the order they show in. */
export interface ChannelsStatus {
  channels: ChannelOverview[];
}

/** A source found from a pasted link, shown before it is added. */
export interface SourcePreview {
  /** The source, ready to be added to a channel (with an id of its own, and no filters yet). */
  source: Source;
  /** Its latest episodes, latest first. */
  episodes: ListedEpisode[];
  /** The episode the link was of, when it was the link of one episode. */
  linkedEpisodeId: string | null;
}

/** API of the channels feature, exposed to the renderer by the preload script. */
export interface ChannelsApi {
  /** Calls the listener with the channels, and again after every change. */
  subscribeToStatus(listener: (status: ChannelsStatus) => void): Unsubscribe;

  /** Adds a channel, or replaces the one with the same id (its settings, sources, and their order). */
  saveChannel(channel: Channel): Promise<void>;

  /** Removes a channel; what was downloaded from it stays remembered. */
  removeChannel(channelId: string): Promise<void>;

  /** Finds the source a pasted link leads to: its name, picture, and latest episodes. */
  previewSource(link: string): Promise<Outcome<SourcePreview>>;
}
