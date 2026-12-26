import type { Download } from "@shared/downloads/download";
import type { Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";
import {
  isDownloadSentWhenReady,
  isWaitingFileSentWhenReady,
  type DownloadedFile,
  type FilesToSendSelection,
  type SendWhenReadyMarks,
} from "@shared/mp3-library/send-when-ready";
import { addFilesToAlbums, type AlbumFile } from "@/mp3-library-lists/album-files";
import type { ListedAlbum, ListedFile } from "@/mp3-library-lists/listed-file";

/** What the To send list is made of. */
interface ToSendFacts {
  /** The files that wait, by album. */
  waitingAlbums: readonly Mp3LibraryAlbum[];
  /** The downloads for the MP3 library whose files are still to come. */
  downloadsToCome: readonly Download[];
  /** The downloads whose finished files took their places among the waiting files. */
  downloadedFiles: readonly DownloadedFile[];
}

/**
 * Returns the To send list's albums: the files that wait, and among them a row for each download whose
 * file is still to come, in its album at the place of its title. A file keeps the row of the download that
 * brought it, so the row stays as it is when the file takes the download's place.
 */
export function listToSendAlbums({
  waitingAlbums,
  downloadsToCome,
  downloadedFiles,
}: ToSendFacts): readonly ListedAlbum[] {
  const downloadIdsByPath = new Map(
    downloadedFiles.map((file) => [file.relativePath, file.downloadId]),
  );
  const albums = waitingAlbums.map((album) => ({
    name: album.name,
    files: album.files.map((file): ListedFile => {
      const downloadId = downloadIdsByPath.get(file.relativePath);
      return downloadId === undefined ? file : { ...file, rowKey: createRowKey(downloadId) };
    }),
  }));
  return addFilesToAlbums(albums, downloadsToCome.map(describeDownloadToCome));
}

/** Describes a download whose file is still to come as a file of its album. */
function describeDownloadToCome(download: Download): AlbumFile {
  return {
    albumName: download.albumName,
    file: {
      relativePath: "",
      name: download.title,
      albumTag: null,
      titleTag: null,
      pageUrl: download.pageUrl,
      plannedChanges: null,
      sizeBytes: 0,
      rowKey: createRowKey(download.id),
      download,
    },
  };
}

/** The key of the row of a download and, later, of its file: no file's path looks like it. */
function createRowKey(downloadId: string): string {
  return `download:${downloadId}`;
}

/** Returns how a request names the given files of the To send list. */
export function nameFilesToSend(files: readonly ListedFile[]): FilesToSendSelection {
  return {
    relativePaths: files.flatMap((file) => (file.download ? [] : [file.relativePath])),
    downloadIds: files.flatMap((file) => (file.download ? [file.download.id] : [])),
  };
}

/** Returns true for a file of the To send list that is sent automatically (marked "Send when ready"). */
export function isFileSentWhenReady(marks: SendWhenReadyMarks, file: ListedFile): boolean {
  return file.download
    ? isDownloadSentWhenReady(marks, file.download.id)
    : isWaitingFileSentWhenReady(marks, file.relativePath);
}
