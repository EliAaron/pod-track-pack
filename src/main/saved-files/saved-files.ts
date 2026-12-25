import { randomUUID } from "node:crypto";
import { shell } from "electron";
import type { Download } from "@shared/downloads/download";
import {
  SAVED_FILE_FORMS,
  type SavedFile,
  type SavedFileForm,
} from "@shared/saved-files/saved-files-ipc";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { Listeners } from "../events/listeners";
import { PlainFailure } from "../failures/plain-failure";
import { moveToRecycleBin } from "../files/recycle-bin";
import { findEarlierSavedFiles } from "./earlier-saved-files";
import { findFilePresence } from "./file-presence";
import type { SavedFileStore } from "./saved-file-store";

const FILE_GONE_REASON = "The file was moved or deleted.";

/** What the saved files work with. */
interface SavedFilesDependencies {
  savedFileStore: SavedFileStore;
  /** The downloads, of which each that is saved for itself joins the list as it finishes. */
  downloadQueue: { subscribeToFinished(listener: (download: Download) => void): Unsubscribe };
  /** The app's own folders, whose files from before the list was kept join it once. */
  getOwnFolderPaths: () => string[];
}

/**
 * The files the app downloaded and saved for themselves, not for the MP3 library: a list kept between the
 * app's runs. A file that was deleted, moved, or renamed leaves the list; one whose folder is out of reach
 * is left out until it is back.
 */
export class SavedFiles {
  private readonly store: SavedFileStore;
  private readonly statusListeners = new Listeners<SavedFile[]>();
  /** The files that are where they were saved, as last looked, the latest first. */
  private filesThere: SavedFile[] = [];
  /** The files taken off the list last, for when that is undone. */
  private removedFiles: SavedFile[] = [];

  constructor(private readonly dependencies: SavedFilesDependencies) {
    this.store = dependencies.savedFileStore;
    dependencies.downloadQueue.subscribeToFinished((download) => void this.addDownload(download));
  }

  /** Reads which files are there; at the app's first run with the list, adds those saved before it. */
  async start(): Promise<void> {
    if (this.store.isNew) {
      const earlierFiles = await findEarlierSavedFiles(this.dependencies.getOwnFolderPaths());
      const listedPaths = new Set(this.store.getFiles().map((file) => file.filePath));
      this.store.saveFiles([
        ...earlierFiles.filter((file) => !listedPaths.has(file.filePath)),
        ...this.store.getFiles(),
      ]);
    }
    await this.refresh();
  }

  /** Returns the files that are where they were saved, as last looked, the latest first. */
  getStatus(): SavedFile[] {
    return this.filesThere;
  }

  /** Calls the listener with the files whenever they change. */
  readonly subscribeToStatus = this.statusListeners.subscribe;

  /** Looks again which files are where they were saved, and takes those that are gone off the list. */
  async refresh(): Promise<void> {
    const files = this.store.getFiles();
    const presences = new Map(
      await Promise.all(
        files.map(async (file) => [file.id, await findFilePresence(file.filePath)] as const),
      ),
    );
    const isGone = (file: SavedFile) => presences.get(file.id)?.kind === "gone";
    if (files.some(isGone)) {
      // The list may have changed while the files were looked for
      this.store.saveFiles(this.store.getFiles().filter((file) => !isGone(file)));
    }
    const filesThere = this.store.getFiles().flatMap((file) => {
      const presence = presences.get(file.id);
      return presence?.kind === "there" ? [{ ...file, sizeBytes: presence.sizeBytes }] : [];
    });
    this.showFiles(filesThere.reverse());
  }

  /** Opens a file in the program Windows opens its kind with. */
  async open(fileId: string): Promise<void> {
    const [file] = this.findFiles([fileId]);
    if (!file || (await findFilePresence(file.filePath)).kind !== "there") {
      await this.refresh();
      throw new PlainFailure(FILE_GONE_REASON);
    }
    const failureMessage = await shell.openPath(file.filePath);
    if (failureMessage !== "") {
      throw new PlainFailure(`Windows couldn't open the file: ${failureMessage}`);
    }
  }

  /** Takes files off the list; the files themselves stay where they are. */
  async removeFromList(fileIds: readonly string[]): Promise<void> {
    this.removedFiles = this.findFiles(fileIds);
    this.store.saveFiles(this.store.getFiles().filter((file) => !fileIds.includes(file.id)));
    await this.refresh();
  }

  /** Puts the files taken off the list last back in their places. */
  async undoRemoval(): Promise<void> {
    const files = [...this.store.getFiles(), ...this.removedFiles];
    this.removedFiles = [];
    this.store.saveFiles(
      files.sort((first, second) => first.savedAt.localeCompare(second.savedAt)),
    );
    await this.refresh();
  }

  /** Moves files to the Recycle Bin; fails plainly when some couldn't be. */
  async delete(fileIds: readonly string[]): Promise<void> {
    const notDeletedCount = await moveToRecycleBin(
      this.findFiles(fileIds).map((file) => file.filePath),
    );
    await this.refresh();
    if (notDeletedCount > 0) {
      throw new PlainFailure(
        notDeletedCount === 1
          ? "1 file couldn't be deleted. It may be open in another program."
          : `${notDeletedCount} files couldn't be deleted. They may be open in another program.`,
      );
    }
  }

  /** Adds a finished download, unless its file is for the MP3 library. */
  private async addDownload(download: Download): Promise<void> {
    const { filePath, form } = download;
    if (filePath === null || !isSavedFileForm(form)) {
      return;
    }
    const savedFile: SavedFile = {
      id: randomUUID(),
      title: download.title,
      pageUrl: download.pageUrl,
      form,
      formatLabel: describeFormat(download),
      filePath,
      sizeBytes: 0,
      savedAt: new Date().toISOString(),
    };
    const otherFiles = this.store.getFiles().filter((file) => file.filePath !== filePath);
    this.store.saveFiles([...otherFiles, savedFile]);
    await this.refresh();
  }

  private findFiles(fileIds: readonly string[]): SavedFile[] {
    return this.store.getFiles().filter((file) => fileIds.includes(file.id));
  }

  /** Keeps the files that are there and tells the listeners, unless nothing is different. */
  private showFiles(filesThere: SavedFile[]): void {
    if (JSON.stringify(filesThere) !== JSON.stringify(this.filesThere)) {
      this.filesThere = filesThere;
      this.statusListeners.notify(filesThere);
    }
  }
}

/** Returns a finished download's format; empty for a linked file whose type isn't known. */
function describeFormat({ form, qualityLabel }: Download): string {
  return form === "mp3File" ? "MP3" : (qualityLabel ?? "");
}

function isSavedFileForm(form: Download["form"]): form is SavedFileForm {
  return SAVED_FILE_FORMS.some((savedFileForm) => savedFileForm === form);
}
