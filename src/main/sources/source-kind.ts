import type { Source } from "@shared/channels/channel";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { SourceKindId } from "@shared/sources/source-kinds";
import type { AudioFormat, VideoQuality } from "@shared/single-link/linked-item";
import type { DownloadProgress } from "../network/web-file-downloads";

/** A link that a kind of source has recognized as its own. */
export interface RecognizedLink {
  kindId: SourceKindId;
  /** The link in the kind's tidy form: kept with the source and shown to the user. */
  link: string;
  /** True when the link is of one episode or video, not of a whole show, channel, or playlist. */
  isOfOneItem: boolean;
}

/** Episodes as a kind lists them for one request. */
export interface EpisodeListing {
  /** The listed episodes, latest first. */
  episodes: ListedEpisode[];
  /**
   * How they relate to the episodes already known: "all" is everything the source has now (it replaces
   * them), "part" adds to them (its latest ones, or older ones), "unchanged" says the source has nothing
   * new since the list state was made (no episodes come with it).
   */
  coverage: "all" | "part" | "unchanged";
  /** True when the source has older episodes than the known and listed ones, to be had on request. */
  hasOlder: boolean;
  /** What the kind wants back on the next request (e.g. what a conditional request needs). */
  listState: Record<string, string>;
  /** The source's new place, when the kind found that it moved (e.g. a show's feed changed hosts). */
  locator?: Record<string, string>;
}

/** A source as its kind describes it from a link. */
export interface SourceDescription {
  kindId: SourceKindId;
  link: string;
  name: string;
  pictureUrl: string | null;
  /** Where the kind reads the source from, in its own terms; kept with the source. */
  locator: Record<string, string>;
  /** The source's first list. */
  listing: EpisodeListing;
  /** The episode the link was of, when it was the link of one episode. */
  linkedEpisodeId: string | null;
}

/** What a kind needs to know of a source to list it. */
export type ListedSource = Pick<Source, "kindId" | "link" | "locator" | "options">;

/** A request for a source's episodes. */
export interface EpisodeListRequest {
  source: ListedSource;
  /** "latest": its newest episodes, down to those already known. "older": the next ones after them. */
  range: "latest" | "older";
  /** The ids of the episodes already in the source's list. */
  knownEpisodeIds: ReadonlySet<string>;
  /** What the kind returned as the list state last time (empty the first time). */
  listState: Readonly<Record<string, string>>;
  signal: AbortSignal;
}

/** A request for an episode's sound. */
export interface SoundFetchRequest {
  episode: ListedEpisode;
  /**
   * The id of one of the item's `audioFormats`, for a sound kept as it is (a container that needs it is
   * repaired); none for the kind's best sound, which is converted afterwards.
   */
  audioFormatId?: string;
  /**
   * An existing folder for the fetched file (the kind names the file). It is empty, or holds what an
   * interrupted fetch of the same left there, which the fetch then carries on from where it can.
   */
  targetFolderPath: string;
  onProgress: (progress: DownloadProgress) => void;
  /**
   * Called before the sound arrives, with the file it is written to as it arrives (it may not be there
   * yet), so it can be read meanwhile; called again where the fetch starts over in another file. A kind
   * that can't tell doesn't call it.
   */
  onArriving?: (sound: ArrivingSound) => void;
  signal: AbortSignal;
}

/** The file an episode's sound is being written to as it arrives. */
export interface ArrivingSound {
  /** The file as it is written; the kind may give it another name once it is complete. */
  filePath: string;
  /** The exact time the episode came out (ISO time), when the fetch told it; null otherwise. */
  publishedAt: string | null;
}

/** An episode's sound, fetched into a file. */
export interface FetchedSound {
  filePath: string;
  /** True when the file is an MP3, which is kept as it is. */
  isMp3: boolean;
  /** The exact time the episode came out (ISO time), when fetching told it; null otherwise. */
  publishedAt: string | null;
}

/** The one episode or video a link is of. */
export interface LinkedItemDescription {
  kindId: SourceKindId;
  episode: ListedEpisode;
  /** The show or channel it belongs to. */
  sourceName: string;
  pictureUrl: string | null;
  /** The qualities it can be saved in as a video file; empty for sound alone. */
  videoQualities: VideoQuality[];
  /** Its source's own sound streams, which can be saved as they are, the best first. */
  audioFormats: AudioFormat[];
}

/** A request for a video file. */
export interface VideoFetchRequest {
  episode: ListedEpisode;
  /** The id of one of the item's `videoQualities`. */
  qualityId: string;
  /**
   * An existing folder for the fetched file (the kind names the file). It is empty, or holds what an
   * interrupted fetch of the same left there, which the fetch then carries on from where it can.
   */
  targetFolderPath: string;
  onProgress: (progress: DownloadProgress) => void;
  /**
   * Called as a video fetched as a picture and a sound has them joined into one file: first with null,
   * as the joining begins, then with how far it is (0 to 1). Not called for a video fetched as one file.
   */
  onJoining?: (joinedFraction: number | null) => void;
  signal: AbortSignal;
}

/** The kinds of source as the rest of the main process reaches them. */
export interface SourceKindLookup {
  /** Returns what the first kind that knows a pasted link makes of it; null when none does. */
  recognize(link: string): RecognizedLink | null;
  get(kindId: SourceKindId): SourceKind;
}

/**
 * One kind of source (a podcast feed, Apple Podcasts, Podcast Addict, YouTube) behind the interface the
 * rest of the app uses. Every method that goes to the network fails with a `PlainFailure` whose reason
 * the user can read, or with `StoppedOnRequest` when its signal stopped it.
 */
export interface SourceKind {
  readonly id: SourceKindId;

  /** Returns what the kind makes of a pasted link, or null when the link is not one of its own. */
  recognize(link: string): RecognizedLink | null;

  /**
   * Finds the source a recognized link leads to (for an episode's link: the show it belongs to): its
   * name, picture, place, and latest episodes.
   */
  describe(link: RecognizedLink, signal: AbortSignal): Promise<SourceDescription>;

  /** Lists a source's episodes. */
  listEpisodes(request: EpisodeListRequest): Promise<EpisodeListing>;

  /** Fetches an episode's sound into a file. */
  fetchSound(request: SoundFetchRequest): Promise<FetchedSound>;

  /** Describes the one episode or video a recognized link is of. */
  describeItem(link: RecognizedLink, signal: AbortSignal): Promise<LinkedItemDescription>;

  /** Fetches a video file (picture and sound in one MP4); only kinds that have video offer it. */
  fetchVideo?(request: VideoFetchRequest): Promise<{ filePath: string }>;
}
