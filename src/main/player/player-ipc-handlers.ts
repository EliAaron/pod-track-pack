import { BrowserWindow, dialog, ipcMain, type OpenDialogOptions } from "electron";
import { z } from "zod";
import { PLAYER_CHANNELS } from "@shared/player/player-ipc";
import { toOutcome } from "../ipc/outcome";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { Player } from "./player";

/** The files a page asks to delete: their paths below the player's folder. */
const RELATIVE_PATHS_SCHEMA = z.array(z.string().min(1));

/** Answers the pages' requests about the player, and sends them its status on every change. */
export function registerPlayerIpcHandlers(player: Player): void {
  registerStatusFollowers(player, {
    requestStatus: PLAYER_CHANNELS.requestStatus,
    statusChanged: PLAYER_CHANNELS.statusChanged,
  });

  ipcMain.handle(PLAYER_CHANNELS.chooseFolder, (event) =>
    toOutcome(async () => {
      const folderPath = await pickPlayerFolder(
        player,
        BrowserWindow.fromWebContents(event.sender),
      );
      if (folderPath !== null) {
        await player.chooseFolder(folderPath);
      }
    }),
  );

  ipcMain.handle(PLAYER_CHANNELS.sendWaitingFiles, () => player.sendWaitingFiles());

  ipcMain.handle(PLAYER_CHANNELS.listAlbums, () => player.listAlbums());

  ipcMain.handle(PLAYER_CHANNELS.deleteFiles, (_event, relativePaths: unknown) =>
    toOutcome(() => player.deleteFiles(RELATIVE_PATHS_SCHEMA.parse(relativePaths))),
  );

  ipcMain.handle(PLAYER_CHANNELS.organizeFiles, () => toOutcome(() => player.organizeFiles()));
}

/**
 * Shows the Windows dialog for choosing a folder, opening at the player's folder while it is plugged in;
 * returns the picked folder's path, or null when none was picked.
 */
async function pickPlayerFolder(
  player: Player,
  parentWindow: BrowserWindow | null,
): Promise<string | null> {
  const options: OpenDialogOptions = {
    title: "Choose the player's folder",
    buttonLabel: "Choose",
    defaultPath: player.getStatus().folderPath ?? undefined,
    properties: ["openDirectory"],
  };
  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, options)
    : await dialog.showOpenDialog(options);
  return result.canceled ? null : (result.filePaths[0] ?? null);
}
