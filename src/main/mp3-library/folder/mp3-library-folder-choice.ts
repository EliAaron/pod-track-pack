import { isolateDirection, isolateLeftToRight } from "@shared/text/text-direction";
import { PlainFailure } from "../../failures/plain-failure";
import { areFoldersApart } from "../../files/folder-relations";
import type { OtherLibrary, PlaceChoice, TakenPlace } from "../library-kind";
import { readChosenFolder, type ChosenFolder } from "./chosen-folder";
import { markMp3LibraryFolder } from "./mp3-library-marker";
import { joinDrivePath, splitDrivePath } from "./mp3-library-paths";

/**
 * What is said when an MP3 library's folder and the waiting folder are the same one or lie in each other:
 * sending would then copy files onto themselves.
 */
export const WAITING_FOLDER_NOT_APART_REASON =
  "The MP3 library folder and the Files to send folder must be separate.";

/**
 * Takes a folder for an MP3 library: marks it with the marker file the library is known by. Fails with a
 * plain reason when the folder can't be an MP3 library's.
 */
export async function takeMp3LibraryFolder(
  { address: folderPath, locatorBefore, otherLibraries }: PlaceChoice,
  waitingFolderPath: string,
): Promise<TakenPlace> {
  const drivePath = splitDrivePath(folderPath);
  if (drivePath === null) {
    throw new PlainFailure("The MP3 library folder must be on a drive with a letter.");
  }
  if (!areFoldersApart(folderPath, waitingFolderPath)) {
    throw new PlainFailure(WAITING_FOLDER_NOT_APART_REASON);
  }
  const otherFolderLibraries = otherLibraries.filter(({ kindId }) => kindId === "folder");
  requireApartFromLibraries(folderPath, otherFolderLibraries);
  const markerId = await markMp3LibraryFolder(
    folderPath,
    otherFolderLibraries.flatMap(({ locator }) => readChosenFolder(locator)?.markerId ?? []),
  ).catch((error: unknown) => {
    throw new PlainFailure("The app can't write to this folder.", { cause: error });
  });
  const { driveLetter, pathBelowDrive } = drivePath;
  const chosenFolder: ChosenFolder = { markerId, pathBelowDrive };
  return {
    locator: { ...chosenFolder },
    location: joinDrivePath(driveLetter, pathBelowDrive),
    isAnotherPlace: markerId !== readChosenFolder(locatorBefore)?.markerId,
  };
}

/** Fails plainly for a folder that is another library's, lies inside it, or holds it. */
function requireApartFromLibraries(
  folderPath: string,
  otherLibraries: readonly OtherLibrary[],
): void {
  for (const library of otherLibraries) {
    if (library.location !== null && !areFoldersApart(folderPath, library.location)) {
      throw new PlainFailure(
        `The folder must be separate from the folder of "${isolateDirection(library.name)}" ` +
          `(${isolateLeftToRight(library.location)}).`,
      );
    }
  }
}
