import { app } from "electron";
import { join } from "node:path";
import type { ChannelsStatus } from "@shared/channels/channels-ipc";
import { downloadSettingsSection } from "@shared/downloads/download-settings";
import type { WhatsNewStatus } from "@shared/episodes/episodes-ipc";
import { youtubeSignInSettingsSection } from "@shared/sources/youtube-sign-in-settings";
import { AppUpdateController } from "../app-updates/app-update-controller";
import { Backup } from "../backup/backup";
import { ChannelEditor } from "../channels/channel-editor";
import { ChannelStore } from "../stores/channel-store";
import { createChannelsStatus } from "../channels/channels-status";
import { SourcePreviews } from "../channels/source-previews";
import { SourceChecker } from "../checking/source-checker";
import { DownloadQueue } from "../downloads/download-queue";
import {
  createDownloadTask,
  type DownloadTaskDependencies,
} from "../downloads/download-task-creation";
import { createUnfinishedDownloadStore } from "../downloads/unfinished-download-store";
import { rememberDownloadedEpisode } from "../episodes/downloaded-episodes";
import { EpisodeActions } from "../episodes/episode-actions";
import { EpisodeCatalog } from "../episodes/episode-catalog";
import { RememberedEpisodeStore } from "../stores/remembered-episode-store";
import { SourceListStore } from "../stores/source-list-store";
import { createWhatsNewStatus } from "../episodes/whats-new-status";
import { AppFolders } from "../folders/app-folders";
import { GoogleAccount } from "../google-drive/google-account";
import { readGoogleAddresses } from "../google-drive/google-addresses";
import { readGoogleRegistration } from "../google-drive/google-registration";
import { HelperPrograms } from "../helper-programs/helper-programs";
import { CoverPictures } from "../pictures/cover-pictures";
import { PictureCache } from "../pictures/picture-cache";
import { Mp3Libraries } from "../mp3-library/mp3-libraries";
import { SeenFiles, seenFileSchema } from "../mp3-library/seen-files";
import { AutomaticCopier } from "../mp3-library-sync/automatic-copier";
import { LibraryTransfers } from "../mp3-library-sync/library-transfers";
import { NetworkTraffic } from "../network-traffic/network-traffic";
import { SavedFileStore } from "../saved-files/saved-file-store";
import { SavedFiles } from "../saved-files/saved-files";
import { SETTINGS_FILE_NAME, SettingsStore } from "../settings/settings-store";
import { SingleLink } from "../single-link/single-link";
import { SoundTagReader } from "../sound-files/sound-tag-reader";
import type { SourceKinds } from "../sources/source-kinds";
import type { DerivedStatus } from "../status/derived-status";
import { JsonListFile } from "../storage/json-list-file";
import { createMp3LibraryKinds } from "./mp3-library-kinds";
import { createSourceKinds } from "./source-kinds";

/** Where the app's own data lies inside its data folder (the settings file apart). */
const DATA_PLACES = {
  channelsFile: "channels.json",
  rememberedEpisodesFile: "remembered-episodes.json",
  sourceListsFolder: "source-lists",
  helperProgramsFolder: "helper-programs",
  picturesFolder: "pictures",
  unfinishedDownloadsFile: "unfinished-downloads.json",
  /** What arrived of the unfinished downloads. */
  unfinishedDownloadsFolder: "downloads-in-progress",
  savedFilesFile: "saved-files.json",
  /** What was seen in each MP3 library. */
  seenFilesFile: "mp3-library-seen-files.json",
  /** The files known to be in the MP3 libraries in Google Drive. */
  knownDriveFilesFile: "google-drive-files.json",
} as const;

/** What the app keeps in files. */
interface DataStores {
  settingsStore: SettingsStore;
  channelStore: ChannelStore;
  rememberedEpisodeStore: RememberedEpisodeStore;
  sourceListStore: SourceListStore;
}

/** What fetches from the sources and makes the files, and where the files go. */
interface DownloadingParts {
  appFolders: AppFolders;
  helperPrograms: HelperPrograms;
  pictureCache: PictureCache;
  sourceKinds: SourceKinds;
  networkTraffic: NetworkTraffic;
  downloadQueue: DownloadQueue;
  savedFiles: SavedFiles;
  googleAccount: GoogleAccount;
  mp3Libraries: Mp3Libraries;
}

