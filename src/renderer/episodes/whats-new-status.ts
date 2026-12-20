import type { WhatsNewStatus } from "@shared/episodes/episodes-ipc";
import { subscribeToWhatsNew } from "@/platform/episodes";
import { createFollowedStatus } from "@/state/followed-status";

const whatsNewStatus = createFollowedStatus<WhatsNewStatus>(subscribeToWhatsNew, {
  isChecking: false,
  lastCheckedAt: null,
  groups: [],
  failures: [],
});

/** Returns what is new on the channels, and how the checking stands. */
export const useWhatsNewStatus = whatsNewStatus.useStatus;

/** Returns true once what is new has arrived from the main process. */
export const useHasWhatsNewArrived = whatsNewStatus.useHasArrived;
