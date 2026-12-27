import { ipcRenderer } from "electron";
import {
  GOOGLE_ACCOUNT_CHANNELS,
  type GoogleAccountApi,
  type GoogleAccountStatus,
} from "@shared/google-account/google-account-ipc";
import type { Outcome } from "@shared/ipc/outcome";
import { FollowedStatusChannel } from "./followed-status-channel";

const googleAccountStatusChannel = new FollowedStatusChannel<GoogleAccountStatus>({
  requestStatus: GOOGLE_ACCOUNT_CHANNELS.requestStatus,
  statusChanged: GOOGLE_ACCOUNT_CHANNELS.statusChanged,
});

/** Renderer side of the Google account feature: forwards calls to the main process over IPC. */
export const googleAccountApi: GoogleAccountApi = {
  subscribeToStatus: (listener) => googleAccountStatusChannel.subscribe(listener),
  signIn: () => ipcRenderer.invoke(GOOGLE_ACCOUNT_CHANNELS.signIn) as Promise<Outcome<void>>,
  cancelSignIn: () => ipcRenderer.invoke(GOOGLE_ACCOUNT_CHANNELS.cancelSignIn) as Promise<void>,
  disconnect: () =>
    ipcRenderer.invoke(GOOGLE_ACCOUNT_CHANNELS.disconnect) as Promise<Outcome<void>>,
};
