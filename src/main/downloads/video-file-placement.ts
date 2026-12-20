import { copyFile, mkdir, open, rename, rm } from "node:fs/promises";
import { extname, join } from "node:path";
import { PlainFailure } from "../failures/plain-failure";
import { makeSafeFileName } from "./safe-file-name";

/** The extension a video file gets when the fetched file has none. */
const DEFAULT_VIDEO_EXTENSION = ".mp4";

/** The longest name a video file gets without its extension and a number after it. */
const LONGEST_VIDEO_NAME_LENGTH = 110;

/**
 * Puts a fetched video file in the videos folder, named by the video's title, and returns its path
 * there. A file of that name that is there already is left alone (the folder is the user's own): the new
 * one gets a number after its name, e.g. "Title (2).mp4". Fails plainly when the folder can't be written.
 */
export async function placeVideoFile(
  fetchedFilePath: string,
  videosFolderPath: string,
  title: string,
): Promise<string> {
  try {
    await mkdir(videosFolderPath, { recursive: true });
    const finalFilePath = await reserveFreeFilePath(
      videosFolderPath,
      makeSafeFileName(title, { maximumLength: LONGEST_VIDEO_NAME_LENGTH, fallbackName: "Video" }),
      extname(fetchedFilePath) || DEFAULT_VIDEO_EXTENSION,
    );
    await moveFileOnto(fetchedFilePath, finalFilePath);
    return finalFilePath;
  } catch (error) {
    throw new PlainFailure(`The video couldn't be saved in its folder: ${videosFolderPath}`, {
      cause: error,
    });
  }
}

/**
 * Finds a name no file in the folder has (the given one, otherwise with a number after it) and takes it
 * by creating an empty file of that name, so two files being placed at once never get the same name.
 */
async function reserveFreeFilePath(
  folderPath: string,
  name: string,
  extension: string,
): Promise<string> {
  for (let number = 1; ; number++) {
    const fileName = number === 1 ? `${name}${extension}` : `${name} (${number})${extension}`;
    const filePath = join(folderPath, fileName);
    try {
      // "wx": fails when a file of that name exists
      await (await open(filePath, "wx")).close();
      return filePath;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
        throw error;
      }
    }
  }
}

/**
 * Moves a file onto a reserved (empty) one. A file from another drive can't be renamed into place: it is
 * copied under an unfinished name first, so a broken copy never looks finished. The reserved file is
 * removed when the move fails.
 */
async function moveFileOnto(sourceFilePath: string, reservedFilePath: string): Promise<void> {
  const unfinishedFilePath = `${reservedFilePath}.part`;
  try {
    try {
      await rename(sourceFilePath, reservedFilePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EXDEV") {
        throw error;
      }
      await copyFile(sourceFilePath, unfinishedFilePath);
      await rename(unfinishedFilePath, reservedFilePath);
    }
  } catch (error) {
    await rm(unfinishedFilePath, { force: true }).catch(() => undefined);
    await rm(reservedFilePath, { force: true }).catch(() => undefined);
    throw error;
  }
}
