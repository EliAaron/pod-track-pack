import { ipcRenderer } from "electron";
import type { HelperProgramsStatus } from "@shared/helper-programs/helper-programs";
import {
  HELPER_PROGRAMS_CHANNELS,
  type HelperProgramsApi,
} from "@shared/helper-programs/helper-programs-ipc";
import { FollowedStatusChannel } from "./followed-status-channel";

const statusChannel = new FollowedStatusChannel<HelperProgramsStatus>(HELPER_PROGRAMS_CHANNELS);

/** Renderer side of the helper programs feature: forwards calls to the main process over IPC. */
export const helperProgramsApi: HelperProgramsApi = {
  subscribeToStatus: (listener) => statusChannel.subscribe(listener),
  fetchProgram: (programId) =>
    ipcRenderer.invoke(HELPER_PROGRAMS_CHANNELS.fetchProgram, programId) as Promise<void>,
};
