import { extname } from "node:path";
import type { AudioFormat } from "@shared/single-link/linked-item";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { SourceKindId } from "@shared/sources/source-kinds";
import type { FetchedSound, SourceKind } from "../sources/source-kind";
import type { DownloadTask, DownloadTaskContext } from "./download-task";
import { SOUND_FILE_EXTENSION } from "./episode-file-name";
import { placeOwnFile } from "./own-file-placement";

/** The extension an audio file gets when the fetched file has none. */
const DEFAULT_AUDIO_EXTENSION = ".audio";

/** Everything needed to save one item's sound as its source has it. */
export interface OriginalAudioDownloadRequest {
  /** The item's key (see `createEpisodeKey`). */
  episodeKey: string;
  /** The kind of source the sound is fetched through. */
  kindId: SourceKindId;
  /** The item as that source describes it. */
  episode: ListedEpisode;
  /** The sound stream it is saved in: one of those the item is offered in. */
  audioFormat: Pick<AudioFormat, "id" | "label">;
}

/** What saving an item's original sound works with. */
export interface OriginalAudioDownloadDependencies {
  /** The kinds of source, of which the request's one fetches the sound. */
  sourceKinds: { get(kindId: SourceKindId): Pick<SourceKind, "fetchSound"> };
  /** The folder audio files of their own are saved in; fails plainly where it can't be used. */
  getAudioFolderPath: () => string;
}

/**
 * Creates the download of one item's sound as the source has it: the chosen stream is fetched through
 * its kind of source, untouched but for a container repaired where it needs it, and put in the audio
 * folder under the item's title.
 */
export function createOriginalAudioDownloadTask(
  request: OriginalAudioDownloadRequest,
  dependencies: OriginalAudioDownloadDependencies,
): DownloadTask {
  return {
    form: "originalAudio",
    subject: {
      episodeKey: request.episodeKey,
      channelId: null,
      title: request.episode.title,
      pageUrl: request.episode.pageUrl,
      albumName: "",
      chosenLibraryIds: null,
      qualityLabel: request.audioFormat.label,
      estimatedSizeBytes: null,
    },
    run: (context) => downloadOriginalAudio(request, dependencies, context),
  };
}

/** Fetches the sound file and puts it in the audio folder; returns its path there. */
async function downloadOriginalAudio(
  request: OriginalAudioDownloadRequest,
  dependencies: OriginalAudioDownloadDependencies,
  context: DownloadTaskContext,
): Promise<string> {
  // Before the sound: a folder that can't be used fails the download before it fetches anything
  const audioFolderPath = dependencies.getAudioFolderPath();
  const fetchedSound = await dependencies.sourceKinds.get(request.kindId).fetchSound({
    episode: request.episode,
    audioFormatId: request.audioFormat.id,
    targetFolderPath: context.temporaryFolderPath,
    onProgress: context.reportFetchProgress,
    signal: context.signal,
  });
  return placeOwnFile(fetchedSound.filePath, {
    folderPath: audioFolderPath,
    title: request.episode.title,
    extension: readSoundFileExtension(fetchedSound),
    noun: "audio file",
    fallbackName: "Audio",
  });
}

/** Returns the extension a fetched sound's file is saved with: an MP3's own, otherwise the fetched one. */
function readSoundFileExtension(fetchedSound: FetchedSound): string {
  return fetchedSound.isMp3
    ? SOUND_FILE_EXTENSION
    : extname(fetchedSound.filePath) || DEFAULT_AUDIO_EXTENSION;
}
