import { mp3LibraryOrganizingSettingsSection } from "@shared/mp3-library/mp3-library-settings";
import type { AppFolders } from "../folders/app-folders";
import type { GoogleAccount } from "../google-drive/google-account";
import { readGoogleAddresses } from "../google-drive/google-addresses";
import { createKeyAuthorization } from "../google-drive/google-api-key";
import { GoogleDriveClient } from "../google-drive/google-drive-client";
import { GoogleRequests } from "../google-drive/google-requests";
import type { HelperPrograms } from "../helper-programs/helper-programs";
import { createFolderKind } from "../mp3-library/folder/folder-kind";
import {
  KnownDriveFiles,
  knownFolderFilesSchema,
} from "../mp3-library/google-drive/known-drive-files";
import { createMyGoogleDriveKind } from "../mp3-library/google-drive/my-google-drive-kind";
import { createSharedWithMeKind } from "../mp3-library/google-drive/shared-with-me-kind";
import { LibraryKinds } from "../mp3-library/library-kinds";
import type { SettingsStore } from "../settings/settings-store";
import type { SoundTagReader } from "../sound-files/sound-tag-reader";
import { JsonListFile } from "../storage/json-list-file";

/** What the kinds of MP3 library work with. */
interface Mp3LibraryKindDependencies {
  settingsStore: SettingsStore;
  appFolders: AppFolders;
  helperPrograms: HelperPrograms;
  tagReader: SoundTagReader;
  googleAccount: GoogleAccount;
  /** The app's own key for what others share by a link; null in an app that was built without it. */
  googleApiKey: string | null;
  /** The file in which the files known to be in Google Drive are kept. */
  knownDriveFilesPath: string;
}

/** Creates every kind of MP3 library there is; a new kind is added here. */
export function createMp3LibraryKinds({
  settingsStore,
  appFolders,
  helperPrograms,
  tagReader,
  googleAccount,
  googleApiKey,
  knownDriveFilesPath,
}: Mp3LibraryKindDependencies): LibraryKinds {
  const knownFiles = new KnownDriveFiles(
    new JsonListFile(knownDriveFilesPath, "Files known in Google Drive", knownFolderFilesSchema),
  );
  return new LibraryKinds([
    createFolderKind({
      tagReader,
      helperPrograms,
      getOrganizingSettings: () => settingsStore.loadSection(mp3LibraryOrganizingSettingsSection),
      getWaitingFolderPath: () => appFolders.getWaitingFolderPath(),
    }),
    createMyGoogleDriveKind({
      account: googleAccount,
      drive: new GoogleDriveClient(new GoogleRequests(googleAccount), readGoogleAddresses()),
      knownFiles,
    }),
    createSharedWithMeKind({
      drive: googleApiKey === null ? null : createLinkReader(googleApiKey),
      knownFiles,
    }),
  ]);
}

/** Creates the way to Google Drive that whoever has a link has, in nobody's name. */
function createLinkReader(googleApiKey: string): GoogleDriveClient {
  return new GoogleDriveClient(
    new GoogleRequests(createKeyAuthorization(googleApiKey)),
    readGoogleAddresses(),
    false,
  );
}
