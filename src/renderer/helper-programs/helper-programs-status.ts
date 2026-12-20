import type { HelperProgramsStatus } from "@shared/helper-programs/helper-programs";
import { subscribeToHelperProgramsStatus } from "@/platform/helper-programs";
import { createFollowedStatus } from "@/state/followed-status";

const helperProgramsStatus = createFollowedStatus<HelperProgramsStatus>(
  subscribeToHelperProgramsStatus,
  [],
);

/** Returns the helper programs' status, in the order Settings lists them. */
export const useHelperProgramsStatus = helperProgramsStatus.useStatus;
