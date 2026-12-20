import { mkdir, readdir, rename, rm, rmdir, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { PlainFailure } from "../failures/plain-failure";
import {
  createAlbumFolderName,
  createEpisodeFileName,
  SOUND_FILE_EXTENSION,
} from "./episode-file-name";
import type { LocalDay } from "./local-day";

/** What a file's name ends with while it is being written. */
const UNFINISHED_FILE_SUFFIX = ".part";

/**
 * How much older than the clean-up's start an unfinished file must be to count as left by an earlier run
 * (some drives keep a file's time to two seconds only).
 */
const LEFTOVER_AGE_MARGIN_MILLISECONDS = 5000;

/**
 * How many times a step is tried that something else can be in the way of for a moment: taking a file's
 * place while its album's folder is being removed (by a sending to the player that has just emptied it),
 * and giving a file its real name while another program holds a file of that name.
 */
const ATTEMPTS = 5;

/** Wait between two such tries. */
const RETRY_DELAY_MILLISECONDS = 300;

/** Error codes of a file that another program holds open (an antivirus scan, a player playing it). */
const FILE_IN_USE_ERROR_CODES = new Set(["EPERM", "EACCES", "EBUSY"]);

/**
 * Error codes of a folder that is gone, or on its way out (Windows removes a folder a moment after it is
 * asked to, and refuses it meanwhile).
 */
const FOLDER_GOING_ERROR_CODES = new Set(["ENOENT", ...FILE_IN_USE_ERROR_CODES]);

/** Where an episode's MP3 file goes. */
interface SoundFilePlace {
  /** The finished file: in its album's folder inside the waiting folder. */
  finalFilePath: string;
  /** The name it is written under, in the same folder, until it is complete. */
  unfinishedFilePath: string;
}

/** What an episode's place is made from. */
interface PlacedEpisode {
  waitingFolderPath: string;
  albumName: string;
  title: string;
  /** The day the episode came out; null when not known. */
  publishedDay: LocalDay | null;
}

/**
 * Returns where an episode's MP3 file goes, and takes that place: its album's folder inside the waiting
 * folder is made when it isn't there, and the unfinished file is put in it, still empty, so the folder
 * isn't removed as an empty one while the file is being prepared. Fails plainly when that can't be done
 * (e.g. the folder's drive is gone).
 */
export async function prepareSoundFilePlace(episode: PlacedEpisode): Promise<SoundFilePlace> {
  const albumFolderPath = join(episode.waitingFolderPath, createAlbumFolderName(episode.albumName));
  const finalFilePath = join(
    albumFolderPath,
    createEpisodeFileName(episode.title, episode.publishedDay),
  );
  const place = { finalFilePath, unfinishedFilePath: `${finalFilePath}${UNFINISHED_FILE_SUFFIX}` };
  for (let attempt = 1; ; attempt++) {
    try {
      await mkdir(albumFolderPath, { recursive: true });
      await writeFile(place.unfinishedFilePath, "");
      return place;
    } catch (error) {
      const isFolderGoing = FOLDER_GOING_ERROR_CODES.has(readErrorCode(error));
      if (!isFolderGoing || attempt >= ATTEMPTS) {
        throw new PlainFailure(`The folder for the file couldn't be made: ${albumFolderPath}`, {
          cause: error,
        });
      }
      await wait(RETRY_DELAY_MILLISECONDS);
    }
  }
}

/**
 * Gives a completely written file its real name, replacing an older file of that name (an episode can be
 * downloaded again). Tries a few times while another program holds that file, then fails plainly.
 */
export async function putFileInPlace(place: SoundFilePlace): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await rename(place.unfinishedFilePath, place.finalFilePath);
      return;
    } catch (error) {
      const isFileInUse = FILE_IN_USE_ERROR_CODES.has(readErrorCode(error));
      if (!isFileInUse || attempt >= ATTEMPTS) {
        throw new PlainFailure(
          isFileInUse
            ? "The finished file couldn't replace the older one, which another program has open."
            : "The finished file couldn't be put in its folder.",
          { cause: error },
        );
      }
      await wait(RETRY_DELAY_MILLISECONDS);
    }
  }
}

/**
 * Gives a taken place up when its file didn't get finished: removes the unfinished file, and its album's
 * folder when that leaves it empty. Never fails: what can't be removed stays.
 */
export async function giveUpSoundFilePlace(place: SoundFilePlace): Promise<void> {
  await rm(place.unfinishedFilePath, { force: true }).catch(() => undefined);
  await removeFolderIfEmpty(dirname(place.unfinishedFilePath));
}

/**
 * Removes the unfinished files that earlier runs of the app left in the waiting folder's album folders
 * (the app was closed by force while it wrote them), and an album's folder that this leaves empty. What
 * this run writes is not touched. Never fails: what can't be removed stays.
 */
export async function removeLeftoverUnfinishedFiles(waitingFolderPath: string): Promise<void> {
  const leftBeforeMilliseconds = Date.now() - LEFTOVER_AGE_MARGIN_MILLISECONDS;
  const entries = await readdir(waitingFolderPath, { withFileTypes: true }).catch(() => []);
  for (const albumFolder of entries.filter((entry) => entry.isDirectory())) {
    const albumFolderPath = join(waitingFolderPath, albumFolder.name);
    const fileNames = await readdir(albumFolderPath).catch(() => []);
    const unfinishedFilePaths = fileNames
      .filter((fileName) => fileName.endsWith(`${SOUND_FILE_EXTENSION}${UNFINISHED_FILE_SUFFIX}`))
      .map((fileName) => join(albumFolderPath, fileName));
    for (const filePath of unfinishedFilePaths) {
      if (await wasLastWrittenBefore(filePath, leftBeforeMilliseconds)) {
        await rm(filePath, { force: true }).catch(() => undefined);
      }
    }
    if (unfinishedFilePaths.length > 0) {
      await removeFolderIfEmpty(albumFolderPath);
    }
  }
}

/** Returns true when a file was last written before a time; false also when it can't be read. */
async function wasLastWrittenBefore(filePath: string, timeMilliseconds: number): Promise<boolean> {
  return stat(filePath).then(
    (fileStatus) => fileStatus.mtimeMs < timeMilliseconds,
    () => false,
  );
}

/** Returns the code of a file system error (e.g. "ENOENT"); empty for any other error. */
function readErrorCode(error: unknown): string {
  return (error as NodeJS.ErrnoException | undefined)?.code ?? "";
}

/** Removes a folder that holds nothing; one that still holds something simply stays. */
async function removeFolderIfEmpty(folderPath: string): Promise<void> {
  await rmdir(folderPath).catch(() => undefined);
}
