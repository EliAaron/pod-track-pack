import { isolateDirection } from "@shared/text/text-direction";
import { describeFailure, PlainFailure } from "../../failures/plain-failure";
import type { OpenedFile } from "../../files/opened-file";
import type { DriveOwner, GoogleDriveClient } from "../../google-drive/google-drive-client";
import type { LibraryStorage, StorageListing, StorageLook } from "../library-kind";
import { DriveLibraryFiles } from "./drive-library-files";
import type { KnownDriveFiles } from "./known-drive-files";
import {
  describeAbsence,
  describeFolderLook,
  describePresence,
  WatchedDriveFolder,
  type DriveFolderState,
} from "./watched-drive-folder";

/** How a shared folder stands that Google doesn't show: it doesn't say which of the two it is. */
const NOT_SHARED = describeAbsence("Link turned off, or folder deleted");

/** What the libraries that others share work with. */
export interface SharedWithMeDependencies {
  /** Google Drive, as whoever has a link sees it. */
  drive: GoogleDriveClient;
  knownFiles: KnownDriveFiles;
}

/** Writes where a library is that someone shares (null while it isn't known who), for the pages. */
export function writeSharedLocation(owner: DriveOwner | null): string {
  return owner === null ? "Google Drive" : `Google Drive · shared by ${writeOwner(owner)}`;
}

/** Writes who someone is, by what Google tells of them, e.g. "Dana Levi (dana@example.org)". */
function writeOwner({ name, emailAddress }: DriveOwner): string {
  return name === "" || emailAddress === ""
    ? isolateDirection(`${name}${emailAddress}`)
    : `${isolateDirection(name)} (${emailAddress})`;
}

/** An MP3 library's folder in someone else's Google Drive, shared by a link: its files can only be read. */
export class SharedWithMeStorage implements LibraryStorage {
  private readonly files: DriveLibraryFiles;
  private readonly folder: WatchedDriveFolder;

  /**
   * @param location Where the folder is (see `writeSharedLocation`); null where that isn't known yet.
   * @param onChanged Called when Google said something new of the folder.
   */
  constructor(
    private readonly folderId: string,
    private readonly dependencies: SharedWithMeDependencies,
    private location: string | null,
    onChanged: () => void,
  ) {
    const { drive, knownFiles } = dependencies;
    this.files = new DriveLibraryFiles({ folderId, drive, isOwn: false }, knownFiles);
    this.folder = new WatchedDriveFolder(() => this.askForFolder(), onChanged);
  }

  look(): Promise<StorageLook> {
    return Promise.resolve(
      describeFolderLook(this.folder.read(), {
        location: this.location ?? writeSharedLocation(null),
        space: null,
      }),
    );
  }

  async isConnected(): Promise<boolean> {
    return (await this.folder.ask()).absenceReason === null;
  }

  /** The room is the other person's. */
  readSpace(): Promise<null> {
    return Promise.resolve(null);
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

  putFile(): Promise<never> {
    return refuseChange();
  }

  deleteFiles(): Promise<never> {
    return refuseChange();
  }

  forget(): void {
    this.files.forget();
  }

  /** Asks Google how the folder stands, and the first time whose it is. */
  private async askForFolder(): Promise<DriveFolderState> {
    const { drive } = this.dependencies;
    try {
      const folder = await drive.findItem(this.folderId);
      if (folder === null || folder.isTrashed) {
        return NOT_SHARED;
      }
      this.location ??= writeSharedLocation(await drive.findOwner(this.folderId));
      return describePresence(null);
    } catch (error) {
      return describeAbsence(describeFailure(error).replace(/\.$/, ""));
    }
  }
}

function refuseChange(): Promise<never> {
  return Promise.reject(new PlainFailure("This MP3 library is read-only."));
}
