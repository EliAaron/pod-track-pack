import type {
  HelperProgramId,
  HelperProgramsStatus,
} from "@shared/helper-programs/helper-programs";
import type { Unsubscribe } from "@shared/ipc/subscription";

/** IPC channel names of the helper programs feature. */
export const HELPER_PROGRAMS_CHANNELS = {
  requestStatus: "helper-programs:request-status",
  statusChanged: "helper-programs:status-changed",
  fetchProgram: "helper-programs:fetch-program",
} as const;

/** API of the helper programs feature, exposed to the renderer by the preload script. */
export interface HelperProgramsApi {
  /** Calls the listener with the helper programs' status, and again after every change. */
  subscribeToStatus(listener: (status: HelperProgramsStatus) => void): Unsubscribe;

  /** Fetches a helper program now, instead of when it is first needed; its status tells how it goes. */
  fetchProgram(programId: HelperProgramId): Promise<void>;
}
