import { isolateDirection, isolateLeftToRight } from "@shared/text/text-direction";
import { PlainFailure } from "../failures/plain-failure";
import { areFoldersApart } from "../files/folder-relations";
import type { ChosenMp3LibraryFolder } from "./kept-mp3-libraries";
import { markMp3LibraryFolder } from "./mp3-library-marker";
import { joinDrivePath, splitDrivePath } from "./mp3-library-paths";

/**
 * What is said when an MP3 library's folder and the waiting folder are the same one or lie in each other:
 * sending would then copy files onto themselves.
 */
export const WAITING_FOLDER_NOT_APART_REASON =
  "The MP3 library folder and the Files to send folder must be separate.";

/** Another MP3 library, which a chosen folder must not get in the way of. */
interface OtherMp3Library {
  name: string;
  /** Its folder where it is now; null while it isn't connected. */
  folderPath: string | null;
  /** The id in its folder's marker file; null while it has no folder. */
  markerId: string | null;
}

/** What a chosen folder must be apart from. */
interface FoldersInUse {
  waitingFolderPath: string;
  otherLibraries: readonly OtherMp3Library[];
}

/** A folder that was marked for an MP3 library. */
export interface TakenMp3LibraryFolder {
  /** What it is found by from now on. */
  chosenFolder: ChosenMp3LibraryFolder;
  /** Where it is now. */
  folderPath: string;
}

/**
 * Takes a folder for an MP3 library: marks it with the marker file the library is known by. Fails with a
 * plain reason when the folder can't be an MP3 library's.
 */
export async function takeMp3LibraryFolder(
  folderPath: string,
  { waitingFolderPath, otherLibraries }: FoldersInUse,
): Promise<TakenMp3LibraryFolder> {
  const drivePath = splitDrivePath(folderPath);
  if (drivePath === null) {
    throw new PlainFailure("The MP3 library folder must be on a drive with a letter.");
  }
  if (!areFoldersApart(folderPath, waitingFolderPath)) {
    throw new PlainFailure(WAITING_FOLDER_NOT_APART_REASON);
  }
  requireApartFromLibraries(folderPath, otherLibraries);
  const markerId = await markMp3LibraryFolder(
    folderPath,
    otherLibraries.flatMap((library) => library.markerId ?? []),
  ).catch((error: unknown) => {
    throw new PlainFailure("The app can't write to this folder.", { cause: error });
  });
  const { driveLetter, pathBelowDrive } = drivePath;
  return {
    chosenFolder: { markerId, pathBelowDrive },
    folderPath: joinDrivePath(driveLetter, pathBelowDrive),
  };
}

/** Fails plainly for a folder that is another library's, lies inside it, or holds it. */
function requireApartFromLibraries(
  folderPath: string,
  otherLibraries: readonly OtherMp3Library[],
): void {
  for (const library of otherLibraries) {
    if (library.folderPath !== null && !areFoldersApart(folderPath, library.folderPath)) {
      throw new PlainFailure(
        `The folder must be separate from the folder of "${isolateDirection(library.name)}" ` +
          `(${isolateLeftToRight(library.folderPath)}).`,
      );
    }
  }
}
