import type { Outcome } from "@shared/ipc/outcome";
import type { PlayerAlbum, PlayerStatus } from "@shared/player/player";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { getPreloadApi } from "./preload-api-access";

/** Calls the listener with the player's status, and again after every change. */
export function subscribeToPlayerStatus(listener: (status: PlayerStatus) => void): Unsubscribe {
  return getPreloadApi().player.subscribeToStatus(listener);
}

/**
 * Lets the user pick the player's folder in a folder dialog. Fails with the reason the picked folder
 * can't be used, in plain words; picking nothing is no failure.
 */
export function choosePlayerFolder(): Promise<Outcome<void>> {
  return getPreloadApi().player.chooseFolder();
}

/** Sends the waiting files to the player; how it goes and how it ended show in the player's status. */
export function sendWaitingFilesToPlayer(): Promise<void> {
  return getPreloadApi().player.sendWaitingFiles();
}

/** Returns what is in the player's folder, by album; nothing while the player isn't plugged in. */
export function listPlayerAlbums(): Promise<PlayerAlbum[]> {
  return getPreloadApi().player.listAlbums();
}

/**
 * Deletes files from the player, named by their paths below its folder. Fails with the reason some
 * couldn't be deleted, in plain words.
 */
export function deletePlayerFiles(relativePaths: string[]): Promise<Outcome<void>> {
  return getPreloadApi().player.deleteFiles(relativePaths);
}

/**
 * Moves the files that lie outside their album's folder into it. Fails with the reason some couldn't be
 * moved, in plain words.
 */
export function organizePlayerFiles(): Promise<Outcome<void>> {
  return getPreloadApi().player.organizeFiles();
}
