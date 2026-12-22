import type { ProgramRunResult } from "../../processes/run-program";
import { parseJsonText } from "./json-fields";
import { readListEntry, readListFacts, type ListFacts } from "./youtube-entries";
import type { EntryCollector } from "./youtube-entry-collecting";
import type { YoutubeList } from "./youtube-places";
import { createEntryLinesArguments, createListDescriptionArguments } from "./yt-dlp-arguments";
import {
  done,
  failed,
  failedToRead,
  runWithRecovery,
  type RunAttempt,
  type RunOutcome,
  type RunSubject,
} from "./yt-dlp-run-recovery";
import type { YtDlpRunner } from "./yt-dlp-runner";

/** What reading a list's entries one by one gave. */
interface EntriesReading<Collector> {
  /** The collector that took the entries. */
  collector: Collector;
  /** True when the list was read to its end (not only until the collector had enough, or to a limit). */
  hasReachedListEnd: boolean;
}

/** What a run that writes a list's entries as lines reads, and how it is made. */
interface EntryLinesRequest {
  list: YoutubeList;
  /** How many entries to read at most; null for no limit. */
  entryLimit: number | null;
  collector: EntryCollector;
  attempt: RunAttempt;
}

/** How a run that wrote a list's entries as lines ended. */
interface EntryLinesRun {
  /** Null for a run that was stopped because the collector had enough. */
  run: ProgramRunResult | null;
  readEntryCount: number;
}

/** Reads YouTube's lists (a channel's tabs, playlists) through yt-dlp. */
export class YoutubeListReader {
  constructor(private readonly runner: YtDlpRunner) {}

  /**
   * Reads what a list says of itself, with its entries.
   *
   * @param entryLimit How many entries to read, from the list's start; null for all of them.
   * @returns Null for a tab that the channel doesn't have.
   */
  describeList(
    list: YoutubeList,
    entryLimit: number | null,
    signal: AbortSignal,
  ): Promise<ListFacts | null> {
    return runWithRecovery(
      async (attempt) => {
        const run = await this.runner.run({
          runArguments: createListDescriptionArguments(list.address, entryLimit),
          signal,
          isSignedIn: attempt.isSignedIn,
        });
        if (run.exitCode !== 0) {
          return isOfMissingTab(failed(run)) ? done(null) : failed(run);
        }
        const listDescription = parseJsonText(run.standardOutput);
        return listDescription === undefined
          ? failedToRead()
          : done(readListFacts(listDescription));
      },
      toRunSubject(list),
      this.runner,
      signal,
    );
  }

  /**
   * Reads a list's entries from its start, one by one, until the collector has enough, the limit is
   * reached, or the list ends. A tab that the channel doesn't have reads as a list with no entries.
   *
   * @param entryLimit How many entries to read at most; null for no limit.
   * @param createCollector Makes the collector of one try.
   */
  readEntries<Collector extends EntryCollector>(
    list: YoutubeList,
    entryLimit: number | null,
    createCollector: () => Collector,
    signal: AbortSignal,
  ): Promise<EntriesReading<Collector>> {
    return runWithRecovery(
      (attempt) => this.tryReadingEntries(list, entryLimit, createCollector(), signal, attempt),
      toRunSubject(list),
      this.runner,
      signal,
    );
  }

  private async tryReadingEntries<Collector extends EntryCollector>(
    list: YoutubeList,
    entryLimit: number | null,
    collector: Collector,
    signal: AbortSignal,
    attempt: RunAttempt,
  ): Promise<RunOutcome<EntriesReading<Collector>>> {
    const { run, readEntryCount } = await this.runEntryLines(
      { list, entryLimit, collector, attempt },
      signal,
    );
    if (run === null) {
      return done({ collector, hasReachedListEnd: false });
    }
    if (run.exitCode === 0) {
      const wasLimitReached = entryLimit !== null && readEntryCount >= entryLimit;
      return done({ collector, hasReachedListEnd: !wasLimitReached });
    }
    // A run that failed after giving entries (e.g. on a later page of the list) still gave those
    if (readEntryCount > 0) {
      return done({ collector, hasReachedListEnd: false });
    }
    return isOfMissingTab(failed(run)) ? done({ collector, hasReachedListEnd: true }) : failed(run);
  }

  /** Runs yt-dlp so that it writes each entry as a line, and stops it once the collector has enough. */
  private async runEntryLines(
    { list, entryLimit, collector, attempt }: EntryLinesRequest,
    signal: AbortSignal,
  ): Promise<EntryLinesRun> {
    const enoughRead = new AbortController();
    let readEntryCount = 0;
    const takeLine = (line: string) => {
      // Lines that were on their way when yt-dlp was stopped are not taken
      const entry = enoughRead.signal.aborted ? undefined : parseJsonText(line);
      if (entry !== undefined) {
        readEntryCount += 1;
        if (collector.take(readListEntry(entry, list.entryForm))) {
          enoughRead.abort();
        }
      }
    };
    try {
      const run = await this.runner.run({
        runArguments: createEntryLinesArguments(list.address, entryLimit),
        signal: AbortSignal.any([signal, enoughRead.signal]),
        onStandardOutputLine: takeLine,
        isStandardOutputKept: false,
        isSignedIn: attempt.isSignedIn,
      });
      return { run, readEntryCount };
    } catch (error) {
      if (enoughRead.signal.aborted && !signal.aborted) {
        return { run: null, readEntryCount };
      }
      throw error;
    }
  }
}

function toRunSubject(list: YoutubeList): RunSubject {
  return { noun: list.noun, requestedAddress: list.address };
}

function isOfMissingTab(outcome: RunOutcome<never>): boolean {
  return !outcome.isDone && outcome.failure.cause === "missingTab";
}
