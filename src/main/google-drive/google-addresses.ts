import { app } from "electron";

/** The addresses at Google that the app sends its requests to. */
export interface GoogleAddresses {
  /** The page where the user signs in, in the browser. */
  signInPage: string;
  /** Gives and renews a permission. */
  permission: string;
  /** Takes a permission back. */
  permissionReturn: string;
  /** Google Drive's interface. */
  drive: string;
  /** Where files are uploaded to it. */
  driveUpload: string;
}

const GOOGLE_ADDRESSES: GoogleAddresses = {
  signInPage: "https://accounts.google.com/o/oauth2/v2/auth",
  permission: "https://oauth2.googleapis.com/token",
  permissionReturn: "https://oauth2.googleapis.com/revoke",
  drive: "https://www.googleapis.com/drive/v3",
  driveUpload: "https://www.googleapis.com/upload/drive/v3",
};

/**
 * The environment variable that names a stand-in for Google by its address, to try the app without anyone's
 * Google Drive. Only the development app heeds it.
 */
const STAND_IN_VARIABLE = "PODTRACKPACK_GOOGLE_STAND_IN_URL";

/** Returns Google's addresses, or those of the stand-in where one is named. */
export function readGoogleAddresses(): GoogleAddresses {
  const standInAddress = app.isPackaged ? undefined : process.env[STAND_IN_VARIABLE];
  if (!standInAddress) {
    return GOOGLE_ADDRESSES;
  }
  return {
    signInPage: `${standInAddress}/sign-in`,
    permission: `${standInAddress}/token`,
    permissionReturn: `${standInAddress}/revoke`,
    drive: `${standInAddress}/drive/v3`,
    driveUpload: `${standInAddress}/upload/drive/v3`,
  };
}
