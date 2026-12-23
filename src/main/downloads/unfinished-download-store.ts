import { z } from "zod";
import { JsonListFile } from "../storage/json-list-file";
import { downloadRequestSchema, type DownloadRequest } from "./download-request";

/** A download that hasn't ended, as it is kept between the app's runs. */
export interface UnfinishedDownload {
  id: string;
  request: DownloadRequest;
  /** The folder that holds what arrived of it, by its name among the downloads' folders. */
  folderName: string;
  /** True when the user paused it: it then waits for the user in the next run too. */
  isPaused: boolean;
  /** How long it was worked on so far. */
  workedMilliseconds: number;
  /** How far it was (see `Download`). */
  progress: {
    fetchedFraction: number | null;
    receivedBytes: number;
    totalBytes: number | null;
    convertedFraction: number | null;
  };
}

/** What a download's folder may be called, so its name never leads out of the downloads' folder. */
const FOLDER_NAME_PATTERN = /^[\w-]+$/;

const fractionSchema = z.number().min(0).max(1).nullable().catch(null);

const unfinishedDownloadSchema: z.ZodType<UnfinishedDownload, unknown> = z.object({
  id: z.string().min(1),
  request: downloadRequestSchema,
  folderName: z.string().regex(FOLDER_NAME_PATTERN),
  isPaused: z.boolean().catch(false),
  workedMilliseconds: z.number().nonnegative().catch(0),
  progress: z.object({
    fetchedFraction: fractionSchema,
    receivedBytes: z.number().nonnegative().catch(0),
    totalBytes: z.number().nonnegative().nullable().catch(null),
    convertedFraction: fractionSchema,
  }),
});

/** Creates the file that keeps the unfinished downloads between the app's runs, in their order. */
export function createUnfinishedDownloadStore(filePath: string): JsonListFile<UnfinishedDownload> {
  return new JsonListFile(filePath, "Unfinished downloads", unfinishedDownloadSchema);
}
