import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join, parse } from "node:path";
import type {
  HelperProgramId,
  HelperProgramsStatus,
  HelperProgramStatus,
} from "@shared/helper-programs/helper-programs";
import { Listeners } from "../events/listeners";
import {
  describeFailure,
  isStoppedOnRequest,
  PlainFailure,
  StoppedOnRequest,
} from "../failures/plain-failure";
import { ffmpegProgram } from "./ffmpeg-program";
import type { HelperProgramDefinition } from "./helper-program-definition";
import type { HelperProgramProvider } from "./helper-program-provider";
import { UpdateCheckRecord } from "./update-check-record";
import { ytDlpProgram } from "./yt-dlp-program";

/** Every helper program, in the order Settings lists them. */
const HELPER_PROGRAM_DEFINITIONS: readonly HelperProgramDefinition[] = [
  ffmpegProgram,
  ytDlpProgram,
];

/** The file, in the programs folder, of the times the programs were looked up for newer versions. */
const UPDATE_CHECKS_FILE_NAME = "update-checks.json";

/** In its name: what marks a program file still being fetched (it gets its real name once complete). */
const FETCHING_FILE_MARK = ".fetching";

/** In its name: what marks a program file set aside by its replacement (removed once nothing runs it). */
const REPLACED_FILE_MARK = ".replaced-";

/** One helper program as the app holds it. */
interface ProgramEntry {
  definition: HelperProgramDefinition;
  status: HelperProgramStatus;
  /** The fetch in progress, shared by everything that waits for the program; null while none runs. */
  pendingFetch: Promise<void> | null;
}

/** Options of `HelperPrograms`. */
interface HelperProgramsOptions {
  /** The folder the programs are kept in (inside the app's data folder); created when first needed. */
  programsFolderPath: string;
}

/**
 * The helper programs (ffmpeg, yt-dlp): fetched into the app's own folder when first needed, replaced by
 * a newer version where the program has them, and shown with their versions to the pages that follow the
 * status.
 */
export class HelperPrograms implements HelperProgramProvider {
  private readonly programsFolderPath: string;
  private readonly updateCheckRecord: UpdateCheckRecord;
  private readonly entries: ReadonlyMap<HelperProgramId, ProgramEntry>;
  private readonly statusListeners = new Listeners<HelperProgramsStatus>();

  constructor(options: HelperProgramsOptions) {
    this.programsFolderPath = options.programsFolderPath;
    this.updateCheckRecord = new UpdateCheckRecord(
      join(this.programsFolderPath, UPDATE_CHECKS_FILE_NAME),
    );
    this.entries = new Map(
      HELPER_PROGRAM_DEFINITIONS.map((definition) => [definition.id, createEntry(definition)]),
    );
    removeLeftoverFiles(this.programsFolderPath);
    this.adoptPresentPrograms();
  }

  /** Returns every program's status, in the order Settings lists them. */
  getStatus(): HelperProgramsStatus {
    return [...this.entries.values()].map((entry) => entry.status);
  }

  /** Calls the listener with every program's status whenever one changes. */
  readonly subscribeToStatus = this.statusListeners.subscribe;

  async getProgramPath(programId: HelperProgramId, signal?: AbortSignal): Promise<string> {
    const entry = this.getEntry(programId);
    const programPath = this.getProgramFilePath(entry);
    if (!existsSync(programPath)) {
      await waitUnlessStopped(this.fetchProgram(entry), signal);
    }
    return programPath;
  }

  async updateIfNewer(programId: HelperProgramId, signal?: AbortSignal): Promise<boolean> {
    const entry = this.getEntry(programId);
    try {
      return await this.replaceIfNewerIsOut(entry, signal);
    } catch (error) {
      if (isStoppedOnRequest(error)) {
        throw error;
      }
      logFailedUpdateCheck(entry.definition.name, error);
      return false;
    }
  }

  /**
   * Looks for a newer version of the programs that have them, at most once a day, and replaces those
   * that are outdated. For the start of the app, in the background: it never fails (a look that failed
   * is made again at the next start).
   */
  async updateOutdatedPrograms(): Promise<void> {
    for (const entry of this.entries.values()) {
      const { id, name } = entry.definition;
      if (!entry.definition.isNewerVersionOut || !this.updateCheckRecord.isCheckDue(id)) {
        continue;
      }
      try {
        await this.replaceIfNewerIsOut(entry);
        this.updateCheckRecord.noteChecked(id);
      } catch (error) {
        logFailedUpdateCheck(name, error);
      }
    }
  }

