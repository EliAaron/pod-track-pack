import { open } from "node:fs/promises";
import { join } from "node:path";
import { PlainFailure } from "../../failures/plain-failure";
import { removeAddressQuery } from "../../network/address-text";
import { downloadWebFileResumably } from "../../network/web-file-downloads";
import type { FetchedSound, SoundFetchRequest } from "../source-kind";
import { isMp3FileStart, MP3_FILE_START_BYTES } from "./sound-file-format";

/** The fetched file's name before its extension. */
const SOUND_FILE_STEM = "sound";

/** The extension given to a file whose address shows none. */
const UNKNOWN_EXTENSION = "audio";

/**
 * Downloads the file at an episode's `mediaUrl` into the request's folder, carrying on from what an
 * interrupted download of it left there, and says whether it is an MP3. The file can be read as it
 * arrives: it is written in order, under its own name. For any kind whose episodes have an address of
 * their own, of a sound file or of a video whose sound is taken.
 */
export async function fetchEpisodeSoundFile(request: SoundFetchRequest): Promise<FetchedSound> {
  const { mediaUrl } = request.episode;
  if (mediaUrl === null) {
    throw new PlainFailure("This episode has no sound file.");
  }
  const extension = readAddressExtension(mediaUrl) ?? UNKNOWN_EXTENSION;
  const filePath = join(request.targetFolderPath, `${SOUND_FILE_STEM}.${extension}`);
  await downloadWebFileResumably(mediaUrl, filePath, {
    signal: request.signal,
    onProgress: request.onProgress,
    onWriting: () => request.onArriving?.({ filePath, publishedAt: null }),
  });
  return { filePath, isMp3: await isMp3File(filePath), publishedAt: null };
}

/** Returns the extension an address's file name ends with (e.g. "mp3"); null when it shows none. */
export function readAddressExtension(address: string): string | null {
  const extension = /\.([a-z0-9]{2,5})$/i.exec(removeAddressQuery(address))?.[1];
  return extension?.toLowerCase() ?? null;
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