/** What knows the channels' episodes and acts on them. */
interface EpisodeParts {
  episodeCatalog: EpisodeCatalog;
  sourceChecker: SourceChecker;
  sourcePreviews: SourcePreviews;
  channelEditor: ChannelEditor;
  episodeActions: EpisodeActions;
  channelsStatus: DerivedStatus<ChannelsStatus>;
  whatsNewStatus: DerivedStatus<WhatsNewStatus>;
}

/** The main process's long-lived parts, made once at start and handed to whatever needs them. */
export interface AppServices extends DataStores, DownloadingParts, EpisodeParts {
  libraryTransfers: LibraryTransfers;
  automaticCopier: AutomaticCopier;
  singleLink: SingleLink;
  backup: Backup;
  appUpdateController: AppUpdateController;
}

/** Creates the main process's parts, reading their stored data from the app's data folder. */
export function createAppServices(): AppServices {
  const appDataPath = app.getPath("userData");
  const stores = createDataStores(appDataPath);
  const downloading = createDownloadingParts(appDataPath, stores);
  const episodes = createEpisodeParts(stores, downloading);
  const libraryTransfers = new LibraryTransfers(downloading.mp3Libraries);
  return {
    ...stores,
    ...downloading,
    ...episodes,
    libraryTransfers,
    automaticCopier: new AutomaticCopier(downloading.mp3Libraries, libraryTransfers),
    singleLink: new SingleLink({
      sourceKinds: downloading.sourceKinds,
      getDownloadSettings: () => stores.settingsStore.loadSection(downloadSettingsSection),
      downloadQueue: downloading.downloadQueue,
    }),
    backup: new Backup({ ...stores, sourceChecker: episodes.sourceChecker }),
    appUpdateController: new AppUpdateController(stores.settingsStore),
  };
}

function createDataStores(appDataPath: string): DataStores {
  return {
    settingsStore: new SettingsStore(join(appDataPath, SETTINGS_FILE_NAME)),
    channelStore: new ChannelStore(join(appDataPath, DATA_PLACES.channelsFile)),
    rememberedEpisodeStore: new RememberedEpisodeStore(
      join(appDataPath, DATA_PLACES.rememberedEpisodesFile),
    ),
    sourceListStore: new SourceListStore(join(appDataPath, DATA_PLACES.sourceListsFolder)),
  };
}

/** Creates the parts that download, and those that keep what was downloaded. */
function createDownloadingParts(appDataPath: string, stores: DataStores): DownloadingParts {
  const { settingsStore } = stores;
  const appFolders = new AppFolders(settingsStore);
  const helperPrograms = new HelperPrograms({
    programsFolderPath: join(appDataPath, DATA_PLACES.helperProgramsFolder),
  });
  const pictureCache = new PictureCache({
    picturesFolderPath: join(appDataPath, DATA_PLACES.picturesFolder),
  });
  const sourceKinds = createSourceKinds({
    helperPrograms,
    appDataPath,
    isYoutubeSignInAllowed: () =>
      settingsStore.loadSection(youtubeSignInSettingsSection).isFirefoxSignInUsed,
  });
  const networkTraffic = new NetworkTraffic();
  const downloadQueue = createDownloadQueue(appDataPath, stores, {
    appFolders,
    helperPrograms,
    pictureCache,
    sourceKinds,
    networkTraffic,
  });
  const savedFiles = new SavedFiles({
    savedFileStore: new SavedFileStore(join(appDataPath, DATA_PLACES.savedFilesFile)),
    downloadQueue,
    getOwnFolderPaths: () => {
      const { audioFolderPath, videosFolderPath } = appFolders.getDefaultPaths();
      return [audioFolderPath, videosFolderPath];
    },
  });
  const googleAccount = createGoogleAccount(settingsStore);
  return {
    appFolders,
    helperPrograms,
    pictureCache,
    sourceKinds,
    googleAccount,
    mp3Libraries: createMp3Libraries(appDataPath, stores, {
      appFolders,
      helperPrograms,
      downloadQueue,
      googleAccount,
    }),
    networkTraffic,
    downloadQueue,
    savedFiles,
  };
}