  /** Marks the programs already in the folder as ready, and reads their versions in the background. */
  private adoptPresentPrograms(): void {
    for (const entry of this.entries.values()) {
      if (existsSync(this.getProgramFilePath(entry))) {
        entry.status = { ...entry.status, state: "ready" };
        void this.readPresentVersion(entry);
      }
    }
  }

  /** Reads the version of a program in the folder. One that can't be run is removed, to be fetched again. */
  private async readPresentVersion(entry: ProgramEntry): Promise<void> {
    const programPath = this.getProgramFilePath(entry);
    try {
      const version = await entry.definition.readVersion(programPath);
      if (entry.pendingFetch === null) {
        this.changeStatus(entry, { version });
      }
    } catch (error) {
      console.error(
        `${entry.definition.name} couldn't be run; it is fetched again when next needed.`,
        error,
      );
      if (entry.pendingFetch === null) {
        removeFileQuietly(programPath);
        // A file that is in use right now stays, and so does the program's readiness
        this.changeStatus(entry, {
          state: existsSync(programPath) ? "ready" : "missing",
          version: null,
        });
      }
    }
  }

  /**
   * Fetches a program's newest version when a newer one than the app's is out, and returns whether it
   * did. Fails when it can't tell, or can't fetch it.
   */
  private async replaceIfNewerIsOut(entry: ProgramEntry, signal?: AbortSignal): Promise<boolean> {
    const programPath = this.getProgramFilePath(entry);
    if (!entry.definition.isNewerVersionOut || !existsSync(programPath)) {
      return false;
    }
    if (!(await entry.definition.isNewerVersionOut(programPath, signal))) {
      return false;
    }
    await waitUnlessStopped(this.fetchProgram(entry), signal);
    return true;
  }

  /** Fetches a program, or joins the fetch of it that is already running. */
  private fetchProgram(entry: ProgramEntry): Promise<void> {
    entry.pendingFetch ??= this.fetchAndPutInPlace(entry).finally(() => {
      entry.pendingFetch = null;
    });
    return entry.pendingFetch;
  }

  /**
   * Fetches a program under a temporary name, runs it once to see that it works, and gives it its real
   * name (taking the place of an older version). Fails with a `PlainFailure` that names the program.
   */
  private async fetchAndPutInPlace(entry: ProgramEntry): Promise<void> {
    const { definition } = entry;
    const programPath = this.getProgramFilePath(entry);
    const fetchingFilePath = markFileName(programPath, FETCHING_FILE_MARK);
    this.changeStatus(entry, { state: "fetching", fetchedFraction: null, failureReason: null });
    try {
      mkdirSync(this.programsFolderPath, { recursive: true });
      await definition.fetchInto(fetchingFilePath, {
        reportFetchedFraction: (fetchedFraction) =>
          this.noteFetchedFraction(entry, fetchedFraction),
      });
      const version = await definition.readVersion(fetchingFilePath);
      replaceProgramFile(fetchingFilePath, programPath);
      this.changeStatus(entry, { state: "ready", version, fetchedFraction: null });
    } catch (error) {
      removeFileQuietly(fetchingFilePath);
      this.noteFetchFailure(entry, error);
      throw new PlainFailure(`${definition.name} couldn't be fetched: ${describeFailure(error)}`, {
        cause: error,
      });
    }
  }

  /** Shows how far a fetch is, in whole percents (so the many small steps don't each reach the pages). */
  private noteFetchedFraction(entry: ProgramEntry, fetchedFraction: number | null): void {
    const shownFraction = fetchedFraction === null ? null : Math.floor(fetchedFraction * 100) / 100;
    if (shownFraction !== entry.status.fetchedFraction) {
      this.changeStatus(entry, { fetchedFraction: shownFraction });
    }
  }

