import type { Channel, Source } from "@shared/channels/channel";
import { runLimited } from "../async/run-limited";
import type { ChannelStore } from "../stores/channel-store";
import type { SourceListStore } from "../stores/source-list-store";
import { Listeners } from "../events/listeners";
import { describeFailure, isStoppedOnRequest, PlainFailure } from "../failures/plain-failure";
import type { SourceKindLookup } from "../sources/source-kind";

/** How many sources are asked at the same time. */
const CONCURRENT_SOURCE_COUNT = 3;

/** A source to ask, with the channel it belongs to. */
interface SourceToCheck {
  channelId: string;
  source: Source;
}

/** What the checker works with. */
interface SourceCheckerDependencies {
  channelStore: ChannelStore;
  sourceListStore: SourceListStore;
  sourceKinds: SourceKindLookup;
}

/**
 * Asks the sources for their episodes, a few at a time, and takes the answers into the sources' lists. A
 * source that can't be reached gets the reason noted with its list; the others go on.
 */
export class SourceChecker {
  private readonly sourceIdsBeingChecked = new Set<string>();
  private readonly stopController = new AbortController();
  private readonly changeListeners = new Listeners();
  private readonly finishedCheckListeners = new Listeners();

  constructor(private readonly dependencies: SourceCheckerDependencies) {}

  /** Calls the listener whenever a source starts or stops being checked. */
  readonly subscribe = this.changeListeners.subscribe;

  /** Calls the listener each time a check of every source has finished. */
  readonly subscribeToFinishedChecks = this.finishedCheckListeners.subscribe;

  isChecking(): boolean {
    return this.sourceIdsBeingChecked.size > 0;
  }

  isBeingChecked(sourceId: string): boolean {
    return this.sourceIdsBeingChecked.has(sourceId);
  }

  /** Asks every source of every channel for its latest episodes. */
  async checkAll(): Promise<void> {
    await this.askSources(this.dependencies.channelStore.getChannels(), "latest");
    this.finishedCheckListeners.notify();
  }

  /** Asks one channel's sources for their latest episodes. */
  async checkChannel(channelId: string): Promise<void> {
    await this.askSources(this.findChannels(channelId), "latest");
  }

  /** Asks one channel's sources that have older episodes for the next ones. */
  async loadOlder(channelId: string): Promise<void> {
    await this.askSources(this.findChannels(channelId), "older");
  }

  /** Gives up every check in progress (when the app quits). */
  stop(): void {
    this.stopController.abort();
  }

  private findChannels(channelId: string): readonly Channel[] {
    const channel = this.dependencies.channelStore.findChannel(channelId);
    return channel ? [channel] : [];
  }

  private async askSources(channels: readonly Channel[], range: "latest" | "older"): Promise<void> {
    const sourcesToCheck: SourceToCheck[] = channels.flatMap((channel) =>
      channel.sources
        .filter((source) => this.isWorthAsking(source, range))
        .map((source) => ({ channelId: channel.id, source })),
    );
    for (const { source } of sourcesToCheck) {
      this.sourceIdsBeingChecked.add(source.id);
    }
    this.changeListeners.notify();
    await runLimited(sourcesToCheck, CONCURRENT_SOURCE_COUNT, (sourceToCheck) =>
      this.askSource(sourceToCheck, range),
    );
  }

  /** A source already being asked is not asked again; older ones are asked for only where there are. */
  private isWorthAsking(source: Source, range: "latest" | "older"): boolean {
    if (this.sourceIdsBeingChecked.has(source.id)) {
      return false;
    }
    return (
      range === "latest" ||
      (this.dependencies.sourceListStore.getList(source.id)?.hasOlder ?? false)
    );
  }

  private async askSource(
    { channelId, source }: SourceToCheck,
    range: "latest" | "older",
  ): Promise<void> {
    const { sourceListStore, sourceKinds } = this.dependencies;
    try {
      const knownList = sourceListStore.getList(source.id);
      const listing = await sourceKinds.get(source.kindId).listEpisodes({
        source,
        range,
        knownEpisodes: new Map(knownList?.episodes.map((episode) => [episode.id, episode])),
        listState: knownList?.listState ?? {},
        signal: this.stopController.signal,
      });
      if (listing.locator) {
        this.rememberNewLocator(channelId, source.id, listing.locator);
      }
      sourceListStore.applyListing(source.id, listing, range, new Date());
    } catch (error) {
      if (!isStoppedOnRequest(error)) {
        if (!(error instanceof PlainFailure)) {
          console.error(`Listing the source "${source.name}" failed.`, error);
        }
        sourceListStore.noteFailure(source.id, describeFailure(error));
      }
    } finally {
      this.sourceIdsBeingChecked.delete(source.id);
      this.changeListeners.notify();
    }
  }

  /** Keeps the new place a source's kind found for it (e.g. a show's feed that moved). */
  private rememberNewLocator(
    channelId: string,
    sourceId: string,
    locator: Record<string, string>,
  ): void {
    const { channelStore } = this.dependencies;
    const channel = channelStore.findChannel(channelId);
    if (channel) {
      channelStore.saveChannel({
        ...channel,
        sources: channel.sources.map((source) =>
          source.id === sourceId ? { ...source, locator } : source,
        ),
      });
    }
  }
}
