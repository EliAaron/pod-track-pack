import type { DownloadProgress } from "../../network/web-file-downloads";
import type { ArrivingSound } from "../source-kind";
import { toIsoTime } from "./json-fields";
import {
  ARRIVING_LINE_MARK,
  FETCHED_LINE_MARK,
  JOINING_LINE_MARK,
  LINE_VALUE_SEPARATOR,
  PROGRESS_LINE_MARK,
  SIZE_LINE_MARK,
  UNFINISHED_FILE_SUFFIX,
} from "./yt-dlp-arguments";

/** What yt-dlp puts before the extension of the file it joins a video into, until the joining is done. */
const JOINING_FILE_INFIX = ".temp";

/** The file a fetch ended with. */
export interface FetchedFile {
  filePath: string;
  /** The exact time the video came out (ISO time); null when yt-dlp didn't tell it. */
  publishedAt: string | null;
}

/** A video's picture and sound, both fetched, about to be joined into one file. */
export interface JoiningFiles {
  /** The file they are joined into, under the name it has until the joining is done. */
  unfinishedFilePath: string;
  /** How much the two fetched files take together: about what the joined file grows to. */
  fetchedBytes: number;
}

/** What a reader tells as it reads. */
interface FetchOutputListeners {
  /** Called with the file a fetch of sound is about to write. */
  onArriving?: (sound: ArrivingSound) => void;
  /** Called once a video's picture and sound are both fetched, as they are about to be joined. */
  onJoining?: (joining: JoiningFiles) => void;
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

  constructor(private readonly listeners: FetchOutputListeners = {}) {}

  /** Takes one line of the output. Returns how far the fetch is when the line tells; null otherwise. */
  readLine(line: string): DownloadProgress | null {
    if (line.startsWith(SIZE_LINE_MARK)) {
      this.expectedTotalBytes = readByteCount(line.slice(SIZE_LINE_MARK.length));
    } else if (line.startsWith(ARRIVING_LINE_MARK)) {
      this.tellArriving(line.slice(ARRIVING_LINE_MARK.length));
    } else if (line.startsWith(JOINING_LINE_MARK)) {
      this.tellJoining(line.slice(JOINING_LINE_MARK.length));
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
      this.listeners.onArriving?.({
        filePath: `${arrivingFile.filePath}${UNFINISHED_FILE_SUFFIX}`,
        publishedAt: arrivingFile.publishedAt,
      });
    }
  }

  /** Tells of the joining a line announces; none where the video came as one file (no picture's id). */
  private tellJoining(joiningValues: string): void {
    const separatorIndex = joiningValues.indexOf(LINE_VALUE_SEPARATOR);
    const pictureFormatId = joiningValues.slice(0, Math.max(0, separatorIndex)).trim();
    const filePath = joiningValues.slice(separatorIndex + 1).trim();
    if (
      separatorIndex < 0 ||
      pictureFormatId === "" ||
      pictureFormatId === "NA" ||
      filePath === ""
    ) {
      return;
    }
    this.listeners.onJoining?.({
      unfinishedFilePath: insertBeforeExtension(filePath, JOINING_FILE_INFIX),
      fetchedBytes: this.finishedFilesBytes + this.currentFileBytes,
    });
  }

  private readProgress(progressValues: string): DownloadProgress | null {
    const [arrivedBytes, totalBytes, estimatedTotalBytes] = progressValues
      .split(LINE_VALUE_SEPARATOR)
      .map(readByteCount);
    // Of a file that was there in full already, only the total is told
    const receivedBytes = arrivedBytes ?? totalBytes ?? null;
    if (receivedBytes === null) {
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

/** Returns a file's path with text put before its extension, e.g. "fetched.temp.mp4". */
function insertBeforeExtension(filePath: string, text: string): string {
  const nameStart = Math.max(filePath.lastIndexOf("\\"), filePath.lastIndexOf("/")) + 1;
  const extensionStart = filePath.lastIndexOf(".");
  return extensionStart > nameStart
    ? `${filePath.slice(0, extensionStart)}${text}${filePath.slice(extensionStart)}`
    : `${filePath}${text}`;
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
