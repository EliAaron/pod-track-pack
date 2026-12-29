import { isolateDirection } from "@shared/text/text-direction";
import { runLimited } from "../../async/run-limited";
import { describeFailure, PlainFailure } from "../../failures/plain-failure";
import type { OpenedFile } from "../../files/opened-file";
import { splitRelativePath } from "../../files/windows-names";
import { waitOutBreaks } from "../../google-drive/connection-breaks";
import type { DriveItem } from "../../google-drive/drive-item";
import { writeDriveFolderLink } from "../../google-drive/drive-links";
import type { UploadedDriveFile } from "../../google-drive/drive-upload";
import type { GoogleAccount } from "../../google-drive/google-account";
import type { GoogleDriveClient } from "../../google-drive/google-drive-client";
import { GoogleRefusal } from "../../google-drive/google-failures";
import { readSoundFileType } from "../../sound-files/sound-file-names";
import {
  NoRoomInStorage,
  type FileToStore,
  type LibraryStorage,
  type StorageListing,
  type StorageLook,
  type StorageSpace,
  type StoringOptions,
} from "../library-kind";
import { replaceTagEntries } from "./drive-file-tags";
import { DriveLibraryFiles } from "./drive-library-files";
import type { GoogleDriveRoom } from "./google-drive-room";
import type { KnownDriveFiles } from "./known-drive-files";
import {
  describeAbsence,
  describeFolderLook,
  describePresence,
  WatchedDriveFolder,
  type DriveFolderState,
} from "./watched-drive-folder";

/** How many files are deleted at the same time. */
const CONCURRENT_DELETIONS = 4;

/** What the libraries in the user's Google Drive work with. */
export interface MyGoogleDriveDependencies {
  account: Pick<GoogleAccount, "getStatus">;
  /** The Google Drive of that account. */
  drive: GoogleDriveClient;
  room: GoogleDriveRoom;
  knownFiles: KnownDriveFiles;
}

/** How a library's folder stands while the app isn't signed in to the user's Google account. */
const NOT_SIGNED_IN = describeAbsence("Not signed in to Google", "signIn");

/** How it stands once Google ended the sign-in. */
const SIGN_IN_NEEDED = describeAbsence("Google asks for a new sign-in", "signIn");

/** How it stands when it isn't there: it was deleted, or is in another account's Google Drive. */
export const FOLDER_NOT_FOUND = describeAbsence("Folder not found in Google Drive", "makeFolder");

/**
 * Where a library in the account's Google Drive is, for the pages: the account and the folder's name, as far
 * as they are known, e.g. "Google Drive · name@gmail.com · Podcasts".
 */
export function writeGoogleDriveLocation(emailAddress: string, folderName: string | null): string {
  const folder = folderName === null ? "" : isolateDirection(folderName);
  return ["Google Drive", emailAddress, folder].filter((part) => part !== "").join(" · ");
}

/** An MP3 library's folder in the user's own Google Drive, which the app made there. */
export class MyGoogleDriveStorage implements LibraryStorage {
  private readonly files: DriveLibraryFiles;
  private readonly folder: WatchedDriveFolder;
  /** The account the folder was last asked for in. */
  private askedAccount = "";
  /** What the folder is called in Google Drive; null until Google said so. */
  private folderName: string | null = null;

  /** @param onChanged Called when Google said something new of the folder. */
  constructor(
    private readonly folderId: string,
    private readonly dependencies: MyGoogleDriveDependencies,
    private readonly onChanged: () => void,
  ) {
    const { drive, knownFiles } = dependencies;
    this.files = new DriveLibraryFiles({ folderId, drive, isOwn: true }, knownFiles);
    this.folder = new WatchedDriveFolder(() => this.askForFolder(), onChanged);
  }

  look(): Promise<StorageLook> {
    const { account, room } = this.dependencies;
    const { emailAddress } = account.getStatus();
    return Promise.resolve(
      describeFolderLook(this.readFolderState(), {
        location: writeGoogleDriveLocation(emailAddress, this.folderName),
        space: room.latest,
      }),
    );
  }

  async isConnected(): Promise<boolean> {
    return (await this.folder.ask()).absenceReason === null;
  }

  readSpace(): Promise<StorageSpace | null> {
    return this.dependencies.room.read();
  }

  async listFiles(): Promise<StorageListing> {
    try {
      return await this.files.read();
    } catch (error) {
      // The folder may be out of reach since it was last asked for
      void this.folder.ask();
      throw error;
    }
  }

  openFile(relativePath: string, stopSignal?: AbortSignal): Promise<OpenedFile | null> {
    return this.files.open(relativePath, stopSignal);
  }

  /** Reads what is there now, by which a file finds its folder, and the one it replaces. */
  async prepareForFiles(stopSignal?: AbortSignal): Promise<void> {
    await waitOutBreaks(() => this.files.read(), stopSignal);
  }

