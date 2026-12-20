import type {
  HelperProgramId,
  HelperProgramsStatus,
} from "@shared/helper-programs/helper-programs";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { getPreloadApi } from "./preload-api-access";

/** Calls the listener with the helper programs' status, and again after every change. */
export function subscribeToHelperProgramsStatus(
  listener: (status: HelperProgramsStatus) => void,
): Unsubscribe {
  return getPreloadApi().helperPrograms.subscribeToStatus(listener);
}

/** Fetches a helper program now; its status tells how it goes. */
export function fetchHelperProgram(programId: HelperProgramId): Promise<void> {
  return getPreloadApi().helperPrograms.fetchProgram(programId);
}
