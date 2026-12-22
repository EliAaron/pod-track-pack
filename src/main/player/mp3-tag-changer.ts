import { rename, rm } from "node:fs/promises";
import { CONVERSION_PROGRESS_ARGUMENTS, readWrittenBytes } from "../downloads/conversion-progress";
import { createTagChangeArguments, type SoundTagChanges } from "../downloads/sound-tags";
import { PlainFailure } from "../failures/plain-failure";
import { runFfmpeg } from "../helper-programs/ffmpeg-runs";

/**
 * What a file's changed copy is named while ffmpeg writes it, after the file's own name. Not a sound
 * file's extension, so no list of sound files shows the copy.
 */
const CHANGED_COPY_SUFFIX = ".organizing";

/** One change of an MP3 file's tags. */
interface Mp3TagChange {
  changes: SoundTagChanges;
  /** Called as the changed copy is written, with how much of it is written so far. */
  onWrittenBytes?: (writtenBytes: number) => void;
}

/**
 * Changes some tags of an MP3 file, keeping its sound, its cover, and its other tags as they are: ffmpeg
 * writes a changed copy beside the file, which then takes the file's place (a tag that grows moves the
 * sound, so the whole file is written again). Fails plainly when the copy can't be written or can't take
 * the file's place; the file is then as it was.
 */
export async function changeMp3Tags(
  ffmpegPath: string,
  filePath: string,
  change: Mp3TagChange,
): Promise<void> {
  const changedCopyPath = `${filePath}${CHANGED_COPY_SUFFIX}`;
  try {
    await writeChangedCopy(ffmpegPath, filePath, changedCopyPath, change);
    await rename(changedCopyPath, filePath).catch((error: unknown) => {
      throw new PlainFailure("The file with its new tags couldn't take the old one's place.", {
        cause: error,
      });
    });
  } catch (error) {
    await rm(changedCopyPath, { force: true }).catch(() => undefined);
    throw error;
  }
}

/** Has ffmpeg copy the file with the changed tags; fails plainly when it can't. */
async function writeChangedCopy(
  ffmpegPath: string,
  filePath: string,
  changedCopyPath: string,
  { changes, onWrittenBytes }: Mp3TagChange,
): Promise<void> {
  const ffmpegArguments = [
    "-hide_banner",
    "-nostdin",
    "-nostats",
    ...CONVERSION_PROGRESS_ARGUMENTS,
    "-y",
    "-i",
    filePath,
    // The sound and the cover pictures, if any, as they are
    "-map",
    "0:a:0",
    "-map",
    "0:v?",
    "-c",
    "copy",
    ...createTagChangeArguments(changes),
    "-f",
    "mp3",
    changedCopyPath,
  ];
  const result = await runFfmpeg(ffmpegPath, ffmpegArguments, {
    onStandardOutputLine: (progressLine) => {
      const writtenBytes = readWrittenBytes(progressLine);
      if (writtenBytes !== null) {
        onWrittenBytes?.(writtenBytes);
      }
    },
  });
  if (result.exitCode !== 0) {
    console.error(`ffmpeg could not change the tags of "${filePath}".`, result.errorOutput);
    throw new PlainFailure(
      /No space left on device/i.test(result.errorOutput)
        ? "There is no room left beside the file for its changed copy."
        : "The file's tags couldn't be changed.",
    );
  }
}
