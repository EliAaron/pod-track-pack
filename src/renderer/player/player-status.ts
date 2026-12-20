import { UNKNOWN_PLAYER_STATUS } from "@shared/player/player";
import { subscribeToPlayerStatus } from "@/platform/player";
import { createFollowedStatus } from "@/state/followed-status";

const followedPlayerStatus = createFollowedStatus(subscribeToPlayerStatus, UNKNOWN_PLAYER_STATUS);

/**
 * Returns the player's status, or the part of it that `select` picks, kept up to date with the main
 * process; the component redraws when what it returns changes. Until the player was looked for, the
 * status says so (`isKnown`).
 */
export const usePlayerStatus = followedPlayerStatus.useStatus;
