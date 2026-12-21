import type { Outcome } from "@shared/ipc/outcome";
import type { Unsubscribe } from "@shared/ipc/subscription";
import type { PlayerAlbum, PlayerStatus } from "./player";

/** IPC channel names for the player feature. */
export const PLAYER_CHANNELS = {
  requestStatus: "player:request-status",
  statusChanged: "player:status-changed",
  chooseFolder: "player:choose-folder",
  sendWaitingFiles: "player:send-waiting-files",
  listAlbums: "player:list-albums",
  deleteFiles: "player:delete-files",
  organizeFiles: "player:organize-files",
} as const;

/** The MP3 player, available to the renderer: its status, sending to it, and what is on it. */
export interface PlayerApi {
  /** Calls the listener with the player's status, and again after every change. */
  subscribeToStatus(listener: (status: PlayerStatus) => void): Unsubscribe;

  /**
   * Lets the user pick the player's folder in a folder dialog; the app then knows the player by a small
   * file it puts there. Fails with a plain reason when the picked folder can't be the player's; closing
   * the dialog without picking is no failure.
   */
  chooseFolder(): Promise<Outcome<void>>;

  /**
   * Sends the waiting files to the player, in order, until all are sent or one doesn't fit. How it goes
   * and how it ended show in the status.
   */
  sendWaitingFiles(): Promise<void>;

  /** Returns what is in the player's folder, by album; nothing while the player isn't plugged in. */
  listAlbums(): Promise<PlayerAlbum[]>;

  /**
   * Deletes files from the player, named by their paths below its folder (`PlayerFile.relativePath`).
   * Fails with a plain reason when some couldn't be deleted.
   */
  deleteFiles(relativePaths: string[]): Promise<Outcome<void>>;

  /**
   * Makes the planned changes of the player's files (see `PlayerFile.plannedChanges`), so its folders and
   * file names match the files' tags as the organizing settings say. How far it is shows in the status.
   * Fails with a plain reason when some files couldn't be changed.
   */
  organizeFiles(): Promise<Outcome<void>>;
}
