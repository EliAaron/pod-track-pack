import { isPlainObject } from "@shared/json/plain-object";
import type { SettingsMigration } from "./settings-migration";

/** The library there was before there could be several. */
const FIRST_LIBRARY = { id: "first", name: "MP3 library" } as const;

/**
 * Version 3: there can be several MP3 libraries. The one there was becomes the first of the list, with its
 * folder, its marks, and its last known room, and the files sent to it are noted as sent to the first.
 */
export const SEVERAL_MP3_LIBRARIES_MIGRATION: SettingsMigration = {
  toVersion: 3,
  migrate: ({
    mp3LibraryFolder,
    mp3LibrarySpace,
    mp3LibrarySendWhenReady,
    mp3LibrarySentFiles,
    ...otherSections
  }) => ({
    ...otherSections,
    mp3Libraries: {
      libraries: [
        {
          ...FIRST_LIBRARY,
          folder: mp3LibraryFolder,
          rememberedSpace: findRoomOfFolder(mp3LibrarySpace, mp3LibraryFolder),
          sendWhenReady: findMarksInForce(mp3LibrarySendWhenReady, otherSections.mp3LibrarySending),
        },
      ],
    },
    filesToSend: { files: noteSentToFirstLibrary(mp3LibrarySentFiles) },
  }),
};

/** Returns the last known room, unless it was read at another folder. */
function findRoomOfFolder(space: unknown, folder: unknown): unknown {
  const isOfFolder =
    isPlainObject(space) && isPlainObject(folder) && space.markerId === folder.markerId;
  return isOfFolder ? space : null;
}

/** Returns the kept marks; where Send automatically was switched since, those it gave every file. */
function findMarksInForce(marks: unknown, sendingSettings: unknown): unknown {
  const isMarkedByDefault =
    isPlainObject(sendingSettings) && sendingSettings.isSentAutomatically === true;
  return isPlainObject(marks) && marks.isMarkedByDefault === isMarkedByDefault
    ? marks
    : { isMarkedByDefault };
}

/** Returns the sent files whose copies stayed on the computer, each noted as sent to the first library. */
function noteSentToFirstLibrary(sentFiles: unknown): unknown[] {
  const files = isPlainObject(sentFiles) && Array.isArray(sentFiles.files) ? sentFiles.files : [];
  return files
    .filter(isPlainObject)
    .map((file) => ({ ...file, sentToLibraryIds: [FIRST_LIBRARY.id], isDone: true }));
}
