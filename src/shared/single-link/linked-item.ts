import type { SourceKindId } from "@shared/sources/source-kinds";

/** One quality a video can be saved in. */
export interface VideoQuality {
  id: string;
  /** What the user chooses by, e.g. "720p". */
  label: string;
  /** The size its file is expected to have; null when it can't be estimated. */
  estimatedSizeBytes: number | null;
}

/** One of the sound streams a source has of an item, which can be saved as it is. */
export interface AudioFormat {
  id: string;
  /** What the user chooses by, e.g. "Opus, 135 kbps (WEBM)". */
  label: string;
  /** The size its file is expected to have; null when it can't be estimated. */
  estimatedSizeBytes: number | null;
}

/** The tags of an MP3 file saved from a linked item as a file of its own, as the user gives them. */
export interface Mp3FileTags {
  /** The file is named by it too. */
  title: string;
  artist: string;
  album: string;
  /** When it came out, e.g. "2026-12-19" or "2026"; empty for none. */
  date: string;
  /** True to store the item's picture in the file as its cover. */
  hasCover: boolean;
}

/** The one episode or video a pasted link is of, as the Single link screen shows it. */
export interface LinkedItem {
  /** The link as its kind tidied it. */
  link: string;
  /** The key its downloads are known by (see `createEpisodeKey`). */
  episodeKey: string;
  kindId: SourceKindId;
  title: string;
  /** The show or channel it belongs to. */
  sourceName: string;
  pictureUrl: string | null;
  /** When it came out (ISO time); null when not known. */
  publishedAt: string | null;
  /** Null when its source states no length. */
  lengthSeconds: number | null;
  /** The size its MP3 file is expected to have; null when it can't be estimated. */
  estimatedSoundSizeBytes: number | null;
  /** The qualities it can be saved in as a video file; empty where only sound can be had. */
  videoQualities: VideoQuality[];
  /** The source's own sound streams, which can be saved as they are, the best first. */
  audioFormats: AudioFormat[];
}
