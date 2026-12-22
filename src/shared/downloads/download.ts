import type { WorkTimes } from "@shared/timing/work-times";

/**
 * Where a download stands. A held download waits to be tried again by itself, later: its source asked for
 * what the app can't give now (e.g. YouTube asking this computer to sign in).
 */
export type DownloadState =
  "waiting" | "fetching" | "converting" | "held" | "finished" | "failed" | "cancelled";

/**
 * What a download makes: an MP3 file for the MP3 library ("sound"), named and tagged by its episode in
 * its album's folder in the waiting folder; or a file of its own: an MP3 file with the tags given
 * ("mp3File") or the source's own sound stream as it is ("originalAudio"), in the audio folder, or a video
 * file ("video"), in the videos folder.
 */
export type DownloadForm = "sound" | "mp3File" | "originalAudio" | "video";

/** One download as the pages show it. */
export interface Download {
  id: string;
  form: DownloadForm;
  /** The key of the episode it is of (see `createEpisodeKey`). */
  episodeKey: string;
  /** The channel it was asked from; null for a single link. */
  channelId: string | null;
  title: string;
  /** The album its file is tagged with; empty for a file without tags of the app's. */
  albumName: string;
  /**
   * The quality or format a video file or the source's own sound stream is saved in, e.g. "720p",
   * "Opus, 135 kbps (WEBM)"; null for an MP3 file.
   */
  qualityLabel: string | null;
  state: DownloadState;
  /**
   * How far fetching is (0 to 1), never going back; null while not known (e.g. the source doesn't state a
   * size).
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
  /** When its run began and is expected to end; null while no run of it has begun. */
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

/** How much all the downloads together fetch: now, and in each second of the last minute. */
export interface DownloadTraffic {
  /** The speed now, in bytes a second. */
  bytesPerSecond: number;
  /** The bytes fetched in each of the last 60 whole seconds, the oldest first. */
  lastMinuteBytesBySecond: number[];
}

/** Every download of this run of the app, in the order they were asked for. */
export interface DownloadsStatus {
  downloads: Download[];
  /**
   * The downloads asked for while others were still waiting or running, together; null while none is
   * waiting or running.
   */
  batch: DownloadBatchProgress | null;
  traffic: DownloadTraffic;
}

/** Returns true while a download is waiting its turn or being worked on. */
export function isDownloadActive(download: Pick<Download, "state">): boolean {
  return (
    download.state === "waiting" || download.state === "fetching" || download.state === "converting"
  );
}
