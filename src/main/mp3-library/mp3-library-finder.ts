import type { ChosenMp3LibraryFolder } from "./chosen-mp3-library-folder";
import { readMp3LibraryMarkerId } from "./mp3-library-marker";
import { joinDrivePath, splitDrivePath } from "./mp3-library-paths";

/** The drive letters the MP3 library's drive can have (A and B are left to floppy drives). */
const DRIVE_LETTERS = [..."CDEFGHIJKLMNOPQRSTUVWXYZ"];

/**
 * How long a drive may take to answer before it counts as not having the MP3 library (a network drive
 * that is out of reach can keep Windows waiting far longer).
 */
const DRIVE_ANSWER_TIMEOUT_MILLISECONDS = 1500;

/**
 * Finds the chosen MP3 library's folder at whatever drive letter Windows gave its drive: a drive has it
 * when the folder's path below the drive holds the marker file with the chosen id. Asking a drive costs one
 * small read, which fails at once for a letter without a drive or a reader without a card.
 */
export class Mp3LibraryFinder {
  /** The drives that haven't answered yet; they aren't asked again meanwhile. */
  private readonly unansweredDriveLetters = new Set<string>();

  /**
   * Returns where the chosen folder is now, or null when no drive has it.
   *
   * @param lastFolderPath Where it was found last time (asked first, and alone when it is still there).
   */
  async find(
    chosenFolder: ChosenMp3LibraryFolder,
    lastFolderPath: string | null,
  ): Promise<string | null> {
    const lastDriveLetter =
      lastFolderPath === null ? undefined : splitDrivePath(lastFolderPath)?.driveLetter;
    if (lastDriveLetter !== undefined) {
      const folderPathOnLastDrive = await this.askDrive(lastDriveLetter, chosenFolder);
      if (folderPathOnLastDrive !== null) {
        return folderPathOnLastDrive;
      }
    }
    const otherDriveLetters = DRIVE_LETTERS.filter(
      (driveLetter) => driveLetter !== lastDriveLetter,
    );
    const answers = await Promise.all(
      otherDriveLetters.map((driveLetter) => this.askDrive(driveLetter, chosenFolder)),
    );
    return answers.find((folderPath) => folderPath !== null) ?? null;
  }

  /** Returns the chosen folder's path on a drive when the drive has it, otherwise null. */
  private async askDrive(
    driveLetter: string,
    chosenFolder: ChosenMp3LibraryFolder,
  ): Promise<string | null> {
    if (this.unansweredDriveLetters.has(driveLetter)) {
      return null;
    }
    this.unansweredDriveLetters.add(driveLetter);
    const folderPath = joinDrivePath(driveLetter, chosenFolder.pathBelowDrive);
    const answer = readMp3LibraryMarkerId(folderPath).finally(() =>
      this.unansweredDriveLetters.delete(driveLetter),
    );
    const markerId = await withTimeout(answer, DRIVE_ANSWER_TIMEOUT_MILLISECONDS, null);
    return markerId === chosenFolder.markerId ? folderPath : null;
  }
}

/** Returns a promise's result, or the fallback when it takes longer than the timeout. */
function withTimeout<TResult>(
  promise: Promise<TResult>,
  timeoutMilliseconds: number,
  fallback: TResult,
): Promise<TResult> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), timeoutMilliseconds);
    void promise.then((result) => {
      clearTimeout(timer);
      resolve(result);
    });
  });
}
