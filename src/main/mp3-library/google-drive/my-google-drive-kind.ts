import { z } from "zod";
import { NO_MP3_LIBRARY_PLACE } from "@shared/mp3-library/mp3-library-kinds";
import { PlainFailure } from "../../failures/plain-failure";
import { isSameName } from "../../files/windows-names";
import type { DriveItem } from "../../google-drive/drive-item";
import type { LibraryKind, LibraryLocator, PlaceChoice, TakenPlace } from "../library-kind";
import { UnplacedStorage } from "../unplaced-storage";
import { GoogleDriveRoom } from "./google-drive-room";
import {
  FOLDER_NOT_FOUND,
  MyGoogleDriveStorage,
  writeGoogleDriveLocation,
  type MyGoogleDriveDependencies,
} from "./my-google-drive-storage";

/** What the app writes to a folder in Google Drive that it makes for a library, for itself alone. */
const LIBRARY_FOLDER_MARK = ["use", "mp3Library"] as const;

const LOCATOR_SCHEMA = z.object({ folderId: z.string().min(1) });

/**
 * Creates the kind of MP3 library that is in the user's own Google Drive: each has a folder there that the app
 * makes, as it reaches nothing else.
 */
export function createMyGoogleDriveKind(
  dependencies: Omit<MyGoogleDriveDependencies, "room">,
): LibraryKind {
  const room = new GoogleDriveRoom(dependencies.drive);
  return {
    id: "myGoogleDrive",
    abilities: {
      canChooseFolder: false,
      canBeOrganized: false,
      canBeShared: true,
      trashName: "Google Drive's trash",
    },
    takePlace: (choice) => takeLibraryFolder(choice, dependencies),
    openStorage: (record) => {
      const folderId = readFolderId(record.getLocator());
      return folderId === null
        ? new UnplacedStorage({
            ...NO_MP3_LIBRARY_PLACE,
            ...FOLDER_NOT_FOUND,
            presence: "disconnected",
          })
        : new MyGoogleDriveStorage(folderId, { ...dependencies, room }, () => record.onChanged());
    },
  };
}

/**
 * Takes a folder in Google Drive for a library: one that the app made for it before (e.g. on another
 * computer), or a new one. Fails plainly while the user isn't signed in.
 */
async function takeLibraryFolder(
  choice: PlaceChoice,
  { account, drive }: Omit<MyGoogleDriveDependencies, "room">,
): Promise<TakenPlace> {
  const { signInState, emailAddress } = account.getStatus();
  if (signInState !== "signedIn") {
    throw new PlainFailure("Sign in to Google first.");
  }
  const madeFolders = await drive.findOwnFolders(LIBRARY_FOLDER_MARK);
  const { id: folderId } =
    findLibraryFolder(madeFolders, choice) ??
    (await drive.createFolder({
      name: choice.libraryName,
      appProperties: Object.fromEntries([LIBRARY_FOLDER_MARK]),
    }));
  return {
    locator: { folderId },
    location: writeGoogleDriveLocation(emailAddress),
    isAnotherPlace: folderId !== readFolderId(choice.locatorBefore),
  };
}

/** Finds a library's folder: the one it has, or one of its name that no other library of the app has. */
function findLibraryFolder(
  madeFolders: readonly DriveItem[],
  { libraryName, locatorBefore, otherLibraries }: PlaceChoice,
): DriveItem | undefined {
  const folderIdBefore = readFolderId(locatorBefore);
  const otherFolderIds = new Set(
    otherLibraries
      .filter(({ kindId }) => kindId === "myGoogleDrive")
      .map(({ locator }) => readFolderId(locator)),
  );
  return (
    madeFolders.find(({ id }) => id === folderIdBefore) ??
    madeFolders.find(({ id, name }) => !otherFolderIds.has(id) && isSameName(name, libraryName))
  );
}

/** Reads the folder's id from what is kept of a library's place; null while it has none. */
function readFolderId(locator: LibraryLocator): string | null {
  return LOCATOR_SCHEMA.safeParse(locator).data?.folderId ?? null;
}
