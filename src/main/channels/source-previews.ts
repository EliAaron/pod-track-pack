import { randomUUID } from "node:crypto";
import { createOpenTitleFilter, type Channel } from "@shared/channels/channel";
import type { SourcePreview } from "@shared/channels/channels-ipc";
import type { SourceListStore } from "../stores/source-list-store";
import { PlainFailure } from "../failures/plain-failure";
import type { EpisodeListing, SourceKindLookup } from "../sources/source-kind";

/** How many previewed sources' first lists are kept for the case that they are added. */
const KEPT_PREVIEW_COUNT = 20;

const UNKNOWN_LINK_REASON =
  "This link is not recognized. Paste the address of a YouTube channel or playlist, " +
  "of a show on Apple Podcasts or Podcast Addict, or of a podcast feed.";

/**
 * Finds the sources that pasted links lead to, for showing before they are added, and keeps each one's
 * first list so that adding it doesn't ask the source again.
 */
export class SourcePreviews {
  /** The first lists of the latest previewed sources, by the id the preview gave the source. */
  private readonly listingsBySourceId = new Map<string, EpisodeListing>();
  private readonly stopController = new AbortController();

  constructor(
    private readonly sourceKinds: SourceKindLookup,
    private readonly sourceListStore: SourceListStore,
  ) {}

  /** Finds the source a link leads to. Fails with a plain reason when it can't. */
  async preview(link: string): Promise<SourcePreview> {
    const recognizedLink = this.sourceKinds.recognize(link.trim());
    if (!recognizedLink) {
      throw new PlainFailure(UNKNOWN_LINK_REASON);
    }
    const description = await this.sourceKinds
      .get(recognizedLink.kindId)
      .describe(recognizedLink, this.stopController.signal);
    const sourceId = randomUUID();
    this.keepListing(sourceId, description.listing);
    return {
      source: {
        id: sourceId,
        kindId: description.kindId,
        link: description.link,
        name: description.name,
        pictureUrl: description.pictureUrl,
        locator: description.locator,
        titleFilter: createOpenTitleFilter(),
        minimumLengthMinutes: null,
        maximumLengthMinutes: null,
        options: {},
      },
      episodes: description.listing.episodes,
      linkedEpisodeId: description.linkedEpisodeId,
    };
  }

  /** Gives the sources of a saved channel that came from a preview their first lists. */
  adoptPreviewedLists(channel: Channel): void {
    for (const source of channel.sources) {
      const listing = this.listingsBySourceId.get(source.id);
      if (listing && !this.sourceListStore.getList(source.id)) {
        this.sourceListStore.applyListing(source.id, listing, "latest", new Date());
      }
      this.listingsBySourceId.delete(source.id);
    }
  }

  /** Gives up the previews in progress (when the app quits). */
  stop(): void {
    this.stopController.abort();
  }

  private keepListing(sourceId: string, listing: EpisodeListing): void {
    this.listingsBySourceId.set(sourceId, listing);
    const [oldestSourceId] = this.listingsBySourceId.keys();
    if (this.listingsBySourceId.size > KEPT_PREVIEW_COUNT && oldestSourceId !== undefined) {
      this.listingsBySourceId.delete(oldestSourceId);
    }
  }
}
