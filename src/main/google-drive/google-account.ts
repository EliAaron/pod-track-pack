import { safeStorage } from "electron";
import { z } from "zod";
import type {
  GoogleAccountStatus,
  GoogleSignInState,
} from "@shared/google-account/google-account-ipc";
import { completeObject } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import { Listeners } from "../events/listeners";
import { PlainFailure } from "../failures/plain-failure";
import { fetchWebJson } from "../network/web-requests";
import type { SettingsStore } from "../settings/settings-store";
import { askForSignIn } from "./browser-sign-in";
import type { GoogleAddresses } from "./google-addresses";
import {
  GooglePermissions,
  OWN_FILES_SCOPE,
  PermissionEnded,
  type GoogleAccess,
} from "./google-permissions";
import type { GoogleClientRegistration } from "./google-registration";
import type { GoogleAuthorization } from "./google-requests";

/** How long before its end an access is renewed, so that it doesn't end on the way to Google. */
const RENEWED_BEFORE_END_MILLISECONDS = 2 * 60 * 1000;

/** What is kept of the account between the app's runs. Only the main process reads and writes this section. */
const GOOGLE_ACCOUNT_SETTINGS = defineSettingsSection(
  "googleAccount",
  completeObject({
    /** The lasting permission, encrypted by Windows for this user, in Base64; empty while there is none. */
    encryptedPermission: z.string().catch(""),
    emailAddress: z.string().catch(""),
  }),
);

const ABOUT_ANSWER_SCHEMA = z.object({ user: z.object({ emailAddress: z.string() }) });

/** What the Google account works with. */
interface GoogleAccountDependencies {
  settingsStore: SettingsStore;
  /** Null in an app that was built without it. */
  registration: GoogleClientRegistration | null;
  addresses: GoogleAddresses;
}

/**
 * The user's Google account, whose Google Drive the app uses: signs in to it and out of it, keeps the
 * permission that the user gave, and speaks for them in the requests to Google Drive.
 */
export class GoogleAccount implements GoogleAuthorization {
  private readonly statusListeners = new Listeners<GoogleAccountStatus>();
  private readonly permissions: GooglePermissions | null;
  /** The lasting permission; null while the user hasn't given one. */
  private refreshToken: string | null;
  /** What the requests are made with now; null until it is first needed, and once Google refused it. */
  private access: GoogleAccess | null = null;
  private runningRenewal: Promise<GoogleAccess> | null = null;
  /** Gives up the sign-in that waits for Google's page; null while none does. */
  private runningSignIn: AbortController | null = null;
  private isPermissionEnded = false;

  constructor(private readonly dependencies: GoogleAccountDependencies) {
    const { registration, addresses } = dependencies;
    this.permissions = registration && new GooglePermissions(registration, addresses);
    this.refreshToken = decryptPermission(this.loadKept().encryptedPermission);
  }

  getStatus(): GoogleAccountStatus {
    return {
      isOffered: this.permissions !== null,
      signInState: this.readSignInState(),
      emailAddress: this.loadKept().emailAddress,
      isSigningIn: this.runningSignIn !== null,
    };
  }

  /** Calls the listener with the status whenever it changes. */
  readonly subscribeToStatus = this.statusListeners.subscribe;

  /**
   * Has the user sign in on Google's page in the browser, to the account from then on; one that waits
   * already is given up for it. Fails plainly when they refuse, or don't answer for long. Giving it up
   * (`cancelSignIn`) is no failure.
   */
  async signIn(): Promise<void> {
    const { registration, addresses } = this.dependencies;
    if (registration === null || this.permissions === null) {
      throw new PlainFailure("This version of the app can't connect to Google Drive.");
    }
    this.cancelSignIn();
    const signIn = new AbortController();
    this.runningSignIn = signIn;
    this.tellStatus();
    try {
      const answer = await askForSignIn(
        {
          signInPage: addresses.signInPage,
          clientId: registration.clientId,
          scope: OWN_FILES_SCOPE,
          suggestedAccount: this.loadKept().emailAddress,
        },
        signIn.signal,
      );
      const { refreshToken, access } = await this.permissions.take(answer);
      const emailAddress = await this.readEmailAddress(access);
      // It may have been given up meanwhile
      signIn.signal.throwIfAborted();
      this.usePermission(refreshToken, emailAddress);
      this.access = access;
    } catch (error) {
      if (!signIn.signal.aborted) {
        throw error;
      }
    } finally {
      if (this.runningSignIn === signIn) {
        this.runningSignIn = null;
      }
      this.tellStatus();
    }
  }

