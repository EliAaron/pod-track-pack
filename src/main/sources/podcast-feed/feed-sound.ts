import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { AudioFormat } from "@shared/single-link/linked-item";
import { readAddressExtension } from "../episode-files/episode-sound-file";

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
    label: extension === null ? "Original file" : `${extension.toUpperCase()} (original file)`,
    estimatedSizeBytes: episode.sizeBytes,
  };
}
