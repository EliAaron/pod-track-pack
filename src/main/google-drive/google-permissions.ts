import { z } from "zod";
import { PlainFailure } from "../failures/plain-failure";
import { fetchWebText } from "../network/web-requests";
import type { SignInAnswer } from "./browser-sign-in";
import type { GoogleAddresses } from "./google-addresses";
import { parseGoogleAnswer } from "./google-answers";
import { toGoogleFailure } from "./google-failures";
import type { GoogleClientRegistration } from "./google-registration";

/** Google's narrow permission: for the files the app itself puts in Google Drive, and no others. */
export const OWN_FILES_SCOPE = "https://www.googleapis.com/auth/drive.file";

/** The statuses that Google refuses with; its answer says why. */
const REFUSAL_STATUSES = [400, 401, 403] as const;

/** What the requests to Google Drive are made with, for about an hour. */
export interface GoogleAccess {
  accessToken: string;
  endsAtMilliseconds: number;
}

/** A permission as the user just gave it. */
interface GivenPermission {
  /** The lasting part, by which the access is renewed. */
  refreshToken: string;
  access: GoogleAccess;
}

/** Thrown when Google doesn't take a kept permission any more: the user has to sign in again. */
export class PermissionEnded extends PlainFailure {}

/* eslint-disable @typescript-eslint/naming-convention -- Google's own names */
const ACCESS_ANSWER_SCHEMA = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
  refresh_token: z.string().min(1).optional(),
  scope: z.string().optional(),
});
/* eslint-enable @typescript-eslint/naming-convention */

const REFUSAL_ANSWER_SCHEMA = z.object({ error: z.string() });

/** Takes, renews, and gives back the permission that a user gave the app on Google's page. */
export class GooglePermissions {
  constructor(
    private readonly registration: GoogleClientRegistration,
    private readonly addresses: Pick<GoogleAddresses, "permission" | "permissionReturn">,
  ) {}

  /** Takes the permission that the answer of Google's page stands for. */
  async take({ code, codeVerifier, redirectAddress }: SignInAnswer): Promise<GivenPermission> {
    const answer = await this.askForAccess([
      ["grant_type", "authorization_code"],
      ["code", code],
      ["code_verifier", codeVerifier],
      ["redirect_uri", redirectAddress],
    ]);
    // The page lets the user sign in and leave the permission itself out
    if (answer.scope !== undefined && !answer.scope.split(" ").includes(OWN_FILES_SCOPE)) {
      throw new PlainFailure("Google Drive access wasn't allowed: tick it on Google's page.");
    }
    if (answer.refresh_token === undefined) {
      throw new PlainFailure("Google gave no lasting permission. Try again.");
    }
    return { refreshToken: answer.refresh_token, access: toAccess(answer) };
  }

  /** Returns new access for a kept permission. Fails with `PermissionEnded` when Google ended it. */
  async renew(refreshToken: string): Promise<GoogleAccess> {
    const answer = await this.askForAccess([
      ["grant_type", "refresh_token"],
      ["refresh_token", refreshToken],
    ]);
    return toAccess(answer);
  }

  /** Gives a kept permission back to Google: nobody can use it from then on. One that has ended is no failure. */
  async giveBack(refreshToken: string): Promise<void> {
    const url = `${this.addresses.permissionReturn}?token=${encodeURIComponent(refreshToken)}`;
    // Google refuses a permission that has ended already
    await fetchWebText(url, { method: "POST", acceptedStatuses: REFUSAL_STATUSES });
  }

  private async askForAccess(
    parameters: readonly [name: string, value: string][],
  ): Promise<z.output<typeof ACCESS_ANSWER_SCHEMA>> {
    const { clientId, clientSecret } = this.registration;
    const { text } = await fetchWebText(this.addresses.permission, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams([
        ["client_id", clientId],
        ["client_secret", clientSecret],
        ...parameters,
      ]).toString(),
      acceptedStatuses: REFUSAL_STATUSES,
    }).catch((error: unknown) => {
      throw toGoogleFailure(error);
    });
    const answer = parseGoogleAnswer(text);
    const access = ACCESS_ANSWER_SCHEMA.safeParse(answer);
    if (!access.success) {
      throw createRefusal(REFUSAL_ANSWER_SCHEMA.safeParse(answer).data?.error);
    }
    return access.data;
  }
}

function toAccess(answer: z.output<typeof ACCESS_ANSWER_SCHEMA>): GoogleAccess {
  return {
    accessToken: answer.access_token,
    endsAtMilliseconds: Date.now() + answer.expires_in * 1000,
  };
}

/** Returns the failure for what Google refused an access with, e.g. "invalid_grant". */
function createRefusal(reason: string | undefined): PlainFailure {
  return reason === "invalid_grant"
    ? new PermissionEnded("Google asks for a new sign-in.")
    : new PlainFailure(`Google refused the sign-in (${reason ?? "unknown answer"}).`);
}
