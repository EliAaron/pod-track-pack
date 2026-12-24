import type {
  AppUpdateStatus,
  UpdateProblem,
  UpdatesUnavailableReason,
} from "@shared/app-updates/app-updates-ipc";
import { formatTimeOfDay } from "@/format/formats";

/** Why this copy of the app doesn't update itself. */
const UNAVAILABLE_TEXTS: Record<UpdatesUnavailableReason, string> = {
  development: "Development run: only the installed app updates.",
  portable: "Portable app: no updates.",
};

/** What went wrong while looking for or downloading an update. */
const UPDATE_PROBLEM_TEXTS: Record<UpdateProblem, string> = {
  unreachable: "GitHub unreachable. Check the internet connection.",
  noReleases: "No released version yet.",
  incompleteRelease: "Newest release is incomplete. Checked again later.",
  failed: "Update check failed. Try again later.",
};

/** What Windows does as an update of an app installed for all users installs. */
export const ALL_USERS_INSTALL_NOTE = "Windows asks for permission to install.";

/** Where the updates are at, in a few words. */
export function describeUpdateStatus(status: AppUpdateStatus): string {
  switch (status.state) {
    case "unavailable":
      return UNAVAILABLE_TEXTS[status.reason];
    case "idle":
      return "Not checked yet.";
    case "checking":
      return "Checking…";
    case "upToDate":
      return `Up to date. Checked at ${formatTimeOfDay(status.checkedAtMilliseconds)}.`;
    case "available":
      return `Version ${status.version} available.`;
    case "downloading":
      return describeDownload(status.version, status.percent);
    case "ready":
      return `Version ${status.version} ready. Installs on quit.`;
    case "failed":
      return UPDATE_PROBLEM_TEXTS[status.problem];
  }
}

/**
 * A download under way. Its first part can take minutes (e.g. a network filter checking the whole file
 * before passing any of it), so 0% says it is starting instead of showing a number that stands still.
 */
function describeDownload(version: string, percent: number): string {
  return percent > 0
    ? `Downloading version ${version}: ${percent}%`
    : `Downloading version ${version}: starting (can take a few minutes)`;
}
