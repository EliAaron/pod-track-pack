import type { Channel } from "@shared/channels/channel";
import type { SourceFailure, WhatsNewStatus } from "@shared/episodes/episodes-ipc";
import type { ChannelStore } from "../stores/channel-store";
import type { SourceChecker } from "../checking/source-checker";
import { DerivedStatus } from "../status/derived-status";
import type { EpisodeCatalog } from "./episode-catalog";
import type { SourceListStore } from "../stores/source-list-store";

/** What the What's new status is worked out from. */
interface WhatsNewStatusDependencies {
  channelStore: ChannelStore;
  episodeCatalog: EpisodeCatalog;
  sourceListStore: SourceListStore;
  sourceChecker: SourceChecker;
}

/**
 * Creates the status the What's new screen follows: every channel's new episodes, when the sources last
 * answered, and the sources that couldn't be reached.
 */
export function createWhatsNewStatus(
  dependencies: WhatsNewStatusDependencies,
): DerivedStatus<WhatsNewStatus> {
  const { channelStore, episodeCatalog, sourceChecker } = dependencies;
  return new DerivedStatus(() => {
    const channels = channelStore.getChannels();
    return {
      isChecking: sourceChecker.isChecking(),
      lastCheckedAt: findLastCheckedAt(channels, dependencies),
      groups: channels
        .map((channel) => ({
          channelId: channel.id,
          episodes: episodeCatalog
            .getRows(channel.id)
            .filter((row) => row.episode.mark === "new")
            .map((row) => row.episode),
        }))
        .filter((group) => group.episodes.length > 0),
      failures: channels.flatMap((channel) => listSourceFailures(channel, dependencies)),
    };
  }, [episodeCatalog.subscribe, sourceChecker.subscribe]);
}

/** Returns the latest time any source answered; null when none ever did. */
function findLastCheckedAt(
  channels: readonly Channel[],
  { sourceListStore }: WhatsNewStatusDependencies,
): string | null {
  const checkedTimes = channels.flatMap((channel) =>
    channel.sources.flatMap((source) => sourceListStore.getList(source.id)?.checkedAt ?? []),
  );
  // ISO times of one form order as texts
  return checkedTimes.reduce<string | null>(
    (latest, checkedAt) => (latest === null || checkedAt > latest ? checkedAt : latest),
    null,
  );
}

function listSourceFailures(
  channel: Channel,
  { sourceListStore }: WhatsNewStatusDependencies,
): SourceFailure[] {
  return channel.sources.flatMap((source) => {
    const reason = sourceListStore.getList(source.id)?.failureReason;
    return reason
      ? [
          {
            channelId: channel.id,
            channelName: channel.name,
            sourceId: source.id,
            sourceName: source.name,
            reason,
          },
        ]
      : [];
  });
}
