/** Where a download stands. */
export type DownloadState =
  "waiting" | "fetching" | "converting" | "finished" | "failed" | "cancelled";

/** What a download makes: an MP3 file for the player, or a video file for the computer. */
export type DownloadForm = "sound" | "video";

/** One download as the pages show it. */
export interface Download {
  id: string;
  form: DownloadForm;
  /** The key of the episode it is of (see `createEpisodeKey`). */
  episodeKey: string;
  /** The channel it was asked from; null for a single link. */
  channelId: string | null;
  title: string;
  /** The album its file is tagged with; empty for a video file. */
  albumName: string;
  /** The quality a video file is saved in, e.g. "720p"; null for sound. */
  videoQualityLabel: string | null;
  state: DownloadState;
  /**
   * How far fetching is (0 to 1), never going back; null while not known (e.g. the source doesn't state a
   * size).
   */
  fetchedFraction: number | null;
  receivedBytes: number;
  totalBytes: number | null;
  /**
   * How far converting is (0 to 1), never going back; it may start while fetching still goes on (the
   * sound is converted as it arrives). Null while not known (e.g. before it starts).
   */
  convertedFraction: number | null;
  /** Why it failed, in plain words; null unless it failed. */
  failureReason: string | null;
  /** The finished file; null until finished. */
  filePath: string | null;
}

/** Every download of this run of the app, in the order they were asked for. */
export interface DownloadsStatus {
  downloads: Download[];
  /**
   * How far the downloads asked for together are, as one fraction (0 to 1) that only grows as they go on
   * (more asked for meanwhile join them); null while none is waiting or running.
   */
  batchDoneFraction: number | null;
}

/** Returns true while a download is waiting its turn or being worked on. */
export function isDownloadActive(download: Pick<Download, "state">): boolean {
  return (
    download.state === "waiting" || download.state === "fetching" || download.state === "converting"
  );
}
