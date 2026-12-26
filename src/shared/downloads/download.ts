import type { WorkTimes } from "@shared/timing/work-times";

/**
 * Where a download stands. A paused download waits for the user to continue it, and keeps what arrived of
 * it. A held download waits to be tried again by itself, later: its source asked for what the app can't
 * give now (e.g. YouTube asking this computer to sign in).
 */
export type DownloadState =
  "waiting" | "fetching" | "converting" | "paused" | "held" | "finished" | "failed" | "cancelled";

/**
 * What a download makes: an MP3 file for the MP3 library ("sound"), named and tagged by its episode in
 * its album's folder in the waiting folder; or a file of its own: an MP3 file with the tags given
 * ("mp3File") or the source's own sound stream as it is ("originalAudio"), in the audio folder, a video
 * file ("video"), in the videos folder, or the file of any type a link leads to ("linkedFile"), in the
 * files folder.
 */
export type DownloadForm = "sound" | "mp3File" | "originalAudio" | "video" | "linkedFile";

/** One download as the pages show it. */
export interface Download {
  id: string;
  form: DownloadForm;
  /** The key of the episode it is of (see `createEpisodeKey`), or of the linked file (`LinkedFile.key`). */
  episodeKey: string;
  /** The channel it was asked from; null for a single link. */
  channelId: string | null;
  /** The title of the episode it is of, or the linked file's name. */
  title: string;
  /** The page of the episode it is of, or the linked file's link; null where its source gives none. */
  pageUrl: string | null;
  /** The album its file is tagged with; empty for a file without tags of the app's. */
  albumName: string;
  /**
   * The MP3 libraries the user chose for its file, by their ids; null where its channel decides (see
   * `findDestinationLibraryIds`), and for a file of its own.
   */
  chosenLibraryIds: string[] | null;
  /**
   * The quality or format a video file or the source's own sound stream is saved in, or a linked file's
   * type, e.g. "720p", "Opus, 135 kbps (WEBM)", "ZIP"; null for an MP3 file, and where the type isn't known.
   */
  qualityLabel: string | null;
  /**
   * About how large the finished file will be, for an MP3 file; null while it can't be told (and for the
   * other forms).
   */
  estimatedSizeBytes: number | null;
  state: DownloadState;
  /**
   * How far fetching is (0 to 1), never going back unless it starts over; null while not known (e.g. the
   * source doesn't state a size). A paused download keeps it.
   */
  fetchedFraction: number | null;
  receivedBytes: number;
  totalBytes: number | null;
  /**
   * How far converting is (0 to 1), never going back; it may start while fetching still goes on (an MP3
   * file is written as its sound arrives). For a video, how far its picture and sound are joined. Null
   * while not known (e.g. before it starts).
   */
  convertedFraction: number | null;
  /** How fast it is fetched now, in bytes a second; null while it isn't fetched, or not measured yet. */
  fetchSpeedBytesPerSecond: number | null;
  /**
   * When its run began and is expected to end; null while it doesn't run. The time it was paused isn't
   * counted: a download that carries on seems to have begun that much later.
   */
  times: WorkTimes | null;
  /** When its run ended (finished, held, failed, or cancelled); null until then. */
  endedAtMilliseconds: number | null;
  /** Why it failed or is held, in plain words; null otherwise. */
  failureReason: string | null;
  /** When a held download is tried again by itself (milliseconds since 1970); null unless it is held. */
  retryAtMilliseconds: number | null;
  /** The finished file; null until finished. */
  filePath: string | null;
}

/** How far the downloads asked for together are, and their times. */
export interface DownloadBatchProgress {
  /** How far they are as one fraction (0 to 1), only growing as they go on (apart from more joining). */
  doneFraction: number;
  times: WorkTimes;
}

/**
 * Every download of this run of the app, and the unfinished ones of the run before it, in the order they
 * were asked for.
 */
export interface DownloadsStatus {
  downloads: Download[];
  /**
   * The downloads asked for while others were still waiting or running, together; null while none is
   * waiting or running.
   */
  batch: DownloadBatchProgress | null;
}

/** Returns true while a download is waiting its turn or being worked on. */
export function isDownloadActive(download: Pick<Download, "state">): boolean {
  return (
    download.state === "waiting" || download.state === "fetching" || download.state === "converting"
  );
}

/**
 * Returns true for a download that is worked on but none of whose file has arrived yet: its source is
 * still being asked for it (YouTube takes several seconds to look a video up).
 */
export function isDownloadStarting(download: Pick<Download, "state" | "receivedBytes">): boolean {
  return download.state === "fetching" && download.receivedBytes === 0;
}

/** Returns true for a download that can be paused: one waiting, worked on, or held. */
export function isDownloadPausable(download: Pick<Download, "state">): boolean {
  return isDownloadActive(download) || download.state === "held";
}

/**
 * Returns true for a download that hasn't ended: it is waiting, worked on, held, or paused. It carries on
 * after the app was closed.
 */
export function isDownloadUnfinished(download: Pick<Download, "state">): boolean {
  return isDownloadPausable(download) || download.state === "paused";
}
