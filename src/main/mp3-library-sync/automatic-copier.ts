import { isolateDirection } from "@shared/text/text-direction";
import type { Mp3Libraries } from "../mp3-library/mp3-libraries";
import type { Mp3Library } from "../mp3-library/mp3-library";
import type { AlbumFile } from "./copy-plan";
import type { LibraryTransfers } from "./library-transfers";

/** How long after a library was looked at for new files it is again, while both libraries stay connected. */
const NEXT_LOOK_MILLISECONDS = 60 * 60 * 1000;

/** The same when one of them couldn't be read: that usually passes soon. */
const NEXT_TRY_MILLISECONDS = 5 * 60 * 1000;

/** How often it is seen whether a library is to be looked at again. */
const CHECK_INTERVAL_MILLISECONDS = 60 * 1000;

/** What is added to what a copying couldn't do, once the user stopped one that began by itself. */
const HELD_COPYING_NOTE = "Copy automatically is paused until a manual copy or a reconnect.";

/** An MP3 library whose new files are copied to another one, while both are connected. */
interface CopyingPair {
  source: Mp3Library;
  target: Mp3Library;
  /** When the source is looked at next for new files. */
  nextLookAtMilliseconds: number;
  /** Set while the new files wait, as they don't all fit; null otherwise. */
  shortage: RoomShortage | null;
  /**
   * True from when the user stopped a copying that began by itself until they copy between the two by hand,
   * or one of them is connected anew: nothing is copied by itself meanwhile.
   */
  isHeld: boolean;
}

/** New files that take more than the free space of the library they are to be copied to. */
interface RoomShortage {
  neededBytes: number;
  /** What the pages of both libraries say about it. */
  reason: string;
}

/**
 * Copies the new files of the MP3 libraries that are set to it to another one by themselves ("Copy
 * automatically"): once both are connected, and every hour from then on. It does what a Sync without
 * deletions does, but only when all the new files fit; otherwise the libraries' pages say so. A copying that
 * the user stopped isn't begun again by itself (see `CopyingPair.isHeld`).
 */
export class AutomaticCopier {
  /** The pairs that are connected now, by the id of the library that is copied from. */
  private readonly pairs = new Map<string, CopyingPair>();
  /** The pair whose new files are looked for or copied now; null while none's are. */
  private pairAtWork: CopyingPair | null = null;

  constructor(
    private readonly mp3Libraries: Pick<
      Mp3Libraries,
      "getStatus" | "findLibrary" | "subscribeToStatus"
    >,
    private readonly libraryTransfers: Pick<LibraryTransfers, "listNewFiles" | "transferFiles">,
  ) {}

  /** Starts copying what is new, now and whenever there is something, while the app runs. */
  start(): void {
    this.mp3Libraries.subscribeToStatus(() => this.copyWhereDue());
    setInterval(() => this.copyWhereDue(), CHECK_INTERVAL_MILLISECONDS);
  }

  /** Copies the new files of a library that is to be looked at now, if there is one; one after the other. */
  private copyWhereDue(): void {
    this.updatePairs();
    this.releasePairsCopiedByHand();
    const duePair = [...this.pairs.values()].find(isDue);
    if (this.pairAtWork !== null || duePair === undefined) {
      return;
    }
    this.pairAtWork = duePair;
    void this.copyNewFiles(duePair).finally(() => {
      this.pairAtWork = null;
      this.copyWhereDue();
    });
  }

  /** Takes in which libraries are set to it, with both connected; a pair that is new is looked at at once. */
  private updatePairs(): void {
    const pairsBefore = new Map(this.pairs);
    this.pairs.clear();
    for (const { id, automaticCopying } of this.mp3Libraries.getStatus().libraries) {
      const source = this.mp3Libraries.findLibrary(id);
      const target = this.mp3Libraries.findLibrary(automaticCopying.targetLibraryId ?? "");
      if (automaticCopying.isOn && isConnected(source) && isConnected(target)) {
        const pairBefore = pairsBefore.get(id);
        this.pairs.set(
          id,
          pairBefore?.target === target
            ? pairBefore
            : { source, target, nextLookAtMilliseconds: 0, shortage: null, isHeld: false },
        );
      }
    }
    for (const [id, pair] of pairsBefore) {
      if (this.pairs.get(id) !== pair) {
        showShortage(pair, null);
        dropHoldNote(pair);
      }
    }
  }

