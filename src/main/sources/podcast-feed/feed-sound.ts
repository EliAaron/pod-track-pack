import { open } from "node:fs/promises";
import { join } from "node:path";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { AudioFormat } from "@shared/single-link/linked-item";
import { PlainFailure } from "../../failures/plain-failure";
import { downloadWebFileResumably } from "../../network/web-file-downloads";
import type { FetchedSound, SoundFetchRequest } from "../source-kind";
import { removeAddressQuery } from "./feed-episode-id";
import { isMp3FileStart, MP3_FILE_START_BYTES } from "./sound-file-format";

/** The fetched file's name before its extension. */
const SOUND_FILE_STEM = "sound";

/** The extension given to a sound file whose address shows none. */
const UNKNOWN_SOUND_EXTENSION = "audio";

/**
 * Downloads a feed episode's sound file into the request's folder, carrying on from what an interrupted
 * download of it left there, and says whether it is an MP3. The file can be read as it arrives: it is
 * written in order, under its own name.
 */
export async function fetchFeedEpisodeSound(request: SoundFetchRequest): Promise<FetchedSound> {
  const { mediaUrl } = request.episode;
  if (mediaUrl === null) {
    throw new PlainFailure("This episode has no sound file.");
  }
  const filePath = join(
    request.targetFolderPath,
    `${SOUND_FILE_STEM}.${readAddressExtension(mediaUrl)}`,
  );
  await downloadWebFileResumably(mediaUrl, filePath, {
    signal: request.signal,
    onProgress: request.onProgress,
    onWriting: () => request.onArriving?.({ filePath, publishedAt: null }),
  });
  return { filePath, isMp3: await isMp3File(filePath), publishedAt: null };
}

/** The id of the one sound stream a feed episode has: its own file. */
const OWN_FILE_FORMAT_ID = "ownFile";

/**
 * Describes a feed episode's sound file as the one sound stream it can be saved in as it is; null for an
 * episode without one.
 */
export function describeFeedSoundFormat(episode: ListedEpisode): AudioFormat | null {
  if (episode.mediaUrl === null) {
    return null;
  }
  const extension = readAddressExtension(episode.mediaUrl);
  return {
    id: OWN_FILE_FORMAT_ID,
    label:
      extension === UNKNOWN_SOUND_EXTENSION
        ? "Original file"
        : `${extension.toUpperCase()} (original file)`,
    estimatedSizeBytes: episode.sizeBytes,
  };
}

/** Returns the extension an address's file name ends with (e.g. "mp3"); a stand-in when it shows none. */
function readAddressExtension(address: string): string {
  const extension = /\.([a-z0-9]{2,5})$/i.exec(removeAddressQuery(address))?.[1];
  return extension?.toLowerCase() ?? UNKNOWN_SOUND_EXTENSION;
}

async function isMp3File(filePath: string): Promise<boolean> {
  const file = await open(filePath, "r");
  try {
    const firstBytes = new Uint8Array(MP3_FILE_START_BYTES);
    const { bytesRead } = await file.read(firstBytes, 0, MP3_FILE_START_BYTES, 0);
    return isMp3FileStart(firstBytes.subarray(0, bytesRead));
  } finally {
    await file.close();
  }
}
