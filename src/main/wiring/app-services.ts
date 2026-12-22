import { app } from "electron";
import { join } from "node:path";
import type { ChannelsStatus } from "@shared/channels/channels-ipc";
import { downloadSettingsSection } from "@shared/downloads/download-settings";
import type { WhatsNewStatus } from "@shared/episodes/episodes-ipc";
import { youtubeSignInSettingsSection } from "@shared/sources/youtube-sign-in-settings";
import { Backup } from "../backup/backup";
import { ChannelEditor } from "../channels/channel-editor";
import { ChannelStore } from "../stores/channel-store";
import { createChannelsStatus } from "../channels/channels-status";
import { SourcePreviews } from "../channels/source-previews";
import { SourceChecker } from "../checking/source-checker";
import { DownloadQueue } from "../downloads/download-queue";
import {
  createOriginalAudioDownloadTask,
  type OriginalAudioDownloadDependencies,
  type OriginalAudioDownloadRequest,
} from "../downloads/original-audio-download-task";
import type { SoundDownloadRequest } from "../downloads/sound-download-request";
import {
  createSoundDownloadTask,
  type SoundDownloadDependencies,
} from "../downloads/sound-download-task";
import {
  createVideoDownloadTask,
  type VideoDownloadDependencies,
  type VideoDownloadRequest,
} from "../downloads/video-download-task";
import { rememberDownloadedEpisode } from "../episodes/downloaded-episodes";
import { EpisodeActions } from "../episodes/episode-actions";
import { EpisodeCatalog } from "../episodes/episode-catalog";
import { RememberedEpisodeStore } from "../stores/remembered-episode-store";
import { SourceListStore } from "../stores/source-list-store";
import { createWhatsNewStatus } from "../episodes/whats-new-status";
import { AppFolders } from "../folders/app-folders";
import { HelperPrograms } from "../helper-programs/helper-programs";
import { CoverPictures } from "../pictures/cover-pictures";
import { PictureCache } from "../pictures/picture-cache";
import { Mp3Library } from "../mp3-library/mp3-library";
import { SETTINGS_FILE_NAME, SettingsStore } from "../settings/settings-store";
import { SingleLink } from "../single-link/single-link";
import type { SourceKinds } from "../sources/source-kinds";
import type { DerivedStatus } from "../status/derived-status";
import { createSourceKinds } from "./source-kinds";

/** Where the app's own data lies inside its data folder (the settings file apart). */
const DATA_PLACES = {
  channelsFile: "channels.json",
  rememberedEpisodesFile: "remembered-episodes.json",
  sourceListsFolder: "source-lists",
  helperProgramsFolder: "helper-programs",
  picturesFolder: "pictures",
  /** Emptied at every start: only the running downloads' intermediate files are in it. */
  runningDownloadsFolder: "downloads-in-progress",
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
  downloadQueue: DownloadQueue;
  mp3Library: Mp3Library;
  /** Puts sound downloads into the download queue. */
  queueSoundDownloads: (requests: SoundDownloadRequest[]) => void;
  /** Puts a download of an item's sound as its source has it into the download queue. */
  queueOriginalAudioDownload: (request: OriginalAudioDownloadRequest) => void;
  /** Puts a video download into the download queue. */
  queueVideoDownload: (request: VideoDownloadRequest) => void;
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
  singleLink: SingleLink;
  backup: Backup;
}