  /** Gives up waiting for the answer of Google's page. */
  cancelSignIn(): void {
    this.runningSignIn?.abort();
    this.runningSignIn = null;
    this.tellStatus();
  }

  /**
   * Gives the permission back to Google, and forgets the account. Fails plainly, still signed in, when
   * Google can't be reached.
   */
  async disconnect(): Promise<void> {
    if (this.refreshToken !== null && this.permissions !== null) {
      await this.permissions.giveBack(this.refreshToken);
    }
    this.usePermission(null, "");
    this.tellStatus();
  }

  async getHeaders(): Promise<Record<string, string>> {
    const { accessToken } = await this.getAccess();
    return { authorization: `Bearer ${accessToken}` };
  }

  noteRefused(): void {
    this.access = null;
  }

  /** Returns access that holds for now, renewed where it is about to end. */
  private getAccess(): Promise<GoogleAccess> {
    if (
      this.access !== null &&
      this.access.endsAtMilliseconds - Date.now() > RENEWED_BEFORE_END_MILLISECONDS
    ) {
      return Promise.resolve(this.access);
    }
    this.runningRenewal ??= this.renewAccess().finally(() => {
      this.runningRenewal = null;
    });
    return this.runningRenewal;
  }

  private async renewAccess(): Promise<GoogleAccess> {
    const { refreshToken } = this;
    if (refreshToken === null || this.permissions === null) {
      throw new PlainFailure("Not signed in to Google.");
    }
    // False once the user signed in again meanwhile, maybe to another account
    const isStillUsed = () => refreshToken === this.refreshToken;
    try {
      const access = await this.permissions.renew(refreshToken);
      if (isStillUsed()) {
        this.access = access;
      }
      return access;
    } catch (error) {
      if (error instanceof PermissionEnded && isStillUsed()) {
        this.isPermissionEnded = true;
        this.tellStatus();
      }
      throw error;
    }
  }

  private readSignInState(): GoogleSignInState {
    if (this.refreshToken === null) {
      return "signedOut";
    }
    return this.isPermissionEnded ? "signInNeeded" : "signedIn";
  }

  /** Uses a lasting permission of an account from now on, and keeps it; null for none. */
  private usePermission(refreshToken: string | null, emailAddress: string): void {
    this.refreshToken = refreshToken;
    this.access = null;
    this.isPermissionEnded = false;
    this.dependencies.settingsStore.saveSection(GOOGLE_ACCOUNT_SETTINGS, {
      encryptedPermission:
        refreshToken === null ? "" : safeStorage.encryptString(refreshToken).toString("base64"),
      emailAddress,
    });
  }

  private loadKept() {
    return this.dependencies.settingsStore.loadSection(GOOGLE_ACCOUNT_SETTINGS);
  }

  /** Asks Google Drive whose it is. */
  private async readEmailAddress({ accessToken }: GoogleAccess): Promise<string> {
    const { drive } = this.dependencies.addresses;
    const answer = await fetchWebJson(`${drive}/about?fields=user(emailAddress)`, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    return ABOUT_ANSWER_SCHEMA.safeParse(answer).data?.user.emailAddress ?? "";
  }

  private tellStatus(): void {
    this.statusListeners.notify(this.getStatus());
  }
}

/** Returns a kept permission; null for none, and for one that another Windows user kept. */
function decryptPermission(encryptedPermission: string): string | null {
  if (encryptedPermission === "") {
    return null;
  }
  try {
    return safeStorage.decryptString(Buffer.from(encryptedPermission, "base64"));
  } catch (error) {
    console.warn("The kept permission of Google could not be decrypted.", error);
    return null;
  }
}
