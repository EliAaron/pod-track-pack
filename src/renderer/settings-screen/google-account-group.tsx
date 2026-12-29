import { CutOffText } from "@/components/cut-off-text";
import { ConfirmButton } from "@/components/confirm-button";
import { SettingNote } from "@/components/setting-note";
import { useGoogleAccountStatus } from "@/google-account/google-account-status";
import { GoogleSignInButton } from "@/google-account/google-sign-in-button";
import { usePlainRequest } from "@/hooks/use-plain-request";
import { disconnectGoogleAccount } from "@/platform/google-account";
import { SettingFailure } from "@/components/setting-failure";
import { SettingsGroup } from "./settings-page";

/**
 * The Google account whose Google Drive the app uses, with signing in to it and disconnecting it; nothing in
 * an app that can't connect to Google Drive.
 */
export function GoogleAccountGroup() {
  const { isOffered, signInState, emailAddress } = useGoogleAccountStatus();
  const { follow, failureReason } = usePlainRequest("The account couldn't be disconnected.");
  if (!isOffered) {
    return null;
  }
  return (
    <SettingsGroup title="Google account">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <span key={signInState} className="min-w-0 animate-in duration-standard fade-in">
          <CutOffText
            text={signInState === "signedOut" ? "Not signed in" : emailAddress || "Signed in"}
            direction="ltr"
          />
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {signInState !== "signedIn" && <GoogleSignInButton className="items-end" />}
          {signInState !== "signedOut" && (
            <ConfirmButton
              label="Disconnect. Files stay in Google Drive."
              confirmationText="Click again to confirm"
              onConfirm={() => follow(disconnectGoogleAccount())}
              className="h-8 px-2.5"
            >
              Disconnect
            </ConfirmButton>
          )}
        </span>
      </div>
      <SettingFailure reason={failureReason} />
      <SettingNote>
        {signInState === "signInNeeded"
          ? "Google asks for a new sign-in."
          : "The app can only access files it creates in Google Drive."}
      </SettingNote>
    </SettingsGroup>
  );
}
