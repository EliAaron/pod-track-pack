import { join } from "node:path";
import type { LinkedFile } from "@shared/single-link/linked-file";
import { splitFileName } from "../files/file-name-parts";
import { markAsFromInternet } from "../files/internet-mark";
import { downloadWebFileResumably } from "../network/web-file-downloads";
import type { DownloadTask, DownloadTaskContext } from "./download-task";
import { placeOwnFile } from "./own-file-placement";

/** What a file is called while it arrives. */
const ARRIVING_FILE_NAME = "arriving-file";

/** Everything needed to download the file a link leads to. */
export type LinkedFileDownloadRequest = Pick<LinkedFile, "key" | "link" | "name" | "typeLabel">;

/** What downloading a linked file works with. */
export interface LinkedFileDownloadDependencies {
  /** The folder linked files are saved in; fails plainly where it can't be used. */
  getFilesFolderPath: () => string;
}

/**
 * Creates the download of the file a link leads to: fetched as it is, marked as a file from the internet,
 * and put in the files folder under its name.
 */
export function createLinkedFileDownloadTask(
  request: LinkedFileDownloadRequest,
  dependencies: LinkedFileDownloadDependencies,
): DownloadTask {
  return {
    form: "linkedFile",
    subject: {
      episodeKey: request.key,
      channelId: null,
      title: request.name,
      pageUrl: request.link,
      albumName: "",
      chosenLibraryIds: null,
      qualityLabel: request.typeLabel,
      estimatedSizeBytes: null,
    },
    run: (context) => downloadLinkedFile(request, dependencies, context),
  };
}

/** Fetches the file and puts it in the files folder; returns its path there. */
async function downloadLinkedFile(
  request: LinkedFileDownloadRequest,
  dependencies: LinkedFileDownloadDependencies,
  context: DownloadTaskContext,
): Promise<string> {
  // Before the file: a folder that can't be used fails the download before it fetches anything
  const filesFolderPath = dependencies.getFilesFolderPath();
  const arrivingFilePath = join(context.temporaryFolderPath, ARRIVING_FILE_NAME);
  await downloadWebFileResumably(request.link, arrivingFilePath, {
    signal: context.signal,
    onProgress: context.reportFetchProgress,
  });
  // Before it gets its name, so no unmarked file is ever there to be opened
  await markAsFromInternet(arrivingFilePath, request.link);
  const { stem, extension } = splitFileName(request.name);
  return placeOwnFile(arrivingFilePath, {
    folderPath: filesFolderPath,
    title: stem,
    extension,
    noun: "file",
    fallbackName: "File",
  });
}
