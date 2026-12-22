import { z } from "zod";
import { completeObject, listOfValid } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import type { SettingsStore } from "../settings/settings-store";
import type { WaitingFile } from "./waiting-files";

/** A sent file as it is remembered: which file it was, and the size and time it had when sent. */
const SENT_FILE_SCHEMA = z.object({
  /** The file's path below the waiting folder, e.g. "Health\2026-12-19 Sleep.mp3". */
  relativePath: z.string().min(1),
  sizeBytes: z.number(),
  modifiedAtMilliseconds: z.number(),
});

/** The sent files whose copies stay on the computer. Only the main process reads and writes it. */
const SENT_FILES_SETTINGS = defineSettingsSection(
  "mp3LibrarySentFiles",
  completeObject({ files: listOfValid(SENT_FILE_SCHEMA).catch([]) }),
);

/**
 * Remembers which files in the waiting folder were already sent to the MP3 library, for when their copies
 * stay on the computer (a setting): those don't wait any more, and aren't sent again. A file downloaded
 * again is a new file (another size or time), so it waits again.
 */
export class SentFilesRecord {
  constructor(private readonly settingsStore: SettingsStore) {}

  /**
   * Returns the files that weren't sent yet, and forgets the sent ones that are no longer in the waiting
   * folder.
   */
  leaveOutSent(files: readonly WaitingFile[]): WaitingFile[] {
    const sentFiles = this.settingsStore.loadSection(SENT_FILES_SETTINGS).files;
    if (sentFiles.length === 0) {
      return [...files];
    }
    const fileKeys = new Set(files.map(createWaitingFileKey));
    const sentFilesStillThere = sentFiles.filter((sentFile) => fileKeys.has(createKey(sentFile)));
    // Nothing listed may mean the waiting folder is out of reach for a moment: nothing is forgotten then
    if (files.length > 0 && sentFilesStillThere.length < sentFiles.length) {
      this.settingsStore.saveSection(SENT_FILES_SETTINGS, { files: sentFilesStillThere });
    }
    const sentKeys = new Set(sentFilesStillThere.map(createKey));
    return files.filter((file) => !sentKeys.has(createWaitingFileKey(file)));
  }

  /** Remembers a file as sent. */
  noteSent(file: WaitingFile): void {
    const { files } = this.settingsStore.loadSection(SENT_FILES_SETTINGS);
    const sentFile = {
      relativePath: createRelativePath(file),
      sizeBytes: file.sizeBytes,
      modifiedAtMilliseconds: file.modifiedAtMilliseconds,
    };
    this.settingsStore.saveSection(SENT_FILES_SETTINGS, { files: [...files, sentFile] });
  }
}

function createRelativePath(file: WaitingFile): string {
  return `${file.albumFolderName}\\${file.name}`;
}

function createWaitingFileKey(file: WaitingFile): string {
  return createKey({
    relativePath: createRelativePath(file),
    sizeBytes: file.sizeBytes,
    modifiedAtMilliseconds: file.modifiedAtMilliseconds,
  });
}

/** One text that is the same for the same file with the same size and time. */
function createKey(sentFile: z.output<typeof SENT_FILE_SCHEMA>): string {
  return `${sentFile.relativePath}|${sentFile.sizeBytes}|${sentFile.modifiedAtMilliseconds}`;
}
