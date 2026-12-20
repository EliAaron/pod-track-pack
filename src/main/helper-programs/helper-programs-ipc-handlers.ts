import { ipcMain } from "electron";
import { z } from "zod";
import { HELPER_PROGRAM_IDS } from "@shared/helper-programs/helper-programs";
import { HELPER_PROGRAMS_CHANNELS } from "@shared/helper-programs/helper-programs-ipc";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { HelperPrograms } from "./helper-programs";

const helperProgramIdSchema = z.enum(HELPER_PROGRAM_IDS);

/** Registers the main-process handlers for the helper programs feature. */
export function registerHelperProgramsIpcHandlers(helperPrograms: HelperPrograms): void {
  registerStatusFollowers(helperPrograms, HELPER_PROGRAMS_CHANNELS);
  ipcMain.handle(HELPER_PROGRAMS_CHANNELS.fetchProgram, async (_event, programId: unknown) => {
    // A failure shows in the program's status, with its reason
    await helperPrograms.getProgramPath(helperProgramIdSchema.parse(programId)).catch(() => {});
  });
}
