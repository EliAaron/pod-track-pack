import { BrowserWindow, dialog, ipcMain, type OpenDialogOptions } from "electron";
import { z } from "zod";
import { UNREAD_MP3_LIBRARY_LISTING } from "@shared/mp3-library/mp3-library";
import { MP3_LIBRARY_CHANNELS, type NewMp3Library } from "@shared/mp3-library/mp3-library-ipc";
import { requireNonEmptyString } from "../ipc/ipc-argument-validation";
import { toOutcome } from "../ipc/outcome";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { Mp3Libraries } from "./mp3-libraries";

/** The files a page names, by their paths below an MP3 library's folder or the waiting folder. */
const RELATIVE_PATHS_SCHEMA = z.array(z.string().min(1));

const CHANNEL_IDS_SCHEMA = z.array(z.string().min(1));

/** The files of a To send list a page names: waiting files by their paths, downloads by their ids. */
const FILES_TO_SEND_SCHEMA = z.object({
  relativePaths: RELATIVE_PATHS_SCHEMA,
  downloadIds: z.array(z.string().min(1)),
});

const NEW_LIBRARY_SCHEMA: z.ZodType<NewMp3Library, unknown> = z.object({
  name: z.string(),
  folderPath: z.string().min(1),
  channelIds: CHANNEL_IDS_SCHEMA,
});

/** Answers the pages' requests about the MP3 libraries, and sends them their status on every change. */
export function registerMp3LibraryIpcHandlers(mp3Libraries: Mp3Libraries): void {
  registerStatusFollowers(mp3Libraries, {
    requestStatus: MP3_LIBRARY_CHANNELS.requestStatus,
    statusChanged: MP3_LIBRARY_CHANNELS.statusChanged,
  });
  registerLibraryListHandlers(mp3Libraries);
  registerSendingHandlers(mp3Libraries);
  registerLibraryContentHandlers(mp3Libraries);
}

/** Answers the requests that change which MP3 libraries there are, their names, folders, and channels. */
function registerLibraryListHandlers(mp3Libraries: Mp3Libraries): void {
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

  ipcMain.handle(MP3_LIBRARY_CHANNELS.chooseFolder, (event, libraryId: unknown) =>
    toOutcome(async () => {
      const library = mp3Libraries.getLibrary(requireLibraryId(libraryId));
      const chosenFolderPath = await pickMp3LibraryFolder(
        library.getStatus().folderPath,
        BrowserWindow.fromWebContents(event.sender),
      );
      if (chosenFolderPath !== null) {
        await mp3Libraries.chooseFolder(library.id, chosenFolderPath);
      }
    }),
  );

  ipcMain.handle(
    MP3_LIBRARY_CHANNELS.setLibraryChannels,
    (_event, libraryId: unknown, channelIds: unknown) =>
      mp3Libraries.setLibraryChannels(
        requireLibraryId(libraryId),
        CHANNEL_IDS_SCHEMA.parse(channelIds),
      ),
  );
}

/**
 * Answers the requests about the files to send to an MP3 library. One that doesn't tell of a failure does
 * nothing for a library that was removed meanwhile.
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

/** Answers the requests about what is in an MP3 library's folder. */
function registerLibraryContentHandlers(mp3Libraries: Mp3Libraries): void {
  ipcMain.handle(
    MP3_LIBRARY_CHANNELS.listContent,
    (_event, libraryId: unknown) =>
      mp3Libraries.findLibrary(requireLibraryId(libraryId))?.content.list() ??
      UNREAD_MP3_LIBRARY_LISTING,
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
