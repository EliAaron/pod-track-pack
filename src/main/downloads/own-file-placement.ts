import { copyFile, mkdir, open, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { PlainFailure } from "../failures/plain-failure";
import { makeSafeFileName } from "./safe-file-name";

/** The longest name a file of its own gets without its extension and a number after it. */
export const LONGEST_OWN_FILE_NAME_LENGTH = 110;

/** A finished file of its own (a video, an audio file), as it is put in its folder. */
interface OwnFile {
  /** The folder it goes in; made when it isn't there. */
  folderPath: string;
  /** What it is named by. */
  title: string;
  /** E.g. ".mp4". */
  extension: string;
  /** What it is, as a failure names it, e.g. "video". */
  noun: string;
  /** Its name where the title leaves nothing that can be a file's name, e.g. "Video". */
  fallbackName: string;
}

/**
 * Moves a finished file into its folder, named by its title, and returns its path there. A file of that
 * name that is there already is left alone (the folder is the user's own): the new one gets a number
 * after its name, e.g. "Title (2).mp4". Fails plainly when the folder can't be written.
 */
export async function placeOwnFile(filePath: string, ownFile: OwnFile): Promise<string> {
  try {
    await mkdir(ownFile.folderPath, { recursive: true });
    const finalFilePath = await reserveFreeFilePath(
      ownFile.folderPath,
      makeSafeFileName(ownFile.title, {
        maximumLength: LONGEST_OWN_FILE_NAME_LENGTH,
        fallbackName: ownFile.fallbackName,
      }),
      ownFile.extension,
    );
    await moveFileOnto(filePath, finalFilePath);
    return finalFilePath;
  } catch (error) {
    throw new PlainFailure(
      `The ${ownFile.noun} couldn't be saved in its folder: ${ownFile.folderPath}`,
      { cause: error },
    );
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
