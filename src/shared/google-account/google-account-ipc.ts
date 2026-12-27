import type { Outcome } from "@shared/ipc/outcome";
import type { Unsubscribe } from "@shared/ipc/subscription";

/** IPC channel names for the Google account feature. */
export const GOOGLE_ACCOUNT_CHANNELS = {
  requestStatus: "google-account:request-status",
  statusChanged: "google-account:status-changed",
  signIn: "google-account:sign-in",
  cancelSignIn: "google-account:cancel-sign-in",
  disconnect: "google-account:disconnect",
} as const;

/**
 * How the app stands with the user's Google account: not signed in to it, signed in, or signed in until
 * Google ended that (e.g. the user took the permission back on Google's page).
 */
export type GoogleSignInState = "signedOut" | "signedIn" | "signInNeeded";

/** The user's Google account, as the pages show it. */
export interface GoogleAccountStatus {
  /** False in an app that was built without its registration with Google: it can't connect to Google Drive. */
  isOffered: boolean;
  signInState: GoogleSignInState;
  /** The account's e-mail address; empty while the app isn't signed in, or doesn't know it. */
  emailAddress: string;
  /** True while Google's page is open in the browser and its answer is waited for. */
  isSigningIn: boolean;
}

/** The status until it has arrived in a page. */
export const UNKNOWN_GOOGLE_ACCOUNT_STATUS: GoogleAccountStatus = {
  isOffered: false,
  signInState: "signedOut",
  emailAddress: "",
  isSigningIn: false,
};

/** The Google account whose Google Drive the app uses, available to the renderer. */
export interface GoogleAccountApi {
  /** Calls the listener with the account's status, and again after every change. */
  subscribeToStatus(listener: (status: GoogleAccountStatus) => void): Unsubscribe;

  /**
   * Has the user sign in on Google's page, which opens in the browser; settles once they did. Fails with a
   * plain reason when they refused, or didn't answer for long; giving it up with `cancelSignIn` is no failure.
   */
  signIn(): Promise<Outcome<void>>;

  /** Gives up waiting for the answer of Google's page. */
  cancelSignIn(): Promise<void>;

  /**
   * Gives the permission back to Google, and forgets the account. Fails with a plain reason, still
   * signed in, when Google can't be reached.
   */
  disconnect(): Promise<Outcome<void>>;
}
