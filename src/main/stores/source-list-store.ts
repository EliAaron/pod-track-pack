import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { sourceEpisodeSchema, type SourceEpisode } from "@shared/episodes/episode";
import { listOfValid, recordOfValid } from "@shared/settings/setting-schemas";
import { Listeners } from "../events/listeners";
import type { EpisodeListing } from "../sources/source-kind";
import { JsonFileSaver } from "../storage/json-file-saver";
import { readJsonFile } from "../storage/json-file";
import { mergeListing } from "./source-list-merging";

/** The list a source last gave, as the app keeps it. */
interface SourceList {
  /** The source's episodes, latest first. */
  episodes: SourceEpisode[];
  /** True when the source has older episodes than these, to be had on request. */
  hasOlder: boolean;
  /** What the source's kind wants back on the next request. */
  listState: Record<string, string>;
  /** When the source last answered (ISO time); null when it never did. */
  checkedAt: string | null;
  /** Why the last try to list it failed, in plain words; null when it didn't. */
  failureReason: string | null;
}

const sourceListSchema: z.ZodType<SourceList, unknown> = z.object({
  episodes: listOfValid(sourceEpisodeSchema).catch([]),
  hasOlder: z.boolean().catch(false),
  listState: recordOfValid(z.string()).catch({}),
  checkedAt: z.string().nullable().catch(null),
  failureReason: z.string().nullable().catch(null),
});

/** What a source's id (also its list file's name) may consist of. */
const SOURCE_ID_PATTERN = /^[\w-]+$/;

const LIST_FILE_EXTENSION = ".json";

/**
 * The lists the sources last gave, so the screens show at once: one JSON file per source in a folder,
 * read when first needed and kept in memory, saved on every change, and announced to whoever listens.
 */
export class SourceListStore {
  private readonly listsBySourceId = new Map<string, SourceList | undefined>();
  private readonly changeListeners = new Listeners<string>();

  constructor(private readonly folderPath: string) {}

  /** Calls the listener with a source's id after every change of its list. */
  readonly subscribe = this.changeListeners.subscribe;

  /** Returns a source's list, or undefined when the source was never listed. */
  getList(sourceId: string): SourceList | undefined {
    if (!this.listsBySourceId.has(sourceId)) {
      this.listsBySourceId.set(sourceId, this.readList(sourceId));
    }
    return this.listsBySourceId.get(sourceId);
  }

  /** Takes in what a request to a source listed (see `mergeListing`), as answered at the given time. */
  applyListing(
    sourceId: string,
    listing: EpisodeListing,
    range: "latest" | "older",
    answeredAt: Date,
  ): void {
    const known = this.getList(sourceId);
    const answeredAtText = answeredAt.toISOString();
    this.replaceList(sourceId, {
      episodes: mergeListing(known?.episodes ?? null, listing, range, answeredAtText),
      hasOlder: listing.hasOlder,
      listState: listing.listState,
      checkedAt: answeredAtText,
      failureReason: null,
    });
  }

  /** Notes that a try to list a source failed; its list stays as it was. */
  noteFailure(sourceId: string, failureReason: string): void {
    const known = this.getList(sourceId);
    this.replaceList(sourceId, {
      episodes: known?.episodes ?? [],
      hasOlder: known?.hasOlder ?? false,
      listState: known?.listState ?? {},
      checkedAt: known?.checkedAt ?? null,
      failureReason,
    });
  }

  /** Removes the lists of every source but the given ones (those of removed sources and channels). */
  removeListsExcept(keptSourceIds: ReadonlySet<string>): void {
    if (!existsSync(this.folderPath)) {
      return;
    }
    for (const fileName of readdirSync(this.folderPath)) {
      const sourceId = fileName.endsWith(LIST_FILE_EXTENSION)
        ? fileName.slice(0, -LIST_FILE_EXTENSION.length)
        : null;
      if (sourceId !== null && !keptSourceIds.has(sourceId)) {
        rmSync(join(this.folderPath, fileName), { force: true });
        this.listsBySourceId.delete(sourceId);
      }
    }
  }

  private replaceList(sourceId: string, list: SourceList): void {
    this.listsBySourceId.set(sourceId, list);
    new JsonFileSaver(this.getFilePath(sourceId), "A source's list").save(list);
    this.changeListeners.notify(sourceId);
  }

  private readList(sourceId: string): SourceList | undefined {
    try {
      const fileContent = readJsonFile(this.getFilePath(sourceId));
      return fileContent === undefined ? undefined : sourceListSchema.parse(fileContent);
    } catch (error) {
      // The list is only a copy of what the source gives: the next check makes it again
      console.error(`The list of source ${sourceId} could not be read.`, error);
      return undefined;
    }
  }

  private getFilePath(sourceId: string): string {
    if (!SOURCE_ID_PATTERN.test(sourceId)) {
      throw new Error(`"${sourceId}" is not a source's id.`);
    }
    return join(this.folderPath, `${sourceId}${LIST_FILE_EXTENSION}`);
  }
}
