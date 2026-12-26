import type { Download } from "@shared/downloads/download";

/**
 * Files of the To send list, as a request names them: the files that wait, and the downloads for the MP3
 * library whose files are still to come.
 */
export interface FilesToSendSelection {
  /** Waiting files, by their paths below the waiting folder. */
  relativePaths: string[];
  /** Downloads whose files are still to come, by their ids. */
  downloadIds: string[];
}

/**
 * Which of the files to send are marked "Send when ready": a marked file is sent to the MP3 library by
 * itself once it is downloaded and the MP3 library is connected.
 */
export interface SendWhenReadyMarks {
  /**
   * True while every file is marked but the excepted ones (the MP3 library's `Send automatically`); false
   * while only the excepted ones are.
   */
  isMarkedByDefault: boolean;
  /** The files whose mark differs from the default. */
  exceptions: FilesToSendSelection;
}

/** A download for the MP3 library whose finished file took its place among the files to send. */
export interface DownloadedFile {
  downloadId: string;
  /** The file's path below the waiting folder. */
  relativePath: string;
}

/** Returns the marks while no file's mark differs from the default. */
export function createSendWhenReadyMarks(isMarkedByDefault: boolean): SendWhenReadyMarks {
  return { isMarkedByDefault, exceptions: { relativePaths: [], downloadIds: [] } };
}

/** Returns true for a waiting file that is marked, named by its path below the waiting folder. */
export function isWaitingFileSentWhenReady(
  marks: SendWhenReadyMarks,
  relativePath: string,
): boolean {
  return marks.isMarkedByDefault !== marks.exceptions.relativePaths.includes(relativePath);
}

/** Returns true for a download whose file, still to come, is marked. */
export function isDownloadSentWhenReady(marks: SendWhenReadyMarks, downloadId: string): boolean {
  return marks.isMarkedByDefault !== marks.exceptions.downloadIds.includes(downloadId);
}

/** Returns the marks with the named files marked, or not marked. */
export function markFiles(
  marks: SendWhenReadyMarks,
  files: FilesToSendSelection,
  isMarked: boolean,
): SendWhenReadyMarks {
  const isExcepted = isMarked !== marks.isMarkedByDefault;
  return {
    ...marks,
    exceptions: {
      relativePaths: changeMembers(marks.exceptions.relativePaths, files.relativePaths, isExcepted),
      downloadIds: changeMembers(marks.exceptions.downloadIds, files.downloadIds, isExcepted),
    },
  };
}

/**
 * Returns the marks once a download's finished file took its place: the file is marked as the download
 * was, whatever was kept of an earlier file of its name.
 */
export function moveMarkToFile(
  marks: SendWhenReadyMarks,
  { downloadId, relativePath }: DownloadedFile,
): SendWhenReadyMarks {
  const wasExcepted = marks.exceptions.downloadIds.includes(downloadId);
  return {
    ...marks,
    exceptions: {
      relativePaths: changeMembers(marks.exceptions.relativePaths, [relativePath], wasExcepted),
      downloadIds: changeMembers(marks.exceptions.downloadIds, [downloadId], false),
    },
  };
}

/** Returns the marks without what they keep of files that aren't among the given ones (any more). */
export function keepMarksOf(
  marks: SendWhenReadyMarks,
  files: FilesToSendSelection,
): SendWhenReadyMarks {
  const relativePaths = new Set(files.relativePaths);
  const downloadIds = new Set(files.downloadIds);
  return {
    ...marks,
    exceptions: {
      relativePaths: marks.exceptions.relativePaths.filter((path) => relativePaths.has(path)),
      downloadIds: marks.exceptions.downloadIds.filter((id) => downloadIds.has(id)),
    },
  };
}

/** Returns the ones of the waiting files that are marked, in their order. */
export function leaveMarkedFiles<TFile extends { relativePath: string }>(
  files: readonly TFile[],
  marks: SendWhenReadyMarks,
): TFile[] {
  return files.filter((file) => isWaitingFileSentWhenReady(marks, file.relativePath));
}

/**
 * Returns the downloads for the MP3 library whose files are still to come, in the order they were asked
 * for: those that haven't ended, the failed ones (they can be tried again), and a finished one until its
 * file took its place among the files to send.
 */
export function listDownloadsToCome(
  downloads: readonly Download[],
  downloadedFiles: readonly DownloadedFile[],
): Download[] {
  const downloadedIds = new Set(downloadedFiles.map((file) => file.downloadId));
  return downloads.filter(
    (download) =>
      download.form === "sound" &&
      download.state !== "cancelled" &&
      !downloadedIds.has(download.id),
  );
}

/** Returns the list with the members in it (each once), or without them. */
function changeMembers(
  list: readonly string[],
  members: readonly string[],
  isMember: boolean,
): string[] {
  const others = list.filter((entry) => !members.includes(entry));
  return isMember ? [...others, ...new Set(members)] : others;
}
