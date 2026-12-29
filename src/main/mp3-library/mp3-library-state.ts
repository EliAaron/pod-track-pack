import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { PlainFailure } from "../failures/plain-failure";

/** What is said when a request has to wait for the work a library is busy with. */
const BUSY_REASONS = {
  sending: "Sending is in progress. Try again once it is done.",
  organizing: "Organizing is in progress. Try again once it is done.",
  transferring: "Copying between libraries is in progress. Try again once it is done.",
} as const;

/** The work an MP3 library can be busy with: one waits for the other. */
type LibraryWork = keyof typeof BUSY_REASONS;

/**
 * What the parts of an MP3 library share: its status as the pages show it, and the work the library is busy
 * with, one at a time.
 */
export class Mp3LibraryState {
  private currentWork: LibraryWork | null = null;
  /** Stops the work the library is busy with, or was last busy with. */
  private workStop = new AbortController();

  /** @param onStatusChanged Called whenever the status changed. */
  constructor(
    private currentStatus: Mp3LibraryStatus,
    private readonly onStatusChanged: () => void,
  ) {}

  get status(): Mp3LibraryStatus {
    return this.currentStatus;
  }

  /** True while the library is connected, as last read. */
  get isConnected(): boolean {
    return this.currentStatus.presence === "connected";
  }

  /** What the library is busy with; null while with nothing. */
  get work(): LibraryWork | null {
    return this.currentWork;
  }

  /** The `contentRevision` to show once what is in the library has changed, or may have. */
  get nextContentRevision(): number {
    return this.currentStatus.contentRevision + 1;
  }

  /** Changes parts of the status and tells of it, unless nothing is different. */
  changeStatus(changes: Partial<Mp3LibraryStatus>): void {
    const changedStatus = { ...this.currentStatus, ...changes };
    if (JSON.stringify(changedStatus) !== JSON.stringify(this.currentStatus)) {
      this.currentStatus = changedStatus;
      this.onStatusChanged();
    }
  }

  /** Fails plainly while the library isn't connected, as far as is known. */
  requireConnected(): void {
    if (!this.isConnected) {
      const { absenceReason } = this.currentStatus;
      throw new PlainFailure(
        absenceReason === null ? "MP3 library not connected." : `${absenceReason}.`,
      );
    }
  }

  /** Fails plainly while the library is busy. */
  requireIdle(): void {
    if (this.currentWork !== null) {
      throw new PlainFailure(BUSY_REASONS[this.currentWork]);
    }
  }

  /** Fails plainly while the library is busy with one of the named works. */
  requireNotBusyWith(...works: LibraryWork[]): void {
    if (this.currentWork !== null && works.includes(this.currentWork)) {
      throw new PlainFailure(BUSY_REASONS[this.currentWork]);
    }
  }

  /**
   * Makes the library busy with a work, until `endWork`. Fails plainly while it is busy already.
   *
   * @returns The signal that fires when the user stops this work (see `stopWork`).
   */
  startWork(work: LibraryWork): AbortSignal {
    this.requireIdle();
    this.currentWork = work;
    this.workStop = new AbortController();
    return this.workStop.signal;
  }

  /** Asks the work the library is busy with to stop; it ends as soon as it can. Nothing while it isn't busy. */
  stopWork(): void {
    if (this.currentWork !== null) {
      this.workStop.abort();
    }
  }

  endWork(): void {
    this.currentWork = null;
  }
}
