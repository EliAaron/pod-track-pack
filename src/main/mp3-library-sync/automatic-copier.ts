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

/** An MP3 library whose new files are copied to another one, while both are connected. */
interface CopyingPair {
  source: Mp3Library;
  target: Mp3Library;
  /** When the source is looked at next for new files. */
  nextLookAtMilliseconds: number;
  /** Set while the new files wait, as they don't all fit; null otherwise. */
  shortage: RoomShortage | null;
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
 * deletions does, but only when all the new files fit; otherwise the libraries' pages say so.
 */
export class AutomaticCopier {
  /** The pairs that are connected now, by the id of the library that is copied from. */
  private readonly pairs = new Map<string, CopyingPair>();
  private isLooking = false;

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
    const duePair = [...this.pairs.values()].find(isDue);
    if (this.isLooking || duePair === undefined) {
      return;
    }
    this.isLooking = true;
    void this.copyNewFiles(duePair).finally(() => {
      this.isLooking = false;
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
            : { source, target, nextLookAtMilliseconds: 0, shortage: null },
        );
      }
    }
    for (const [id, pair] of pairsBefore) {
      if (this.pairs.get(id) !== pair) {
        showShortage(pair, null);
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
        await this.libraryTransfers.transferFiles({
          kind: "copy",
          sourceLibraryId: source.id,
          targetLibraryId: target.id,
          relativePaths: newFiles.map((file) => file.relativePath),
        });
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

/** Returns true when a pair's first library is to be looked at now, and neither is busy. */
function isDue({ source, target, nextLookAtMilliseconds, shortage }: CopyingPair): boolean {
  const { freeBytes } = target.getStatus();
  const isRoomMade = shortage !== null && freeBytes !== null && freeBytes >= shortage.neededBytes;
  return source.isIdle && target.isIdle && (isRoomMade || Date.now() >= nextLookAtMilliseconds);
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
