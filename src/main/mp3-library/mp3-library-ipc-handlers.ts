import { BrowserWindow, dialog, ipcMain, type OpenDialogOptions } from "electron";
import { z } from "zod";
import { UNREAD_MP3_LIBRARY_LISTING, type AutomaticCopying } from "@shared/mp3-library/mp3-library";
import { MP3_LIBRARY_CHANNELS, type NewMp3Library } from "@shared/mp3-library/mp3-library-ipc";
import { MP3_LIBRARY_KIND_IDS } from "@shared/mp3-library/mp3-library-kinds";
import { requireNonEmptyString } from "../ipc/ipc-argument-validation";
import { toOutcome } from "../ipc/outcome";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { Mp3Libraries } from "./mp3-libraries";

/** The files a page names, by their paths in an MP3 library or below the waiting folder. */
const RELATIVE_PATHS_SCHEMA = z.array(z.string().min(1));

const CHANNEL_IDS_SCHEMA = z.array(z.string().min(1));

/** The files of a To send list a page names: waiting files by their paths, downloads by their ids. */
const FILES_TO_SEND_SCHEMA = z.object({
  relativePaths: RELATIVE_PATHS_SCHEMA,
  downloadIds: z.array(z.string().min(1)),
});

const KIND_ID_SCHEMA = z.enum(MP3_LIBRARY_KIND_IDS);

const AUTOMATIC_COPYING_SCHEMA: z.ZodType<AutomaticCopying, unknown> = z.object({
  isOn: z.boolean(),
  targetLibraryId: z.string().min(1).nullable(),
});

const NEW_LIBRARY_SCHEMA: z.ZodType<NewMp3Library, unknown> = z.object({
  name: z.string(),
  kindId: KIND_ID_SCHEMA,
  address: z.string(),
  channelIds: CHANNEL_IDS_SCHEMA,
  automaticCopying: AUTOMATIC_COPYING_SCHEMA,
});

/** Answers the pages' requests about the MP3 libraries, and sends them their status on every change. */
export function registerMp3LibraryIpcHandlers(mp3Libraries: Mp3Libraries): void {
  registerStatusFollowers(mp3Libraries, {
    requestStatus: MP3_LIBRARY_CHANNELS.requestStatus,
    statusChanged: MP3_LIBRARY_CHANNELS.statusChanged,
  });
  registerLibraryListHandlers(mp3Libraries);
  registerLibraryPlaceHandlers(mp3Libraries);
  registerSendingHandlers(mp3Libraries);
  registerLibraryContentHandlers(mp3Libraries);
}

/** Answers the requests that change which MP3 libraries there are, and what the user set for each. */
function registerLibraryListHandlers(mp3Libraries: Mp3Libraries): void {
  ipcMain.handle(MP3_LIBRARY_CHANNELS.lookUpPlace, (_event, kindId: unknown, address: unknown) =>
    toOutcome(() =>
      mp3Libraries.lookUpPlace(KIND_ID_SCHEMA.parse(kindId), z.string().parse(address)),
    ),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.addLibrary, (_event, library: unknown) =>
    toOutcome(() => mp3Libraries.addLibrary(NEW_LIBRARY_SCHEMA.parse(library))),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.renameLibrary, (_event, libraryId: unknown, name: unknown) =>
    toOutcome(() =>
      mp3Libraries.renameLibrary(requireLibraryId(libraryId), z.string().parse(name)),
    ),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.removeLibrary, (_event, libraryId: unknown) =>
    toOutcome(() => mp3Libraries.removeLibrary(requireLibraryId(libraryId))),
  );

  ipcMain.handle(
    MP3_LIBRARY_CHANNELS.setLibraryChannels,
    (_event, libraryId: unknown, channelIds: unknown) =>
      mp3Libraries.setLibraryChannels(
        requireLibraryId(libraryId),
        CHANNEL_IDS_SCHEMA.parse(channelIds),
      ),
  );

  ipcMain.handle(
    MP3_LIBRARY_CHANNELS.setAutomaticCopying,
    (_event, libraryId: unknown, automaticCopying: unknown) =>
      mp3Libraries
        .findLibrary(requireLibraryId(libraryId))
        ?.setAutomaticCopying(AUTOMATIC_COPYING_SCHEMA.parse(automaticCopying)),
  );
}

