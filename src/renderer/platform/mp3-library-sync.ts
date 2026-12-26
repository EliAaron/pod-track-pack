import type {
  FileTransferRequest,
  LibrarySyncRequest,
} from "@shared/mp3-library-sync/mp3-library-sync-ipc";
import { getPreloadApi } from "./preload-api-access";

/**
 * Brings two MP3 libraries in line, as far as the plan that was shown is still right. How far it is and
 * what it couldn't do show in the status of both.
 */
export function syncMp3Libraries(request: LibrarySyncRequest): Promise<void> {
  return getPreloadApi().mp3LibrarySync.syncLibraries(request);
}

/**
 * Copies files to another MP3 library, or moves them there. How far it is and what it couldn't do show in
 * the status of both.
 */
export function transferMp3LibraryFiles(request: FileTransferRequest): Promise<void> {
  return getPreloadApi().mp3LibrarySync.transferFiles(request);
}
