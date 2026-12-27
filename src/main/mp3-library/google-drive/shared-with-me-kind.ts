import type { FoundLibraryPlace } from "@shared/mp3-library/mp3-library-ipc";
import { NO_MP3_LIBRARY_PLACE } from "@shared/mp3-library/mp3-library-kinds";
import { PlainFailure } from "../../failures/plain-failure";
import type { DriveItem } from "../../google-drive/drive-item";
import { readDriveFolderId } from "../../google-drive/drive-links";
import type { GoogleDriveClient } from "../../google-drive/google-drive-client";
import type { LibraryKind, PlaceChoice, TakenPlace } from "../library-kind";
import { UnplacedStorage } from "../unplaced-storage";
import { readFolderId, requireFreeFolder } from "./drive-folder-locator";
import { readDriveLibrary } from "./drive-library-reading";
import {
  SharedWithMeStorage,
  writeSharedLocation,
  type SharedWithMeDependencies,
} from "./shared-with-me-storage";

/** What is said where the app can't read what others share. */
const NOT_OFFERED_REASON = "This version of the app can't read shared libraries";

/** What the kind works with. */
interface SharedWithMeKindDependencies extends Omit<SharedWithMeDependencies, "drive"> {
  /** Google Drive, as whoever has a link sees it; null in an app that was built without the key for it. */
  drive: GoogleDriveClient | null;
}

/**
 * Creates the kind of MP3 library that someone else shares from their Google Drive by a link: this app's
 * (see `LibraryStorage.share`), or any other folder. Its files can only be copied from it.
 */
export function createSharedWithMeKind({
  drive,
  knownFiles,
}: SharedWithMeKindDependencies): LibraryKind {
  return {
    id: "sharedWithMe",
    abilities: {
      canChooseFolder: false,
      canBeOrganized: false,
      canBeShared: false,
      isReadOnly: true,
      trashName: null,
    },
    isOffered: drive !== null,
    lookUpPlace: (choice) => lookUpSharedFolder(choice, requireDrive(drive)),
    takePlace: (choice) => takeSharedFolder(choice, requireDrive(drive)),
    openStorage: (record, location) => {
      const folderId = readFolderId(record.getLocator());
      return drive === null || folderId === null
        ? new UnplacedStorage({
            ...NO_MP3_LIBRARY_PLACE,
            presence: "disconnected",
            absenceReason: NOT_OFFERED_REASON,
          })
        : new SharedWithMeStorage(folderId, { drive, knownFiles }, location ?? null, () =>
            record.onChanged(),
          );
    },
  };
}

function requireDrive(drive: GoogleDriveClient | null): GoogleDriveClient {
  if (drive === null) {
    throw new PlainFailure(`${NOT_OFFERED_REASON}.`);
  }
  return drive;
}

/** Finds the folder that a link leads to, with whose it is and how many MP3 files are in it. */
async function lookUpSharedFolder(
  choice: Pick<PlaceChoice, "address" | "otherLibraries">,
  drive: GoogleDriveClient,
): Promise<FoundLibraryPlace> {
  const { id: folderId, name } = await findSharedFolder(choice, drive);
  const [{ tree }, owner] = await Promise.all([
    readDriveLibrary(
      { folderId, drive, isOwn: false },
      { fileIds: [], deletedIds: new Set<string>() },
    ),
    drive.findOwner(folderId),
  ]);
  return { name, location: writeSharedLocation(owner), fileCount: tree.files.length };
}

async function takeSharedFolder(
  choice: PlaceChoice,
  drive: GoogleDriveClient,
): Promise<TakenPlace> {
  const { id: folderId } = await findSharedFolder(choice, drive);
  return {
    locator: { folderId },
    location: writeSharedLocation(await drive.findOwner(folderId)),
    isAnotherPlace: folderId !== readFolderId(choice.locatorBefore),
  };
}

/** Finds the folder that a link leads to. Fails plainly when it can't be read, or is a library already. */
async function findSharedFolder(
  { address, otherLibraries }: Pick<PlaceChoice, "address" | "otherLibraries">,
  drive: GoogleDriveClient,
): Promise<DriveItem> {
  const folderId = readDriveFolderId(address);
  requireFreeFolder(folderId, otherLibraries);
  const folder = await drive.findItem(folderId);
  if (folder === null || folder.isTrashed) {
    throw new PlainFailure("Nothing is shared by this link: it was turned off, or never on.");
  }
  if (!folder.isFolder) {
    throw new PlainFailure("This link leads to a file, not a folder.");
  }
  return folder;
}
