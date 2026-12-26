import type { Mp3FileTags } from "@shared/single-link/linked-item";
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
  /** The MP3 libraries the user chose for the file, by their ids; null where its channel decides. */
  chosenLibraryIds: string[] | null;
  /** The picture a small copy of which goes into the file's tags; null for none. */
  pictureUrl: string | null;
  /**
   * The tags the user gave a file of its own, which is saved in the audio folder under its title; null
   * for a file for the MP3 library, tagged with its album and put in the album's folder inside the
   * waiting folder.
   */
  ownFileTags: Mp3FileTags | null;
}

/** A download of a file for the MP3 library that ended well. */
export interface FinishedSoundDownload {
  request: SoundDownloadRequest;
  /** The tagged MP3 file, in its album's folder inside the waiting folder. */
  filePath: string;
  /** When the episode came out (ISO time): the exact time when fetching told it, otherwise the listed. */
  publishedAt: string | null;
}
