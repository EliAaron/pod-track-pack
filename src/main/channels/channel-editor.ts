import type { Channel } from "@shared/channels/channel";
import type { SourceChecker } from "../checking/source-checker";
import type { SourceListStore } from "../stores/source-list-store";
import type { ChannelStore } from "../stores/channel-store";
import type { SourcePreviews } from "./source-previews";

/** What the editor works with. */
interface ChannelEditorDependencies {
  channelStore: ChannelStore;
  sourceListStore: SourceListStore;
  sourcePreviews: SourcePreviews;
  sourceChecker: SourceChecker;
}

/**
 * Carries out the user's changes to the channels, with what follows from them: a newly added source gets
 * its first list, and the lists of removed sources are cleared away.
 */
export class ChannelEditor {
  constructor(private readonly dependencies: ChannelEditorDependencies) {}

  /** Adds a channel, or replaces the one with the same id. */
  saveChannel(channel: Channel): void {
    const { channelStore, sourceListStore, sourcePreviews, sourceChecker } = this.dependencies;
    channelStore.saveChannel(channel);
    sourcePreviews.adoptPreviewedLists(channel);
    this.clearListsOfRemovedSources();
    const hasUnlistedSource = channel.sources.some((source) => !sourceListStore.getList(source.id));
    if (hasUnlistedSource) {
      void sourceChecker.checkChannel(channel.id);
    }
  }

  /** Removes a channel; what was downloaded from it stays remembered. */
  removeChannel(channelId: string): void {
    this.dependencies.channelStore.removeChannel(channelId);
    this.clearListsOfRemovedSources();
  }

  private clearListsOfRemovedSources(): void {
    const { channelStore, sourceListStore } = this.dependencies;
    sourceListStore.removeListsExcept(
      new Set(
        channelStore.getChannels().flatMap((channel) => channel.sources.map((source) => source.id)),
      ),
    );
  }
}
