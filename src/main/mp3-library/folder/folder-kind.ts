import { NO_MP3_LIBRARY_PLACE } from "@shared/mp3-library/mp3-library-kinds";
import type { LibraryKind } from "../library-kind";
import { UnplacedStorage } from "../unplaced-storage";
import { readChosenFolder } from "./chosen-folder";
import { FolderStorage, type FolderStorageDependencies } from "./folder-storage";
import { takeMp3LibraryFolder } from "./mp3-library-folder-choice";

/** Creates the kind of MP3 library that is a folder: on an MP3 player, a memory card, or the computer. */
export function createFolderKind(dependencies: FolderStorageDependencies): LibraryKind {
  return {
    id: "folder",
    abilities: {
      canChooseFolder: true,
      canBeOrganized: true,
      canBeShared: false,
      isReadOnly: false,
      trashName: null,
    },
    isOffered: true,
    takePlace: (choice) => takeMp3LibraryFolder(choice, dependencies.getWaitingFolderPath()),
    openStorage: (record, location) => {
      const chosenFolder = readChosenFolder(record.getLocator());
      return chosenFolder === null
        ? new UnplacedStorage({ ...NO_MP3_LIBRARY_PLACE, absenceRemedy: "chooseFolder" })
        : new FolderStorage(chosenFolder, location ?? null, dependencies);
    },
  };
}
