import type { SoundQuality } from "@shared/downloads/download-settings";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { SOURCE_KINDS, type SourceKindId } from "@shared/sources/source-kinds";

/** The bitrate assumed for a podcast's own MP3 when its feed states no size. */
const ASSUMED_PODCAST_KILOBITS_PER_SECOND = 128;

/** Bytes in one second of sound at one kilobit per second. */
const BYTES_PER_SECOND_PER_KILOBIT = 1000 / 8;

/**
 * Estimates the size of the MP3 file an episode becomes: a kept podcast file's stated size (or one worked
 * out from its length at a usual bitrate), and for converted sound its length at the chosen quality.
 * Null when there is nothing to estimate from.
 */
export function estimateSoundSizeBytes(
  episode: Pick<ListedEpisode, "sizeBytes" | "lengthSeconds">,
  kindId: SourceKindId,
  convertedSoundQuality: Pick<SoundQuality, "bitrateKilobitsPerSecond">,
): number | null {
  const isConverted = SOURCE_KINDS[kindId].isSoundConverted;
  if (!isConverted && episode.sizeBytes !== null && episode.sizeBytes > 0) {
    return episode.sizeBytes;
  }
  if (episode.lengthSeconds === null) {
    return null;
  }
  const kilobitsPerSecond = isConverted
    ? convertedSoundQuality.bitrateKilobitsPerSecond
    : ASSUMED_PODCAST_KILOBITS_PER_SECOND;
  return Math.round(episode.lengthSeconds * kilobitsPerSecond * BYTES_PER_SECOND_PER_KILOBIT);
}
