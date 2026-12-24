import { BrowserWindow, dialog, ipcMain, type OpenDialogOptions } from "electron";
import { z } from "zod";
import { MP3_LIBRARY_CHANNELS } from "@shared/mp3-library/mp3-library-ipc";
import { toOutcome } from "../ipc/outcome";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { Mp3Library } from "./mp3-library";

/** The files a page names, by their paths below the MP3 library's folder or the waiting folder. */
const RELATIVE_PATHS_SCHEMA = z.array(z.string().min(1));

/** The files of the To send list a page names: waiting files by their paths, downloads by their ids. */
const FILES_TO_SEND_SCHEMA = z.object({
  relativePaths: RELATIVE_PATHS_SCHEMA,
  downloadIds: z.array(z.string().min(1)),
});

/** Answers the pages' requests about the MP3 library, and sends them its status on every change. */
export function registerMp3LibraryIpcHandlers(mp3Library: Mp3Library): void {
  registerStatusFollowers(mp3Library, {
    requestStatus: MP3_LIBRARY_CHANNELS.requestStatus,
    statusChanged: MP3_LIBRARY_CHANNELS.statusChanged,
  });

  ipcMain.handle(MP3_LIBRARY_CHANNELS.chooseFolder, (event) =>
    toOutcome(async () => {
      const folderPath = await pickMp3LibraryFolder(
        mp3Library,
        BrowserWindow.fromWebContents(event.sender),
      );
      if (folderPath !== null) {
        await mp3Library.chooseFolder(folderPath);
      }
    }),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.sendFiles, (_event, relativePaths: unknown) =>
    mp3Library.sendFiles(RELATIVE_PATHS_SCHEMA.nullable().parse(relativePaths)),
  );

  ipcMain.handle(
    MP3_LIBRARY_CHANNELS.setFilesSentWhenReady,
    (_event, files: unknown, isSentWhenReady: unknown) =>
      mp3Library.setFilesSentWhenReady(
        FILES_TO_SEND_SCHEMA.parse(files),
        z.boolean().parse(isSentWhenReady),
      ),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.deleteWaitingFiles, (_event, relativePaths: unknown) =>
    toOutcome(() => mp3Library.deleteWaitingFiles(RELATIVE_PATHS_SCHEMA.parse(relativePaths))),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.listAlbums, () => mp3Library.listAlbums());

  ipcMain.handle(MP3_LIBRARY_CHANNELS.deleteFiles, (_event, relativePaths: unknown) =>
    toOutcome(() => mp3Library.deleteFiles(RELATIVE_PATHS_SCHEMA.parse(relativePaths))),
  );

  ipcMain.handle(MP3_LIBRARY_CHANNELS.organizeFiles, () =>
    toOutcome(() => mp3Library.organizeFiles()),
  );
}

/**
 * Shows the Windows dialog for choosing a folder, opening at the MP3 library's folder while it is connected;
 * returns the picked folder's path, or null when none was picked.
 */
async function pickMp3LibraryFolder(
  mp3Library: Mp3Library,
  parentWindow: BrowserWindow | null,
): Promise<string | null> {
  const options: OpenDialogOptions = {
    title: "Choose MP3 library folder",
    buttonLabel: "Choose",
    defaultPath: mp3Library.getStatus().folderPath ?? undefined,
    properties: ["openDirectory"],
  };
  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, options)
    : await dialog.showOpenDialog(options);
  return result.canceled ? null : (result.filePaths[0] ?? null);
}
