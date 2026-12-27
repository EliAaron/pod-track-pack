import type { GoogleAccountStatus } from "@shared/google-account/google-account-ipc";
import type { Outcome } from "@shared/ipc/outcome";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { getPreloadApi } from "./preload-api-access";

/** Calls the listener with how the app stands with the user's Google account, and again after every change. */
export function subscribeToGoogleAccountStatus(
  listener: (status: GoogleAccountStatus) => void,
): Unsubscribe {
  return getPreloadApi().googleAccount.subscribeToStatus(listener);
}

/**
 * Has the user sign in on Google's page, which opens in the browser; settles once they did, or it was
 * given up with `cancelGoogleSignIn`. Fails with the reason they aren't signed in, in plain words.
 */
export function signInToGoogle(): Promise<Outcome<void>> {
  return getPreloadApi().googleAccount.signIn();
}

/** Gives up waiting for the answer of Google's page. */
export function cancelGoogleSignIn(): Promise<void> {
  return getPreloadApi().googleAccount.cancelSignIn();
}

/**
 * Gives the permission to use Google Drive back, and forgets the account. Fails with the reason it can't be
 * given back now, in plain words.
 */
export function disconnectGoogleAccount(): Promise<Outcome<void>> {
  return getPreloadApi().googleAccount.disconnect();
}
