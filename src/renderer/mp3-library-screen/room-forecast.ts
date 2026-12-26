import type { CopyingFile, CopyingProgress } from "@shared/mp3-library/mp3-library";
import type { SendWhenReadyMarks } from "@shared/mp3-library/send-when-ready";
import {
  measureFilesToSend,
  planRoomAfterSending,
  type RoomAfterSending,
  type SizeToSend,
} from "@/mp3-library/room-after-sending";
import { getRowKey, type ListedFile } from "@/mp3-library-lists/listed-file";
import { isFileSentWhenReady } from "./to-send-list";

/** How much the files of the To send list take, by what has them sent. */
export interface ToSendSizes {
  all: SizeToSend;
  /** The ticked files; null while none is ticked. */
  selected: SizeToSend | null;
  /** The files that are sent automatically. */
  automatic: SizeToSend;
  /** The ticked files and the automatically sent ones together, each file once. */
  selectedAndAutomatic: SizeToSend;
}

/** What tells the files of the To send list apart. */
interface ToSendFileFacts {
  /** The ticked files, by `getRowKey`. */
  tickedKeys: ReadonlySet<string>;
  /** Which files are sent automatically. */
  marks: SendWhenReadyMarks;
  copyingFile: CopyingFile | null;
}

/** Returns how much the files of the To send list take, by what has them sent. */
export function measureToSendFiles(
  files: readonly ListedFile[],
  { tickedKeys, marks, copyingFile }: ToSendFileFacts,
): ToSendSizes {
  const isTicked = (file: ListedFile) => tickedKeys.has(getRowKey(file));
  const isAutomatic = (file: ListedFile) => isFileSentWhenReady(marks, file);
  const measure = (counted: readonly ListedFile[]) => measureFilesToSend(counted, copyingFile);
  return {
    all: measure(files),
    selected: files.some(isTicked) ? measure(files.filter(isTicked)) : null,
    automatic: measure(files.filter(isAutomatic)),
    selectedAndAutomatic: measure(files.filter((file) => isTicked(file) || isAutomatic(file))),
  };
}

/** The room after sending certain files. */
export interface RoomAfterFiles extends RoomAfterSending {
  /** Which files it is about, e.g. "After sending all". */
  label: string;
  /** True when downloads are among them, whose files' sizes are only estimated. */
  isEstimated: boolean;
}

/** What the files to send make of the MP3 library's free space. */
export interface RoomForecast {
  /**
   * What the files that go next fill of it: the ones being sent, or else the ticked and the automatically
   * sent ones.
   */
  nextBytes: number;
  /** What the other files to send fill of it after them. */
  laterBytes: number;
  /** The room after the sending in progress, or else after the files a sending would take; null for none. */
  after: RoomAfterFiles | null;
}

/** How far a sending is, as far as its room is concerned. */
type SendingSize = Pick<CopyingProgress, "copiedBytes" | "totalBytes">;

/** Returns what the files to send make of the MP3 library's free space, during a sending or before one. */
export function forecastRoom(
  freeBytes: number,
  sizes: ToSendSizes,
  sending: SendingSize | null,
): RoomForecast {
  const next = sending
    ? sending.totalBytes - sending.copiedBytes
    : sizes.selectedAndAutomatic.sizeBytes;
  const later = Math.max(0, sizes.all.sizeBytes - next);
  const nextBytes = Math.min(next, freeBytes);
  return {
    nextBytes,
    laterBytes: Math.min(later, freeBytes - nextBytes),
    after: sending
      ? describeRoomAfter("After sending", freeBytes, { sizeBytes: next, isEstimated: false })
      : forecastRoomBeforeSending(freeBytes, sizes),
  };
}

/**
 * Returns the room after what a sending would take now: the ticked files, with the automatically sent ones,
 * which go by themselves in any case; all files while none is ticked.
 */
function forecastRoomBeforeSending(
  freeBytes: number,
  { all, selected, selectedAndAutomatic }: ToSendSizes,
): RoomAfterFiles | null {
  if (all.sizeBytes === 0) {
    return null;
  }
  if (selected === null) {
    return describeRoomAfter("After sending all", freeBytes, all);
  }
  const hasMoreAutomatic = selectedAndAutomatic.sizeBytes > selected.sizeBytes;
  return describeRoomAfter(
    hasMoreAutomatic ? "After sending selected + automatic" : "After sending selected",
    freeBytes,
    selectedAndAutomatic,
  );
}

function describeRoomAfter(
  label: string,
  freeBytes: number,
  { sizeBytes, isEstimated }: SizeToSend,
): RoomAfterFiles {
  return { label, isEstimated, ...planRoomAfterSending(freeBytes, sizeBytes) };
}
