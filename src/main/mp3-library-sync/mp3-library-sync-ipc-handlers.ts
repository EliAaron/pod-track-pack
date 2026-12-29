import { ipcMain } from "electron";
import { z } from "zod";
import {
  MP3_LIBRARY_SYNC_CHANNELS,
  type FileTransferRequest,
  type LibrarySyncRequest,
} from "@shared/mp3-library-sync/mp3-library-sync-ipc";
import { SYNC_ACTIONS, SYNC_DIRECTIONS, SYNC_SCOPES } from "@shared/mp3-library-sync/sync-plan";
import type { LibraryTransfers } from "./library-transfers";

const LIBRARY_ID_SCHEMA = z.string().min(1);

const RELATIVE_PATH_SCHEMA = z.string().min(1);

const SYNC_ACTIONS_SCHEMA = z.map(RELATIVE_PATH_SCHEMA, z.enum(SYNC_ACTIONS));

const SYNC_REQUEST_SCHEMA: z.ZodType<LibrarySyncRequest, unknown> = z.object({
  leftLibraryId: LIBRARY_ID_SCHEMA,
  rightLibraryId: LIBRARY_ID_SCHEMA,
  choices: z.object({
    direction: z.enum(SYNC_DIRECTIONS),
    scope: z.enum(SYNC_SCOPES),
    areDeletionsSynced: z.boolean(),
  }),
  shownPlan: z.object({ left: SYNC_ACTIONS_SCHEMA, right: SYNC_ACTIONS_SCHEMA }),
});

const FILE_TRANSFER_REQUEST_SCHEMA: z.ZodType<FileTransferRequest, unknown> = z.object({
  kind: z.enum(["copy", "move"]),
  sourceLibraryId: LIBRARY_ID_SCHEMA,
  targetLibraryId: LIBRARY_ID_SCHEMA,
  relativePaths: z.array(RELATIVE_PATH_SCHEMA),
});

/** Answers the pages' requests for copying files between MP3 libraries. */
export function registerMp3LibrarySyncIpcHandlers(libraryTransfers: LibraryTransfers): void {
  // How each ended shows in the libraries' status
  ipcMain.handle(MP3_LIBRARY_SYNC_CHANNELS.syncLibraries, async (_event, request: unknown) => {
    await libraryTransfers.syncLibraries(SYNC_REQUEST_SCHEMA.parse(request));
  });

  ipcMain.handle(MP3_LIBRARY_SYNC_CHANNELS.transferFiles, async (_event, request: unknown) => {
    await libraryTransfers.transferFiles(FILE_TRANSFER_REQUEST_SCHEMA.parse(request));
  });
}
