import { ipcMain } from "electron";
import { z } from "zod";
import { SAVED_FILES_CHANNELS } from "@shared/saved-files/saved-files-ipc";
import { requireNonEmptyString } from "../ipc/ipc-argument-validation";
import { toOutcome } from "../ipc/outcome";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { SavedFiles } from "./saved-files";

const FILE_IDS_SCHEMA = z.array(z.string().min(1));

/** Registers the main-process handlers for the saved files feature. */
export function registerSavedFilesIpcHandlers(savedFiles: SavedFiles): void {
  registerStatusFollowers(savedFiles, SAVED_FILES_CHANNELS);
  ipcMain.handle(SAVED_FILES_CHANNELS.refresh, () => savedFiles.refresh());
  ipcMain.handle(SAVED_FILES_CHANNELS.playFile, (_event, fileId: unknown) =>
    toOutcome(() => savedFiles.play(requireNonEmptyString(fileId, "fileId"))),
  );
  ipcMain.handle(SAVED_FILES_CHANNELS.removeFromList, (_event, fileIds: unknown) =>
    savedFiles.removeFromList(FILE_IDS_SCHEMA.parse(fileIds)),
  );
  ipcMain.handle(SAVED_FILES_CHANNELS.undoRemoval, () => savedFiles.undoRemoval());
  ipcMain.handle(SAVED_FILES_CHANNELS.deleteFiles, (_event, fileIds: unknown) =>
    toOutcome(() => savedFiles.delete(FILE_IDS_SCHEMA.parse(fileIds))),
  );
}
