// The arguments yt-dlp is run with, each kind of run in one place.

/** What yt-dlp's line about the size of what it is about to fetch starts with. */
export const SIZE_LINE_MARK = "[size]";

/** What yt-dlp's progress lines start with. */
export const PROGRESS_LINE_MARK = "[fetching]";

/** What yt-dlp's line about the finished file starts with. */
export const FETCHED_LINE_MARK = "[fetched]";

/** What yt-dlp's line about the file it is about to write starts with (fetches of sound only). */
export const ARRIVING_LINE_MARK = "[arriving]";

/**
 * What yt-dlp adds to a file's name while it writes it; it renames the file once it is complete (it is
 * not told otherwise, with `--no-part`).
 */
export const UNFINISHED_FILE_SUFFIX = ".part";

/** Separates the values inside those lines. */
export const LINE_VALUE_SEPARATOR = "|";

/** The file name (before its extension) of what a fetch writes into its folder. */
const FETCHED_FILE_STEM = "fetched";

/** What every run needs to know of this computer. */
interface YtDlpSetup {
  /** A program that runs JavaScript as Node does, which yt-dlp needs for YouTube. */
  javaScriptRuntimePath: string;
  /** The folder yt-dlp keeps what it can use again in (e.g. YouTube's player code). */
  cacheFolderPath: string;
}

/**
 * The arguments every run starts with: the Windows certificate store is trusted (this computer's network
 * filter replaces certificates), nothing is read from the user's own yt-dlp settings, yt-dlp doesn't
 * update itself (the app does), its output is UTF-8, and JavaScript is run by the given program alone.
 */
export function createCommonArguments(setup: YtDlpSetup): string[] {
  return [
    "--compat-options",
    "no-certifi",
    "--ignore-config",
    "--no-update",
    "--encoding",
    "utf-8",
    "--no-js-runtimes",
    "--js-runtimes",
    `node:${setup.javaScriptRuntimePath}`,
    "--cache-dir",
    setup.cacheFolderPath,
  ];
}

/**
 * The arguments common to listing a channel's tab or a playlist without visiting each video.
 *
 * @param entryLimit How many entries to list, from the list's start; null for the whole list.
 */
function createFlatListArguments(entryLimit: number | null): string[] {
  return [
    "--flat-playlist",
    // Gives each entry a date, if only a rough one ("3 weeks ago")
    "--extractor-args",
    "youtubetab:approximate_date",
    ...(entryLimit === null ? [] : ["--playlist-end", String(entryLimit)]),
  ];
}

/**
 * Lists entries from a list's start, each as a line of JSON as soon as it is known (so the run can be
 * stopped once enough is read).
 *
 * @param entryLimit How many entries to list at most; null for the whole list.
 */
export function createEntryLinesArguments(
  listAddress: string,
  entryLimit: number | null,
): string[] {
  return [...createFlatListArguments(entryLimit), "--lazy-playlist", "--dump-json", listAddress];
}

/**
 * Lists a list's entries together with what is known of the list itself, as one JSON value.
 *
 * @param entryLimit How many entries to list, from the list's start; null for the whole list.
 */
export function createListDescriptionArguments(
  listAddress: string,
  entryLimit: number | null,
): string[] {
  return [...createFlatListArguments(entryLimit), "--dump-single-json", listAddress];
}

/**
 * The arguments for a run about one video whose page the app fetched itself, as a browser does: yt-dlp
 * doesn't ask for the page again (it would ask in its own way, which this computer's network filter
 * blocks), and tells YouTube's player the visitor token the page carried, which YouTube wants before it
 * gives a video.
 */
export function createFetchedPageArguments(visitorData: string): string[] {
  return ["--extractor-args", `youtube:player_skip=webpage;visitor_data=${visitorData}`];
}

/** Describes one video (its formats too) as one JSON value. */
export function createVideoDescriptionArguments(videoLink: string): string[] {
  return ["--no-playlist", "--dump-single-json", videoLink];
}

/**
 * Fetches a video's best sound alone, as YouTube has it (the app converts it itself). A broadcast still
 * running is left alone. Before fetching, yt-dlp writes one more line, "[arriving]upload time|file path":
 * the file it is about to write (under `UNFINISHED_FILE_SUFFIX` until it is complete), so the sound can be
 * read as it arrives.
 */
export function createSoundFetchArguments(videoLink: string, targetFolderPath: string): string[] {
  return [
    "--format",
    "bestaudio/best",
    // The file is converted afterwards anyway, so yt-dlp needn't repair its container (which needs ffmpeg)
    "--fixup",
    "never",
    "--print",
    `before_dl:${ARRIVING_LINE_MARK}%(timestamp)s${LINE_VALUE_SEPARATOR}%(filename)s`,
    ...createFetchArguments(videoLink, targetFolderPath),
  ];
}

/**
 * Fetches a video at one height with its sound, joined by ffmpeg into one MP4 file. Picture in H.264 and
 * sound in AAC are preferred, which every player of MP4 files plays.
 */
export function createVideoFetchArguments(
  videoLink: string,
  heightPixels: number,
  targetFolderPath: string,
  ffmpegPath: string,
): string[] {
  const atHeight = `[height=${heightPixels}]`;
  return [
    "--format",
    [
      `bestvideo${atHeight}[vcodec^=avc1]+bestaudio[ext=m4a]`,
      `bestvideo${atHeight}[ext=mp4]+bestaudio[ext=m4a]`,
      `best${atHeight}[ext=mp4]`,
      `bestvideo${atHeight}+bestaudio`,
      `best${atHeight}`,
    ].join("/"),
    "--merge-output-format",
    "mp4",
    "--ffmpeg-location",
    ffmpegPath,
    ...createFetchArguments(videoLink, targetFolderPath),
  ];
}

/**
 * The arguments common to fetching: one file into the folder, and on the standard output
 * - before fetching, one line of "[size]bytes": the size of everything about to be fetched;
 * - while fetching, lines of "[fetching]received|total|estimated total", in bytes, of the one file being
 *   fetched (a video's picture and sound are two files, fetched one after the other);
 * - at the end, one line of "[fetched]upload time|file path" (the time in seconds since 1970).
 * A value that is not known is written as "NA".
 */
function createFetchArguments(videoLink: string, targetFolderPath: string): string[] {
  const progressValues = ["downloaded_bytes", "total_bytes", "total_bytes_estimate"]
    .map((field) => `%(progress.${field})s`)
    .join(LINE_VALUE_SEPARATOR);
  return [
    "--no-playlist",
    "--match-filters",
    "!is_live",
    "--paths",
    targetFolderPath,
    "--output",
    `${FETCHED_FILE_STEM}.%(ext)s`,
    "--no-simulate",
    "--progress",
    "--newline",
    "--progress-template",
    `download:${PROGRESS_LINE_MARK}${progressValues}`,
    "--print",
    `before_dl:${SIZE_LINE_MARK}%(filesize,filesize_approx)s`,
    "--print",
    `after_move:${FETCHED_LINE_MARK}%(timestamp)s${LINE_VALUE_SEPARATOR}%(filepath)s`,
    videoLink,
  ];
}
