import type { SourceKindId } from "@shared/sources/source-kinds";

/** One quality a video can be saved in. */
export interface VideoQuality {
  id: string;
  /** What the user chooses by, e.g. "720p". */
  label: string;
  /** The size its file is expected to have; null when it can't be estimated. */
  estimatedSizeBytes: number | null;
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
}
