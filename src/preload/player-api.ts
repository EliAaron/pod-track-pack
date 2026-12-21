import { ipcRenderer } from "electron";
import type { Outcome } from "@shared/ipc/outcome";
import type { PlayerAlbum, PlayerStatus } from "@shared/player/player";
import { PLAYER_CHANNELS, type PlayerApi } from "@shared/player/player-ipc";
import { FollowedStatusChannel } from "./followed-status-channel";

const playerStatusChannel = new FollowedStatusChannel<PlayerStatus>({
  requestStatus: PLAYER_CHANNELS.requestStatus,
  statusChanged: PLAYER_CHANNELS.statusChanged,
});

/** Renderer side of the player feature: forwards calls to the main process over IPC. */
export const playerApi: PlayerApi = {
  subscribeToStatus: (listener) => playerStatusChannel.subscribe(listener),
  chooseFolder: () => ipcRenderer.invoke(PLAYER_CHANNELS.chooseFolder) as Promise<Outcome<void>>,
  sendWaitingFiles: () => ipcRenderer.invoke(PLAYER_CHANNELS.sendWaitingFiles) as Promise<void>,
  listAlbums: () => ipcRenderer.invoke(PLAYER_CHANNELS.listAlbums) as Promise<PlayerAlbum[]>,
  deleteFiles: (relativePaths) =>
    ipcRenderer.invoke(PLAYER_CHANNELS.deleteFiles, relativePaths) as Promise<Outcome<void>>,
  organizeFiles: () => ipcRenderer.invoke(PLAYER_CHANNELS.organizeFiles) as Promise<Outcome<void>>,
};