/** Answers the requests about where an MP3 library is, and who else reaches it there. */
function registerLibraryPlaceHandlers(mp3Libraries: Mp3Libraries): void {
  ipcMain.handle(MP3_LIBRARY_CHANNELS.chooseFolder, (event, libraryId: unknown) =>
    toOutcome(async () => {
      const library = mp3Libraries.getLibrary(requireLibraryId(libraryId));
      const { presence, location } = library.getStatus();
      const chosenFolderPath = await pickMp3LibraryFolder(
        presence === "connected" ? location : null,
        BrowserWindow.fromWebContents(event.sender),
      );
      if (chosenFolderPath !== null) {
        await mp3Libraries.choosePlace(library.id, chosenFolderPath);
      }
    }),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.makeFolder, (_event, libraryId: unknown) =>
    toOutcome(() => mp3Libraries.choosePlace(requireLibraryId(libraryId), "")),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.shareLibrary, (_event, libraryId: unknown) =>
    toOutcome(() => mp3Libraries.getLibrary(requireLibraryId(libraryId)).share()),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.stopSharingLibrary, (_event, libraryId: unknown) =>
    toOutcome(() => mp3Libraries.getLibrary(requireLibraryId(libraryId)).stopSharing()),
  );
}

/**
 * Answers the requests about the files to send to an MP3 library, and about stopping a copying. One that
 * doesn't tell of a failure does nothing for a library that was removed meanwhile.
 */
function registerSendingHandlers(mp3Libraries: Mp3Libraries): void {
  ipcMain.handle(
    MP3_LIBRARY_CHANNELS.setSentAutomatically,
    (_event, libraryId: unknown, isSentAutomatically: unknown) =>
      mp3Libraries
        .findLibrary(requireLibraryId(libraryId))
        ?.sender.setSentAutomatically(z.boolean().parse(isSentAutomatically)),
  );

  ipcMain.handle(
    MP3_LIBRARY_CHANNELS.sendFiles,
    (_event, libraryId: unknown, relativePaths: unknown) =>
      mp3Libraries
        .findLibrary(requireLibraryId(libraryId))
        ?.sender.sendFiles(RELATIVE_PATHS_SCHEMA.nullable().parse(relativePaths)),
  );

  ipcMain.handle(
    MP3_LIBRARY_CHANNELS.setFilesSentWhenReady,
    (_event, libraryId: unknown, files: unknown, isSentWhenReady: unknown) =>
      mp3Libraries
        .findLibrary(requireLibraryId(libraryId))
        ?.sender.setFilesSentWhenReady(
          FILES_TO_SEND_SCHEMA.parse(files),
          z.boolean().parse(isSentWhenReady),
        ),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.stopCopying, (_event, libraryId: unknown) =>
    mp3Libraries.findLibrary(requireLibraryId(libraryId))?.stopCopying(),
  );

  ipcMain.handle(
    MP3_LIBRARY_CHANNELS.deleteWaitingFiles,
    (_event, libraryId: unknown, relativePaths: unknown) =>
      toOutcome(() =>
        mp3Libraries
          .getLibrary(requireLibraryId(libraryId))
          .sender.deleteWaitingFiles(RELATIVE_PATHS_SCHEMA.parse(relativePaths)),
      ),
  );
}

/** Answers the requests about what is in an MP3 library. */
function registerLibraryContentHandlers(mp3Libraries: Mp3Libraries): void {
  ipcMain.handle(
    MP3_LIBRARY_CHANNELS.listContent,
    (_event, libraryId: unknown, isReadAnew: unknown) => {
      const content = mp3Libraries.findLibrary(requireLibraryId(libraryId))?.content;
      const listing = z.boolean().parse(isReadAnew) ? content?.read() : content?.list();
      return listing ?? UNREAD_MP3_LIBRARY_LISTING;
    },
  );

  ipcMain.handle(
    MP3_LIBRARY_CHANNELS.deleteFiles,
    (_event, libraryId: unknown, relativePaths: unknown) =>
      toOutcome(() =>
        mp3Libraries
          .getLibrary(requireLibraryId(libraryId))
          .content.deleteFiles(RELATIVE_PATHS_SCHEMA.parse(relativePaths)),
      ),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.organizeFiles, (_event, libraryId: unknown) =>
    toOutcome(() => mp3Libraries.getLibrary(requireLibraryId(libraryId)).content.organizeFiles()),
  );
}

function requireLibraryId(libraryId: unknown): string {
  return requireNonEmptyString(libraryId, "libraryId");
}

/**
 * Shows the Windows dialog for choosing a folder, opening at the MP3 library's folder where that is (null
 * while the library isn't connected); returns the picked folder's path, or null when none was picked.
 */
async function pickMp3LibraryFolder(
  folderPath: string | null,
  parentWindow: BrowserWindow | null,
): Promise<string | null> {
  const options: OpenDialogOptions = {
    title: "Choose MP3 library folder",
    buttonLabel: "Choose",
    defaultPath: folderPath ?? undefined,
    properties: ["openDirectory"],
  };
  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, options)
    : await dialog.showOpenDialog(options);
  return result.canceled ? null : (result.filePaths[0] ?? null);
}