  async putFile(
    { relativePath, tags }: FileToStore,
    source: OpenedFile,
    { onStoredBytes, stopSignal }: StoringOptions,
  ): Promise<void> {
    const name = splitRelativePath(relativePath).at(-1) ?? relativePath;
    const replacedFile = await this.files.find(relativePath);
    const uploadedFile = await this.dependencies.drive
      .uploadFile({
        name,
        contentType: readSoundFileType(name),
        source,
        properties: replaceTagEntries(replacedFile?.properties ?? {}, tags),
        target:
          replacedFile === null
            ? { folderId: await this.requireFolderOf(relativePath, stopSignal) }
            : { replacedFileId: replacedFile.id },
        onSentBytes: onStoredBytes,
        stopSignal,
      })
      .catch((error: unknown) => {
        const isNoRoom = error instanceof GoogleRefusal && error.isNoRoom;
        throw isNoRoom ? new NoRoomInStorage(undefined, { cause: error }) : error;
      });
    await this.requireArrivedWhole(uploadedFile, replacedFile);
    await this.files.noteStored(relativePath, uploadedFile.item);
  }

  async deleteFiles(relativePaths: readonly string[]): Promise<number> {
    let notDeletedCount = 0;
    await runLimited(relativePaths, CONCURRENT_DELETIONS, async (relativePath) => {
      try {
        await this.deleteFile(relativePath);
      } catch (error) {
        notDeletedCount++;
        console.warn("A file could not be deleted from Google Drive.", error);
      }
    });
    if (notDeletedCount > 0 && !(await this.isConnected())) {
      throw new PlainFailure("Disconnected during the deletion.");
    }
    return notDeletedCount;
  }

  async share(): Promise<string> {
    await this.dependencies.drive.shareByLink(this.folderId);
    const sharedLink = writeDriveFolderLink(this.folderId);
    this.noteFolderThere(sharedLink);
    return sharedLink;
  }

  async stopSharing(): Promise<void> {
    await this.dependencies.drive.stopSharingByLink(this.folderId);
    this.noteFolderThere(null);
  }

  forget(): void {
    this.files.forget();
  }

  /** Returns the id of the folder that a file of the given path goes into, made where it isn't there. */
  private requireFolderOf(relativePath: string, stopSignal?: AbortSignal): Promise<string> {
    return waitOutBreaks(() => this.files.requireFolderOf(relativePath), stopSignal);
  }

  /** Returns how the folder last stood in the account's Google Drive; null while that isn't known yet. */
  private readFolderState(): DriveFolderState | null {
    const { signInState, emailAddress } = this.dependencies.account.getStatus();
    if (signInState !== "signedIn") {
      // After the sign-in it is asked for anew
      this.folder.forget();
      return signInState === "signedOut" ? NOT_SIGNED_IN : SIGN_IN_NEEDED;
    }
    if (this.askedAccount !== emailAddress) {
      this.askedAccount = emailAddress;
      this.folder.forget();
    }
    return this.folder.read();
  }

  /** Asks Google how the folder stands, and what room there is. */
  private async askForFolder(): Promise<DriveFolderState> {
    const { drive, room } = this.dependencies;
    try {
      const [folder] = await Promise.all([drive.findItem(this.folderId), room.read()]);
      if (folder === null || folder.isTrashed) {
        return FOLDER_NOT_FOUND;
      }
      this.folderName = folder.name;
      const isShared = await drive.isSharedByLink(this.folderId);
      return describePresence(isShared ? writeDriveFolderLink(this.folderId) : null);
    } catch (error) {
      return describeAbsence(describeFailure(error).replace(/\.$/, ""));
    }
  }

  private noteFolderThere(sharedLink: string | null): void {
    this.folder.note(describePresence(sharedLink));
    this.onChanged();
  }

  /**
   * Fails plainly when a file didn't arrive in Google Drive as it was sent, or lies in the trash there, as its
   * folder does. A new file is removed again then.
   */
  private async requireArrivedWhole(
    { item, sentMd5 }: UploadedDriveFile,
    replacedFile: DriveItem | null,
  ): Promise<void> {
    if (item.md5 === sentMd5 && !item.isTrashed) {
      return;
    }
    if (replacedFile === null) {
      await this.dependencies.drive
        .deleteForGood(item.id)
        .catch((error: unknown) => console.warn("A wrong upload could not be removed.", error));
    }
    throw new PlainFailure(
      item.isTrashed
        ? "Its folder is in Google Drive's trash."
        : "What arrived in Google Drive isn't the same as the file.",
    );
  }

  private async deleteFile(relativePath: string): Promise<void> {
    const file = await this.files.find(relativePath);
    if (file !== null) {
      await this.dependencies.drive.moveToTrash(file.id);
      await this.files.noteDeleted(file.id);
    }
  }
}
