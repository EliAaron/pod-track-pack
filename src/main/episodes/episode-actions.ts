import { findChannelPictureUrl, getChannelTagName } from "@shared/channels/channel";
import type { EpisodeRef } from "@shared/episodes/channel-episode";
import type { ChannelEpisodeRow } from "@shared/episodes/channel-episode-list";
import type { RememberedEpisode, RememberedState } from "@shared/episodes/remembered-episode";
import type { ChannelStore } from "../stores/channel-store";
import type { DownloadRequest } from "../downloads/download-request";
import type { SoundDownloadRequest } from "../downloads/sound-download-request";
import type { EpisodeCatalog } from "./episode-catalog";
import type { RememberedEpisodeStore } from "../stores/remembered-episode-store";

/** What the actions work with. */
interface EpisodeActionsDependencies {
  channelStore: ChannelStore;
  episodeCatalog: EpisodeCatalog;
  rememberedEpisodeStore: RememberedEpisodeStore;
  downloadQueue: { add(requests: readonly DownloadRequest[]): void };
}

/** What the user does with episodes of the channels: downloading, hiding, and bringing back. */
export class EpisodeActions {
  constructor(private readonly dependencies: EpisodeActionsDependencies) {}

  /** Queues episodes for downloading, each from the first of the channel's sources that has it. */
  download(refs: readonly EpisodeRef[]): void {
    const soundRequests = refs.flatMap((ref) => this.createDownloadRequest(ref) ?? []);
    this.dependencies.downloadQueue.add(soundRequests.map((sound) => ({ kind: "sound", sound })));
  }

  /** Hides episodes for good. */
  hide(refs: readonly EpisodeRef[]): void {
    const rememberedAt = new Date().toISOString();
    this.dependencies.rememberedEpisodeStore.remember(
      this.findRows(refs).map((row) => describeRemembered(row, "hidden", rememberedAt)),
    );
  }

  /** Brings hidden episodes back. */
  unhide(refs: readonly EpisodeRef[]): void {
    this.dependencies.rememberedEpisodeStore.unhide(
      this.findRows(refs).flatMap((row) => [
        ...row.entries.map((entry) => entry.key),
        ...(row.rememberedKey === null ? [] : [row.rememberedKey]),
      ]),
    );
  }

  private findRows(refs: readonly EpisodeRef[]): ChannelEpisodeRow[] {
    return refs.flatMap((ref) => this.dependencies.episodeCatalog.findRow(ref) ?? []);
  }

  /** Makes the download request of an episode; undefined when it or its channel is gone. */
  private createDownloadRequest(ref: EpisodeRef): SoundDownloadRequest | undefined {
    const channel = this.dependencies.channelStore.findChannel(ref.channelId);
    const row = this.dependencies.episodeCatalog.findRow(ref);
    const takenEntry = row?.entries[0];
    if (!channel || !row || !takenEntry) {
      return undefined;
    }
    return {
      episodeKey: row.episode.key,
      channelId: channel.id,
      kindId: takenEntry.source.kindId,
      // The row's time, length, and page are the best known among the sources that have the episode
      episode: {
        ...takenEntry.episode,
        publishedAt: row.episode.publishedAt,
        isPublishedAtApproximate: row.episode.isPublishedAtApproximate,
        lengthSeconds: row.episode.lengthSeconds,
        pageUrl: row.episode.pageUrl,
      },
      albumName: getChannelTagName(channel),
      chosenLibraryIds: null,
      pictureUrl: findChannelPictureUrl(channel),
      ownFileTags: null,
    };
  }
}

function describeRemembered(
  row: ChannelEpisodeRow,
  state: RememberedState,
  rememberedAt: string,
): RememberedEpisode {
  const { episode } = row;
  return {
    key: episode.key,
    state,
    channelId: episode.channelId,
    title: episode.title,
    publishedAt: episode.publishedAt,
    isPublishedAtApproximate: episode.isPublishedAtApproximate,
    lengthSeconds: episode.lengthSeconds,
    rememberedAt,
  };
}
