import { listCommonAlbumKeys } from "@shared/mp3-library/library-destinations";
import type { Mp3LibraryListing } from "@shared/mp3-library/mp3-library";
import type {
  FileTransferRequest,
  LibrarySyncRequest,
} from "@shared/mp3-library-sync/mp3-library-sync-ipc";
import {
  keepPlannedInBoth,
  listPathsOfAction,
  planSync,
  type OfBothLibraries,
  type SyncAction,
  type SyncedLibrary,
} from "@shared/mp3-library-sync/sync-plan";
import { isolateDirection } from "@shared/text/text-direction";
import { PlainFailure } from "../failures/plain-failure";
import type { Mp3Libraries } from "../mp3-library/mp3-libraries";
import type { Mp3Library } from "../mp3-library/mp3-library";
import { listAlbumFiles, planCopies, type AlbumFile } from "./copy-plan";
import { runLibraryTransfer, type TransferEnd } from "./library-transfer";

/** Copies files between the MP3 libraries: a Sync of two of them, and files the user names. */
export class LibraryTransfers {
  constructor(
    private readonly mp3Libraries: Pick<Mp3Libraries, "getLibrary" | "getDestinationChoices">,
  ) {}

  /**
   * Brings two libraries in line (see `Mp3LibrarySyncApi.syncLibraries`). What there is to do is planned
   * again from what the libraries have now, and only what the page showed too is done.
   */
  async syncLibraries(request: LibrarySyncRequest): Promise<TransferEnd> {
    const left = this.mp3Libraries.getLibrary(request.leftLibraryId);
    const right = this.mp3Libraries.getLibrary(request.rightLibraryId);
    return runLibraryTransfer("sync", [left, right], async (transfer) => {
      const listings = { left: await readWhole(left), right: await readWhole(right) };
      const plan = keepPlannedInBoth(
        this.planSync({ left, right }, listings, request),
        request.shownPlan,
      );
      // First the deletions, which make room for the copies
      await transfer.deleteFiles(left, listPathsOfAction(plan.left, "delete"));
      await transfer.deleteFiles(right, listPathsOfAction(plan.right, "delete"));

      const listFiles = (side: keyof typeof plan, isWanted: (action?: SyncAction) => boolean) =>
        listAlbumFiles(listings[side].albums).filter((file) =>
          isWanted(plan[side].get(file.relativePath)),
        );
      const isCopied = (action?: SyncAction) => action === "copy";
      const isKept = (action?: SyncAction) => action !== "delete";
      const toRight = planCopies(listFiles("left", isCopied), listFiles("right", isKept));
      const toLeft = planCopies(listFiles("right", isCopied), listFiles("left", isKept));
      await transfer.copyFiles([
        { source: left, target: right, copies: toRight.copies },
        { source: right, target: left, copies: toLeft.copies },
      ]);
      transfer.noteLeftOut(right, toRight.filesLeftOut.length);
      transfer.noteLeftOut(left, toLeft.filesLeftOut.length);
    });
  }

  /**
   * Returns the files of a library that another one never had, as a Sync without deletions would copy them.
   * Fails with a plain reason when a part of one of the two can't be read.
   */
  async listNewFiles(source: Mp3Library, target: Mp3Library): Promise<AlbumFile[]> {
    const [sourceListing, targetListing] = await Promise.all([
      source.content.list().then((listing) => requireWhole(listing, source)),
      target.content.list().then((listing) => requireWhole(listing, target)),
    ]);
    const plan = planSync(
      {
        left: describeSynced(source, sourceListing),
        right: describeSynced(target, targetListing),
      },
      { direction: "toRight", scope: "allFiles", areDeletionsSynced: false },
      new Set(),
    );
    const newFiles = listAlbumFiles(sourceListing.albums).filter((file) =>
      plan.left.has(file.relativePath),
    );
    const { copies } = planCopies(newFiles, listAlbumFiles(targetListing.albums));
    return copies.map(({ file }) => file);
  }

  /** Copies or moves files to another library (see `Mp3LibrarySyncApi.transferFiles`). */
  async transferFiles(request: FileTransferRequest): Promise<TransferEnd> {
    const { kind } = request;
    const source = this.mp3Libraries.getLibrary(request.sourceLibraryId);
    const target = this.mp3Libraries.getLibrary(request.targetLibraryId);
    const relativePaths = new Set(request.relativePaths);
    return runLibraryTransfer(kind, [source, target], async (transfer) => {
      const targetFiles = listAlbumFiles((await readWhole(target)).albums);
      const { albums } = await source.content.read();
      const { copies, filesThere, filesLeftOut } = planCopies(
        listAlbumFiles(albums).filter((file) => relativePaths.has(file.relativePath)),
        targetFiles,
      );
      const isMove = kind === "move";
      await transfer.copyFiles([
        {
          source,
          target,
          copies,
          onFileCopied: isMove ? (file) => transfer.removeMovedFiles(source, [file]) : undefined,
        },
      ]);
      if (isMove && !transfer.isStopped) {
        await transfer.removeMovedFiles(source, filesThere);
      }
      transfer.noteLeftOut(target, filesLeftOut.length);
    });
  }

  private planSync(
    { left, right }: OfBothLibraries<Mp3Library>,
    listings: OfBothLibraries<Mp3LibraryListing>,
    { choices }: LibrarySyncRequest,
  ) {
    return planSync(
      { left: describeSynced(left, listings.left), right: describeSynced(right, listings.right) },
      choices,
      listCommonAlbumKeys([left.id, right.id], this.mp3Libraries.getDestinationChoices()),
    );
  }
}

/** Reads all that is in a library now. Fails with a plain reason when a part of it can't be read. */
async function readWhole(library: Mp3Library): Promise<Mp3LibraryListing> {
  return requireWhole(await library.content.read(), library);
}

function requireWhole(listing: Mp3LibraryListing, library: Mp3Library): Mp3LibraryListing {
  if (!listing.isWhole) {
    const name = isolateDirection(library.getStatus().name);
    throw new PlainFailure(`Part of ${name} couldn't be read. Nothing was changed.`);
  }
  return listing;
}

function describeSynced(
  library: Mp3Library,
  { albums, goneFiles }: Mp3LibraryListing,
): SyncedLibrary {
  return { albums, goneFiles, waitingAlbums: library.getStatus().waitingFiles.albums };
}
