import { NO_MP3_LIBRARY_PLACE } from "@shared/mp3-library/mp3-library-kinds";
import { isolateDirection } from "@shared/text/text-direction";
import { PlainFailure } from "../../failures/plain-failure";
import { isSameName } from "../../files/windows-names";
import type { DriveItem } from "../../google-drive/drive-item";
import type { LibraryKind, PlaceChoice, TakenPlace } from "../library-kind";
import { UnplacedStorage } from "../unplaced-storage";
import { readFolderId } from "./drive-folder-locator";
import { GoogleDriveRoom } from "./google-drive-room";
import {
  FOLDER_NOT_FOUND,
  MyGoogleDriveStorage,
  writeGoogleDriveLocation,
  type MyGoogleDriveDependencies,
} from "./my-google-drive-storage";

/** What the app writes to a folder in Google Drive that it makes for a library, for itself alone. */
const LIBRARY_FOLDER_MARK = ["use", "mp3Library"] as const;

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
      isReadOnly: false,
      trashName: "Google Drive's trash",
    },
    isOffered: dependencies.account.getStatus().isOffered,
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
 * Takes a folder in Google Drive for a library, by the name the user gave it (the library's, where they gave
 * none): one that the app made before (e.g. on another computer), or a new one. Fails plainly while the user
 * isn't signed in, and for a name they gave that another library's folder has.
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
  const folderName = choice.address.trim() || choice.libraryName;
  const folder =
    findLibraryFolder(madeFolders, folderName, choice) ??
    (await drive.createFolder({
      name: folderName,
      appProperties: Object.fromEntries([LIBRARY_FOLDER_MARK]),
    }));
  return {
    locator: { folderId: folder.id },
    location: writeGoogleDriveLocation(emailAddress, folder.name),
    isAnotherPlace: folder.id !== readFolderId(choice.locatorBefore),
  };
}

/**
 * Finds a library's folder among those the app made: the one it has, or one of the given name that no other
 * library has. Fails plainly when the user gave the name and all folders of that name are other libraries'.
 */
function findLibraryFolder(
  madeFolders: readonly DriveItem[],
  folderName: string,
  { address, locatorBefore, otherLibraries }: PlaceChoice,
): DriveItem | undefined {
  const folderIdBefore = readFolderId(locatorBefore);
  const findOwner = ({ id }: DriveItem) =>
    otherLibraries.find(({ locator }) => readFolderId(locator) === id);
  const namedFolders = madeFolders.filter(({ name }) => isSameName(name, folderName));
  const foundFolder =
    madeFolders.find(({ id }) => id === folderIdBefore) ??
    namedFolders.find((folder) => findOwner(folder) === undefined);
  const owner = namedFolders.map(findOwner).find((library) => library !== undefined);
  if (foundFolder === undefined && owner !== undefined && address.trim() !== "") {
    throw new PlainFailure(`${isolateDirection(owner.name)} has this folder in Google Drive.`);
  }
  return foundFolder;
}