/** Creates the main process's parts, reading their stored data from the app's data folder. */
export function createAppServices(): AppServices {
  const appDataPath = app.getPath("userData");
  const stores = createDataStores(appDataPath);
  const downloading = createDownloadingParts(appDataPath, stores);
  const episodes = createEpisodeParts(stores, downloading);
  return {
    ...stores,
    ...downloading,
    ...episodes,
    singleLink: new SingleLink({
      sourceKinds: downloading.sourceKinds,
      getDownloadSettings: () => stores.settingsStore.loadSection(downloadSettingsSection),
      queueSoundDownloads: downloading.queueSoundDownloads,
      queueOriginalAudioDownload: downloading.queueOriginalAudioDownload,
      queueVideoDownload: downloading.queueVideoDownload,
    }),
    backup: new Backup({ ...stores, sourceChecker: episodes.sourceChecker }),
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

/** The parts that download, without what puts each kind of download into the queue. */
type DownloadMakers = Omit<
  DownloadingParts,
  "queueSoundDownloads" | "queueOriginalAudioDownload" | "queueVideoDownload"
>;

/** Creates the parts that download, and what puts each kind of download into the queue. */
function createDownloadingParts(appDataPath: string, stores: DataStores): DownloadingParts {
  const { settingsStore } = stores;
  const appFolders = new AppFolders(settingsStore);
  const helperPrograms = new HelperPrograms({
    programsFolderPath: join(appDataPath, DATA_PLACES.helperProgramsFolder),
  });
  const makers: DownloadMakers = {
    appFolders,
    helperPrograms,
    pictureCache: new PictureCache({
      picturesFolderPath: join(appDataPath, DATA_PLACES.picturesFolder),
    }),
    sourceKinds: createSourceKinds({
      helperPrograms,
      appDataPath,
      isYoutubeSignInAllowed: () =>
        settingsStore.loadSection(youtubeSignInSettingsSection).isFirefoxSignInUsed,
    }),
    downloadQueue: new DownloadQueue({
      temporaryFolderPath: join(appDataPath, DATA_PLACES.runningDownloadsFolder),
      getConcurrentDownloadCount: () =>
        settingsStore.loadSection(downloadSettingsSection).concurrentDownloadCount,
    }),
    mp3Library: new Mp3Library({
      settingsStore,
      getWaitingFolderPath: () => appFolders.getWaitingFolderPath(),
      helperPrograms,
    }),
  };
  return { ...makers, ...createDownloadQueuers(makers, stores) };
}

/**
 * Creates what puts each kind of download into the queue, with what its tasks work with. A finished
 * download for the MP3 library is remembered for good, and the MP3 library is told that a file waits
 * for it.
 */
function createDownloadQueuers(
  makers: DownloadMakers,
  stores: DataStores,
): Omit<DownloadingParts, keyof DownloadMakers> {
  const { appFolders, helperPrograms, sourceKinds, downloadQueue, mp3Library } = makers;
  const getAudioFolderPath = () => appFolders.getAudioFolderPath();
  const soundDownloadDependencies: SoundDownloadDependencies = {
    sourceKinds,
    helperPrograms,
    coverPictures: new CoverPictures({ pictureCache: makers.pictureCache, helperPrograms }),
    getSettings: () => stores.settingsStore.loadSection(downloadSettingsSection),
    getWaitingFolderPath: () => appFolders.getWaitingFolderPath(),
    getAudioFolderPath,
    onFinished: (finished) => {
      rememberDownloadedEpisode(stores.rememberedEpisodeStore, finished);
      mp3Library.noteWaitingFilesChanged();
    },
  };
  const originalAudioDependencies: OriginalAudioDownloadDependencies = {
    sourceKinds,
    getAudioFolderPath,
  };
  const videoDownloadDependencies: VideoDownloadDependencies = {
    sourceKinds,
    getVideosFolderPath: () => appFolders.getVideosFolderPath(),
  };
  return {
    queueSoundDownloads: (requests) =>
      downloadQueue.add(
        requests.map((request) => createSoundDownloadTask(request, soundDownloadDependencies)),
      ),
    queueOriginalAudioDownload: (request) =>
      downloadQueue.add([createOriginalAudioDownloadTask(request, originalAudioDependencies)]),
    queueVideoDownload: (request) =>
      downloadQueue.add([createVideoDownloadTask(request, videoDownloadDependencies)]),
  };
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
      queueSoundDownloads: downloading.queueSoundDownloads,
    }),
    channelsStatus: createChannelsStatus(statusDependencies),
    whatsNewStatus: createWhatsNewStatus(statusDependencies),
  };
}
