import { z } from "zod";

/** The files that were last known to be in a library's folder in Google Drive, by their ids. */
interface KnownFolderFiles {
  folderId: string;
  fileIds: string[];
}

/** The stored files of one folder. */
export const knownFolderFilesSchema: z.ZodType<KnownFolderFiles, unknown> = z.object({
  folderId: z.string().min(1),
  fileIds: z.array(z.string().min(1)),
});

/** Where the list is kept between the app's runs. */
interface KnownDriveFileStorage {
  load(): KnownFolderFiles[];
  save(folders: readonly KnownFolderFiles[]): void;
}

/**
 * The files that were last known to be in the libraries' folders in Google Drive: one that is missing from a
 * later listing is asked for by itself before it counts as deleted.
 */
export class KnownDriveFiles {
  private folders: readonly KnownFolderFiles[];

  constructor(private readonly storage: KnownDriveFileStorage) {
    this.folders = storage.load();
  }

  /** Returns the ids of the files known to be in a folder. */
  read(folderId: string): readonly string[] {
    return this.folders.find((folder) => folder.folderId === folderId)?.fileIds ?? [];
  }

  /** Keeps the files of a folder, in place of those known before; none forgets the folder. */
  keep(folderId: string, fileIds: readonly string[]): void {
    if (JSON.stringify(fileIds) === JSON.stringify(this.read(folderId))) {
      return;
    }
    const otherFolders = this.folders.filter((folder) => folder.folderId !== folderId);
    this.folders =
      fileIds.length === 0 ? otherFolders : [...otherFolders, { folderId, fileIds: [...fileIds] }];
    this.storage.save(this.folders);
  }
}