/** Creates the user's Google account, with what Google knows the app by. */
function createGoogleAccount(settingsStore: SettingsStore): GoogleAccount {
  return new GoogleAccount({
    settingsStore,
    registration: readGoogleRegistration()?.client ?? null,
    addresses: readGoogleAddresses(),
  });
}

/** Creates the MP3 libraries, with the record of what was seen in each. */
function createMp3Libraries(
  appDataPath: string,
  stores: DataStores,
  parts: Pick<
    DownloadingParts,
    "appFolders" | "helperPrograms" | "downloadQueue" | "googleAccount"
  >,
): Mp3Libraries {
  const tagReader = new SoundTagReader();
  const mp3Libraries = new Mp3Libraries({
    ...stores,
    kinds: createMp3LibraryKinds({
      ...stores,
      ...parts,
      tagReader,
      googleApiKey: readGoogleRegistration()?.apiKey ?? null,
      knownDriveFilesPath: join(appDataPath, DATA_PLACES.knownDriveFilesFile),
    }),
    tagReader,
    seenFiles: new SeenFiles(
      new JsonListFile(
        join(appDataPath, DATA_PLACES.seenFilesFile),
        "Files seen in the MP3 libraries",
        seenFileSchema,
      ),
    ),
    getWaitingFolderPath: () => parts.appFolders.getWaitingFolderPath(),
    downloads: parts.downloadQueue,
  });
  parts.googleAccount.subscribeToStatus(() => void mp3Libraries.lookAgain());
  return mp3Libraries;
}

/**
 * Creates the download queue, with what its tasks work with. A finished download for the MP3 library is
 * remembered for good.
 */
function createDownloadQueue(
  appDataPath: string,
  stores: DataStores,
  parts: Omit<DownloadingParts, "downloadQueue" | "savedFiles" | "googleAccount" | "mp3Libraries">,
): DownloadQueue {
  const { appFolders, helperPrograms, sourceKinds, networkTraffic } = parts;
  const getSettings = () => stores.settingsStore.loadSection(downloadSettingsSection);
  const taskDependencies: DownloadTaskDependencies = {
    sourceKinds,
    helperPrograms,
    coverPictures: new CoverPictures({ pictureCache: parts.pictureCache, helperPrograms }),
    getSettings,
    getWaitingFolderPath: () => appFolders.getWaitingFolderPath(),
    getAudioFolderPath: () => appFolders.getAudioFolderPath(),
    getVideosFolderPath: () => appFolders.getVideosFolderPath(),
    getFilesFolderPath: () => appFolders.getFilesFolderPath(),
    onFinished: (finished) => rememberDownloadedEpisode(stores.rememberedEpisodeStore, finished),
  };
  return new DownloadQueue({
    temporaryFolderPath: join(appDataPath, DATA_PLACES.unfinishedDownloadsFolder),
    unfinishedDownloadStore: createUnfinishedDownloadStore(
      join(appDataPath, DATA_PLACES.unfinishedDownloadsFile),
    ),
    createTask: (request) => createDownloadTask(request, taskDependencies),
    getConcurrentDownloadCount: () => getSettings().concurrentDownloadCount,
    onBytesArrived: (byteCount) => networkTraffic.noteDownloaded(byteCount),
  });
}

/** Creates the parts that list the sources' episodes and carry out what the user does with them. */
function createEpisodeParts(stores: DataStores, downloading: DownloadingParts): EpisodeParts {
  const { channelStore, sourceListStore } = stores;
  const { sourceKinds } = downloading;
  const episodeCatalog = new EpisodeCatalog(stores);
  const sourceChecker = new SourceChecker({ channelStore, sourceListStore, sourceKinds });
  const sourcePreviews = new SourcePreviews(sourceKinds, sourceListStore);
  const statusDependencies = { channelStore, episodeCatalog, sourceListStore, sourceChecker };
  return {
    episodeCatalog,
    sourceChecker,
    sourcePreviews,
    channelEditor: new ChannelEditor({
      channelStore,
      sourceListStore,
      sourcePreviews,
      sourceChecker,
    }),
    episodeActions: new EpisodeActions({
      channelStore,
      episodeCatalog,
      rememberedEpisodeStore: stores.rememberedEpisodeStore,
      downloadQueue: downloading.downloadQueue,
    }),
    channelsStatus: createChannelsStatus(statusDependencies),
    whatsNewStatus: createWhatsNewStatus(statusDependencies),
  };
}
