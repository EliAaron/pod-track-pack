import type { DownloadProgress } from "../../network/web-requests";
import type { ArrivingSound } from "../source-kind";
import { toIsoTime } from "./json-fields";
import {
  ARRIVING_LINE_MARK,
  FETCHED_LINE_MARK,
  LINE_VALUE_SEPARATOR,
  PROGRESS_LINE_MARK,
  SIZE_LINE_MARK,
  UNFINISHED_FILE_SUFFIX,
} from "./yt-dlp-arguments";

/** The file a fetch ended with. */
export interface FetchedFile {
  filePath: string;
  /** The exact time the video came out (ISO time); null when yt-dlp didn't tell it. */
  publishedAt: string | null;
}

/**
 * Follows what yt-dlp writes on its standard output while it fetches (the lines are described where the
 * fetch's arguments are made).
 */
export class FetchOutputReader {
  /** The size of everything being fetched, where yt-dlp knew it beforehand. */
  private expectedTotalBytes: number | null = null;
  /** The size of the files already fetched in full (a video's picture, while its sound is fetched). */
  private finishedFilesBytes = 0;
  /** How much of the file being fetched has arrived. */
  private currentFileBytes = 0;
  private fetchedFile: FetchedFile | null = null;

  /** @param onArriving Called with the file a fetch of sound is about to write. */
  constructor(private readonly onArriving?: (sound: ArrivingSound) => void) {}

  /** Takes one line of the output. Returns how far the fetch is when the line tells; null otherwise. */
  readLine(line: string): DownloadProgress | null {
    if (line.startsWith(SIZE_LINE_MARK)) {
      this.expectedTotalBytes = readByteCount(line.slice(SIZE_LINE_MARK.length));
    } else if (line.startsWith(ARRIVING_LINE_MARK)) {
      this.tellArriving(line.slice(ARRIVING_LINE_MARK.length));
    } else if (line.startsWith(FETCHED_LINE_MARK)) {
      this.fetchedFile = readFileLine(line.slice(FETCHED_LINE_MARK.length));
    } else if (line.startsWith(PROGRESS_LINE_MARK)) {
      return this.readProgress(line.slice(PROGRESS_LINE_MARK.length));
    }
    return null;
  }

  /** Returns the finished file; null when the output told of none (yet). */
  getFetchedFile(): FetchedFile | null {
    return this.fetchedFile;
  }

  private tellArriving(arrivingValues: string): void {
    const arrivingFile = readFileLine(arrivingValues);
    if (arrivingFile) {
      this.onArriving?.({
        filePath: `${arrivingFile.filePath}${UNFINISHED_FILE_SUFFIX}`,
        publishedAt: arrivingFile.publishedAt,
      });
    }
  }

  private readProgress(progressValues: string): DownloadProgress | null {
    const [receivedBytes, totalBytes, estimatedTotalBytes] = progressValues
      .split(LINE_VALUE_SEPARATOR)
      .map(readByteCount);
    if (receivedBytes === undefined || receivedBytes === null) {
      return null;
    }
    // The count starting over tells that the next file is being fetched
    if (receivedBytes < this.currentFileBytes) {
      this.finishedFilesBytes += this.currentFileBytes;
    }
    this.currentFileBytes = receivedBytes;
    const allReceivedBytes = this.finishedFilesBytes + receivedBytes;
    const isFirstFile = this.finishedFilesBytes === 0;
    const allTotalBytes =
      this.expectedTotalBytes ?? (isFirstFile ? (totalBytes ?? estimatedTotalBytes ?? null) : null);
    return {
      receivedBytes: allReceivedBytes,
      // An expected size that turns out too small must not show more than everything as received
      totalBytes: allTotalBytes === null ? null : Math.max(allTotalBytes, allReceivedBytes),
    };
  }
}

/** Reads a count of bytes as yt-dlp writes it (it may write a fraction); null for a value not known. */
function readByteCount(text: string): number | null {
  const byteCount = Number(text.trim());
  return text.trim() !== "" && Number.isFinite(byteCount) && byteCount >= 0
    ? Math.round(byteCount)
    : null;
}

/** Reads "upload time|file path"; null when no file is named. */
function readFileLine(lineValues: string): FetchedFile | null {
  const separatorIndex = lineValues.indexOf(LINE_VALUE_SEPARATOR);
  const filePath = lineValues.slice(separatorIndex + 1).trim();
  if (separatorIndex < 0 || filePath === "") {
    return null;
  }
  const uploadSeconds = Number(lineValues.slice(0, separatorIndex));
  return {
    filePath,
    publishedAt:
      Number.isFinite(uploadSeconds) && uploadSeconds > 0 ? toIsoTime(uploadSeconds) : null,
  };
}
