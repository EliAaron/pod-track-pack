import {
  UNKNOWN_GOOGLE_ACCOUNT_STATUS,
  type GoogleAccountStatus,
} from "@shared/google-account/google-account-ipc";
import { subscribeToGoogleAccountStatus } from "@/platform/google-account";
import { createFollowedStatus } from "@/state/followed-status";

const followedStatus = createFollowedStatus<GoogleAccountStatus>(
  subscribeToGoogleAccountStatus,
  UNKNOWN_GOOGLE_ACCOUNT_STATUS,
);

/** Returns how the app stands with the user's Google account, kept up to date with the main process. */
export function useGoogleAccountStatus(): GoogleAccountStatus {
  return followedStatus.useStatus();
}