  /** After a failed fetch: an older version still in place stays in use; without one the program failed. */
  private noteFetchFailure(entry: ProgramEntry, error: unknown): void {
    this.changeStatus(
      entry,
      existsSync(this.getProgramFilePath(entry))
        ? { state: "ready", fetchedFraction: null }
        : { state: "failed", fetchedFraction: null, failureReason: describeFailure(error) },
    );
  }

  private changeStatus(entry: ProgramEntry, changes: Partial<HelperProgramStatus>): void {
    entry.status = { ...entry.status, ...changes };
    this.statusListeners.notify(this.getStatus());
  }

  private getEntry(programId: HelperProgramId): ProgramEntry {
    const entry = this.entries.get(programId);
    if (!entry) {
      throw new Error(`Unknown helper program "${programId}".`);
    }
    return entry;
  }

  private getProgramFilePath(entry: ProgramEntry): string {
    return join(this.programsFolderPath, entry.definition.fileName);
  }
}

function createEntry(definition: HelperProgramDefinition): ProgramEntry {
  return {
    definition,
    status: {
      id: definition.id,
      name: definition.name,
      purpose: definition.purpose,
      state: "missing",
      version: null,
      fetchedFraction: null,
      failureReason: null,
    },
    pendingFetch: null,
  };
}

/** Logs why a look for a newer version failed: a plain reason in one line, anything else in full. */
function logFailedUpdateCheck(programName: string, error: unknown): void {
  if (error instanceof PlainFailure) {
    console.warn(`Looking for a newer ${programName} failed: ${error.message}`);
  } else {
    console.error(`Looking for a newer ${programName} failed.`, error);
  }
}

/** Returns a file's path with a mark before its extension, e.g. "ffmpeg.fetching.exe". */
function markFileName(filePath: string, mark: string): string {
  const { dir, name, ext } = parse(filePath);
  return join(dir, `${name}${mark}${ext}`);
}

/**
 * Gives a fetched program file its real name. An older version is renamed out of the way first, which
 * Windows allows also while that version runs (it can't be overwritten or removed meanwhile); it is
 * removed now if nothing runs it, otherwise at a later start.
 */
function replaceProgramFile(fetchedFilePath: string, programPath: string): void {
  if (!existsSync(programPath)) {
    renameSync(fetchedFilePath, programPath);
    return;
  }
  const replacedFilePath = markFileName(programPath, `${REPLACED_FILE_MARK}${Date.now()}`);
  renameSync(programPath, replacedFilePath);
  try {
    renameSync(fetchedFilePath, programPath);
  } catch (error) {
    // The older version goes back to its place, so the app is never left without the program
    renameSync(replacedFilePath, programPath);
    throw error;
  }
  removeFileQuietly(replacedFilePath);
}

/** Removes what earlier runs left in the programs folder: unfinished fetches and replaced versions. */
function removeLeftoverFiles(programsFolderPath: string): void {
  if (!existsSync(programsFolderPath)) {
    return;
  }
  for (const fileName of readdirSync(programsFolderPath)) {
    if (fileName.includes(FETCHING_FILE_MARK) || fileName.includes(REPLACED_FILE_MARK)) {
      removeFileQuietly(join(programsFolderPath, fileName));
    }
  }
}

/** Removes a file if it can be removed now; one still in use stays for a later try. */
function removeFileQuietly(filePath: string): void {
  try {
    rmSync(filePath, { force: true });
  } catch {
    // Still in use (a program that runs): removed at a later start
  }
}

/**
 * Waits for shared work on behalf of one caller: when the caller's signal stops it, the caller's wait
 * fails with `StoppedOnRequest` while the work itself goes on for the others.
 */
function waitUnlessStopped<TResult>(
  work: Promise<TResult>,
  signal: AbortSignal | undefined,
): Promise<TResult> {
  if (!signal) {
    return work;
  }
  return new Promise<TResult>((resolve, reject) => {
    const stopWaiting = () => reject(new StoppedOnRequest());
    if (signal.aborted) {
      stopWaiting();
    } else {
      signal.addEventListener("abort", stopWaiting, { once: true });
    }
    // The work's own end is always taken here, also after the caller stopped waiting, so a failure of
    // work that nobody waits for anymore is not left unhandled
    void work.then(resolve, reject).finally(() => signal.removeEventListener("abort", stopWaiting));
  });
}
