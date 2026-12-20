import type { Channel } from "@shared/channels/channel";
import type { ChannelsStatus, SourcePreview } from "@shared/channels/channels-ipc";
import type { Outcome } from "@shared/ipc/outcome";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { getPreloadApi } from "./preload-api-access";

/** Calls the listener with the channels, and again after every change. */
export function subscribeToChannelsStatus(listener: (status: ChannelsStatus) => void): Unsubscribe {
  return getPreloadApi().channels.subscribeToStatus(listener);
}

/** Adds a channel, or replaces the one with the same id. */
export function saveChannel(channel: Channel): Promise<void> {
  return getPreloadApi().channels.saveChannel(channel);
}

/** Removes a channel; what was downloaded from it stays remembered. */
export function removeChannel(channelId: string): Promise<void> {
  return getPreloadApi().channels.removeChannel(channelId);
}

/** Finds the source a pasted link leads to; fails with a plain reason when it can't. */
export function previewSource(link: string): Promise<Outcome<SourcePreview>> {
  return getPreloadApi().channels.previewSource(link);
}
