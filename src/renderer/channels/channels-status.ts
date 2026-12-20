import type { ChannelOverview, ChannelsStatus } from "@shared/channels/channels-ipc";
import { subscribeToChannelsStatus } from "@/platform/channels";
import { createFollowedStatus } from "@/state/followed-status";

const channelsStatus = createFollowedStatus<ChannelsStatus>(subscribeToChannelsStatus, {
  channels: [],
});

/** Returns the channels, each with what its list shows of it, in the order they show in. */
export function useChannelOverviews(): ChannelOverview[] {
  return channelsStatus.useStatus((status) => status.channels);
}

/** Returns one channel with what its list shows of it; undefined when there is no such channel. */
export function useChannelOverview(channelId: string | null): ChannelOverview | undefined {
  return channelsStatus.useStatus((status) =>
    status.channels.find((overview) => overview.channel.id === channelId),
  );
}

/** Returns true once the channels have arrived from the main process. */
export const useHaveChannelsArrived = channelsStatus.useHasArrived;
