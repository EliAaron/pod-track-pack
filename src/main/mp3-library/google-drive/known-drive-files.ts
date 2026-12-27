import { z } from "zod";
import type { FileIdentity } from "@shared/mp3-library/file-key";
import { listOfValid } from "@shared/settings/setting-schemas";

/** A file that was last known to be in a library's folder in Google Drive. */
export interface KnownDriveFile extends FileIdentity {
  /** Its id in Google Drive. */
  id: string;
}

/** The files that were last known to be in one library's folder. */
interface KnownFolderFiles {
  folderId: string;
  files: KnownDriveFile[];
}

/** The stored files of one folder. */
export const knownFolderFilesSchema: z.ZodType<KnownFolderFiles, unknown> = z.object({
  folderId: z.string().min(1),
  files: listOfValid(
    z.object({ id: z.string().min(1), albumName: z.string(), name: z.string().min(1) }),
  ),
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

  /** Returns the files known to be in a folder. */
  read(folderId: string): readonly KnownDriveFile[] {
    return this.folders.find((folder) => folder.folderId === folderId)?.files ?? [];
  }

  /** Keeps the files of a folder, in place of those known before; none forgets the folder. */
  keep(folderId: string, files: readonly KnownDriveFile[]): void {
    if (JSON.stringify(files) === JSON.stringify(this.read(folderId))) {
      return;
    }
    const otherFolders = this.folders.filter((folder) => folder.folderId !== folderId);
    this.folders =
      files.length === 0 ? otherFolders : [...otherFolders, { folderId, files: [...files] }];
    this.storage.save(this.folders);
  }
}
