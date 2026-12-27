import type { DriveSpace, GoogleDriveClient } from "../../google-drive/google-drive-client";

/** The room of the user's Google Drive: all libraries in it have the same. */
export class GoogleDriveRoom {
  private latestSpace: DriveSpace | null = null;

  constructor(private readonly drive: GoogleDriveClient) {}

  /** The room as last read; null when it never was. */
  get latest(): DriveSpace | null {
    return this.latestSpace;
  }

  /** Reads the room now; null when it can't be read, or the account has no limit. */
  async read(): Promise<DriveSpace | null> {
    try {
      this.latestSpace = await this.drive.readSpace();
      return this.latestSpace;
    } catch (error) {
      console.warn("The room of the Google account could not be read.", error);
      return null;
    }
  }
}
