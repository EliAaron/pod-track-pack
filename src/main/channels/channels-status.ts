import type { Channel } from "@shared/channels/channel";
import type { ChannelsStatus, SourceCheckState } from "@shared/channels/channels-ipc";
import type { SourceChecker } from "../checking/source-checker";
import type { EpisodeCatalog } from "../episodes/episode-catalog";
import type { SourceListStore } from "../stores/source-list-store";
import { DerivedStatus } from "../status/derived-status";
import type { ChannelStore } from "../stores/channel-store";

/** What the channels' status is worked out from. */
interface ChannelsStatusDependencies {
  channelStore: ChannelStore;
  episodeCatalog: EpisodeCatalog;
  sourceListStore: SourceListStore;
  sourceChecker: SourceChecker;
}

/**
 * Creates the status the Channels screen follows: the channels, each with its number of new episodes and
 * how its sources' lists stand.
 */
export function createChannelsStatus(
  dependencies: ChannelsStatusDependencies,
): DerivedStatus<ChannelsStatus> {
  const { channelStore, episodeCatalog, sourceChecker } = dependencies;
  return new DerivedStatus(
    () => ({
      channels: channelStore.getChannels().map((channel) => ({
        channel,
        newEpisodeCount: episodeCatalog
          .getRows(channel.id)
          .filter((row) => row.episode.mark === "new").length,
        sourceStates: describeSourceStates(channel, dependencies),
      })),
    }),
    // The catalog also announces the changes of the channels and of the sources' lists
    [episodeCatalog.subscribe, sourceChecker.subscribe],
  );
}

function describeSourceStates(
  channel: Channel,
  { sourceListStore, sourceChecker }: ChannelsStatusDependencies,
): Record<string, SourceCheckState> {
  return Object.fromEntries(
    channel.sources.map((source) => {
      const list = sourceListStore.getList(source.id);
      return [
        source.id,
        {
          checkedAt: list?.checkedAt ?? null,
          failureReason: list?.failureReason ?? null,
          isBeingChecked: sourceChecker.isBeingChecked(source.id),
        },
      ];
    }),
  );
}
