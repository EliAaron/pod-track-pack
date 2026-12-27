/**
 * What Google knows the app by, as its owner registered it there (`docs/guides/google-drive-registration.md`).
 * Every installed app holds it, so it is no secret: it opens nobody's Google Drive by itself.
 */
export interface GoogleRegistration {
  /** By this a user signs in, for the libraries in their own Google Drive. */
  client: GoogleClientRegistration;
  /** By this the app reads what others share by a link, in nobody's name. */
  apiKey: string;
}

/** What Google knows the app by when a user signs in. */
export interface GoogleClientRegistration {
  clientId: string;
  /** Goes with the id when a permission is asked for or renewed. */
  clientSecret: string;
}

/** Put in its place when the app is built (`electron.vite.config.ts`); null in an app built without it. */
declare const BUILT_IN_GOOGLE_REGISTRATION: GoogleRegistration | null;

/** Returns the registration the app was built with; null when it was built without one. */
export function readGoogleRegistration(): GoogleRegistration | null {
  return BUILT_IN_GOOGLE_REGISTRATION;
}
