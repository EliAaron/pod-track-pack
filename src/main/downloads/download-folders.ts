import { readdirSync, rmSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

/**
 * The folders that hold the unfinished downloads' files, each download's in a folder of its own inside one
 * folder. What can't be removed now is left for the app's next start.
 */
export class DownloadFolders {
  constructor(private readonly parentFolderPath: string) {}

  /** Returns a download's folder, made when it isn't there; what is in it stays. */
  async open(folderName: string): Promise<string> {
    const folderPath = join(this.parentFolderPath, folderName);
    await mkdir(folderPath, { recursive: true });
    return folderPath;
  }

  /** Removes a download's folder with all it holds; never fails. */
  async remove(folderName: string): Promise<void> {
    try {
      await rm(join(this.parentFolderPath, folderName), {
        recursive: true,
        force: true,
        maxRetries: 3,
        retryDelay: 200,
      });
    } catch (error) {
      console.error("A download's temporary files could not be removed.", error);
    }
  }

  /** Removes every folder but the given ones: what earlier runs of the app left of ended downloads. */
  removeAllExcept(keptFolderNames: ReadonlySet<string>): void {
    try {
      for (const folderName of readdirSync(this.parentFolderPath)) {
        if (!keptFolderNames.has(folderName)) {
          rmSync(join(this.parentFolderPath, folderName), { recursive: true, force: true });
        }
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        console.error("Leftover download files could not be removed.", error);
      }
    }
  }
}