  /**
   * Ends the hold of the pairs that the user copies files between now: they are looked at again as soon as
   * that copying is over.
   */
  private releasePairsCopiedByHand(): void {
    for (const pair of this.pairs.values()) {
      const transfer = pair.source.getStatus().transfer;
      const libraryIds = [transfer?.sourceLibraryId, transfer?.targetLibraryId];
      // The copying that this one began itself is no one's by hand
      if (pair.isHeld && pair !== this.pairAtWork && libraryIds.includes(pair.target.id)) {
        // The copying by hand has taken the note of the hold off the pages already
        pair.isHeld = false;
        pair.nextLookAtMilliseconds = 0;
      }
    }
  }

  /** Looks for files that the pair's second library never had, and copies them there when they all fit. */
  private async copyNewFiles(pair: CopyingPair): Promise<void> {
    const { source, target } = pair;
    pair.nextLookAtMilliseconds = Date.now() + NEXT_LOOK_MILLISECONDS;
    try {
      const newFiles = await this.libraryTransfers.listNewFiles(source, target);
      if (this.pairs.get(source.id) !== pair) {
        return;
      }
      if (!source.isIdle || !target.isIdle) {
        // Looked at again once the other work is done
        pair.nextLookAtMilliseconds = 0;
        return;
      }
      showShortage(pair, findShortage(newFiles, target));
      if (newFiles.length > 0 && pair.shortage === null) {
        const end = await this.libraryTransfers.transferFiles({
          kind: "copy",
          sourceLibraryId: source.id,
          targetLibraryId: target.id,
          relativePaths: newFiles.map((file) => file.relativePath),
        });
        if (end === "stoppedByUser") {
          holdPair(pair);
        }
      }
    } catch (error) {
      console.warn("The new files of an MP3 library could not be found.", error);
      pair.nextLookAtMilliseconds = Date.now() + NEXT_TRY_MILLISECONDS;
    }
  }
}

function isConnected(library: Mp3Library | undefined): library is Mp3Library {
  return library?.getStatus().presence === "connected";
}

/** Returns true when a pair's first library is to be looked at now, neither is busy, and it isn't held. */
function isDue({ source, target, nextLookAtMilliseconds, shortage, isHeld }: CopyingPair): boolean {
  const { freeBytes } = target.getStatus();
  const isRoomMade = shortage !== null && freeBytes !== null && freeBytes >= shortage.neededBytes;
  const isTimeToLook = isRoomMade || Date.now() >= nextLookAtMilliseconds;
  return !isHeld && source.isIdle && target.isIdle && isTimeToLook;
}

/**
 * Holds a pair back, as the user stopped its copying, and has the pages of both libraries say so, after what
 * the copying couldn't do.
 */
function holdPair(pair: CopyingPair): void {
  pair.isHeld = true;
  for (const library of [pair.source, pair.target]) {
    const reason = library.getStatus().transferFailureReason;
    library.showTransferFailure(
      reason === null ? HELD_COPYING_NOTE : `${reason} ${HELD_COPYING_NOTE}`,
    );
  }
}

/** Takes the note of a pair's hold off the pages of its libraries, where they still show it. */
function dropHoldNote(pair: CopyingPair): void {
  for (const library of [pair.source, pair.target]) {
    if (library.getStatus().transferFailureReason?.endsWith(HELD_COPYING_NOTE)) {
      library.showTransferFailure(null);
    }
  }
}

/** Returns what room is missing for files in a library; null when they fit, as far as that is known. */
function findShortage(files: readonly AlbumFile[], target: Mp3Library): RoomShortage | null {
  const neededBytes = files.reduce((sizeBytes, file) => sizeBytes + file.sizeBytes, 0);
  const { name, freeBytes } = target.getStatus();
  return freeBytes === null || neededBytes <= freeBytes
    ? null
    : {
        neededBytes,
        reason: `Not copied automatically: not enough free space in ${isolateDirection(name)}.`,
      };
}

/** Has the pages of both libraries say that the new files don't fit, or takes that back (null). */
function showShortage(pair: CopyingPair, shortage: RoomShortage | null): void {
  for (const library of [pair.source, pair.target]) {
    const isShown = library.getStatus().transferFailureReason === pair.shortage?.reason;
    if (shortage !== null || isShown) {
      library.showTransferFailure(shortage?.reason ?? null);
    }
  }
  pair.shortage = shortage;
}
