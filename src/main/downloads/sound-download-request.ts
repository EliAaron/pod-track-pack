import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { SourceKindId } from "@shared/sources/source-kinds";

/** Everything needed to download one episode as a tagged MP3 file. */
export interface SoundDownloadRequest {
  /** The episode's key (see `createEpisodeKey`). */
  episodeKey: string;
  /** The channel it is downloaded for; null for a single link. */
  channelId: string | null;
  /** The kind of source its sound is fetched through. */
  kindId: SourceKindId;
  /** The episode as that source lists it. */
  episode: ListedEpisode;
  /** The album (and artist) the file is tagged with, and the name of its folder. */
  albumName: string;
  /** True puts the date before the tagged title, e.g. "19.12 Morning briefing". */
  isDatePutBeforeTitle: boolean;
  /** The picture a small copy of which goes into the file's tags; null for none. */
  pictureUrl: string | null;
}

/** A sound download that ended well. */
export interface FinishedSoundDownload {
  request: SoundDownloadRequest;
  /** The tagged MP3 file, in its album's folder inside the waiting folder. */
  filePath: string;
  /** When the episode came out (ISO time): the exact time when fetching told it, otherwise the listed. */
  publishedAt: string | null;
}
