import { ipcMain } from "electron";
import { GOOGLE_ACCOUNT_CHANNELS } from "@shared/google-account/google-account-ipc";
import { toOutcome } from "../ipc/outcome";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { GoogleAccount } from "./google-account";

/** Answers the pages' requests about the user's Google account, and sends them its status on every change. */
export function registerGoogleAccountIpcHandlers(googleAccount: GoogleAccount): void {
  registerStatusFollowers(googleAccount, {
    requestStatus: GOOGLE_ACCOUNT_CHANNELS.requestStatus,
    statusChanged: GOOGLE_ACCOUNT_CHANNELS.statusChanged,
  });
  ipcMain.handle(GOOGLE_ACCOUNT_CHANNELS.signIn, () => toOutcome(() => googleAccount.signIn()));
  ipcMain.handle(GOOGLE_ACCOUNT_CHANNELS.cancelSignIn, () => googleAccount.cancelSignIn());
  ipcMain.handle(GOOGLE_ACCOUNT_CHANNELS.disconnect, () =>
    toOutcome(() => googleAccount.disconnect()),
  );
}
