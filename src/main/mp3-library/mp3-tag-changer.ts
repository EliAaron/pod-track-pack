import { appendFile, open, rename, rm, type FileHandle } from "node:fs/promises";
import { CONVERSION_PROGRESS_ARGUMENTS, readWrittenBytes } from "../downloads/conversion-progress";
import {
  createTagChangeArguments,
  tidyTagChanges,
  type SoundTagChanges,
} from "../downloads/sound-tags";
import { PlainFailure } from "../failures/plain-failure";
import { runFfmpeg } from "../helper-programs/ffmpeg-runs";
import {
  ALBUM_FRAME_ID,
  ID3V1_TAG_BYTES,
  ID3V2_HEADER_BYTES,
  isId3v1TagStart,
  readId3v2TagLength,
  rewriteId3v2TextFrames,
  TITLE_FRAME_ID,
  type TextFrameTexts,
} from "./id3v2-tag-rewrite";

/**
 * What a file's changed copy is named while ffmpeg writes it, after the file's own name. Not a sound
 * file's extension, so no list of sound files shows the copy.
 */
const CHANGED_COPY_SUFFIX = ".organizing";

/** The longest tag changed in place; a longer one (e.g. with a large cover) is changed by ffmpeg. */
const LONGEST_TAG_CHANGED_IN_PLACE_BYTES = 16 * 1024 * 1024;

/** One change of an MP3 file's tags. */
interface Mp3TagChange {
  changes: SoundTagChanges;
  /** Called as the file is written, with how much of it is written so far. */
  onWrittenBytes?: (writtenBytes: number) => void;
}

/**
 * Changes some tags of an MP3 file, keeping its sound, its cover, and its other tags as they are; an
 * ID3v1 tag at its end too, which is read only after the ID3v2 tag and may hold what that one doesn't.
 * Where the file's ID3v2 tag has room for the change, only that tag is written, over itself; otherwise
 * ffmpeg writes a changed copy beside the file, which then takes the file's place (a tag that grows moves
 * the sound, so the whole file is written again). Fails plainly when the change can't be made; the file
 * is then as it was.
 */
export async function changeMp3Tags(
  ffmpegPath: string,
  filePath: string,
  change: Mp3TagChange,
): Promise<void> {
  const changedSizeBytes = await changeTagsInPlace(filePath, change.changes).catch(
    (error: unknown) => {
      console.warn(`The tags of "${filePath}" couldn't be changed in place.`, error);
      return null;
    },
  );
  if (changedSizeBytes !== null) {
    change.onWrittenBytes?.(changedSizeBytes);
    return;
  }
  await changeTagsInCopy(ffmpegPath, filePath, change);
}

/**
 * Changes the tags in place where the file's ID3v2 tag has room for the change: the rewritten tag is
 * written over the old one. Returns the file's size; null, having changed nothing, where the file's tag
 * can't be changed so.
 */
async function changeTagsInPlace(
  filePath: string,
  changes: SoundTagChanges,
): Promise<number | null> {
  const file = await open(filePath, "r+");
  try {
    const tag = await readId3v2Tag(file);
    const rewrittenTag = tag && rewriteId3v2TextFrames(tag, toFrameTexts(changes));
    if (!rewrittenTag) {
      return null;
    }
    await file.write(rewrittenTag, 0, rewrittenTag.length, 0);
    return (await file.stat()).size;
  } finally {
    await file.close();
  }
}

/** Reads the whole ID3v2 tag a file starts with; null where it starts none, or a very long one. */
async function readId3v2Tag(file: FileHandle): Promise<Uint8Array | null> {
  const header = new Uint8Array(ID3V2_HEADER_BYTES);
  await file.read(header, 0, header.length, 0);
  const tagLength = readId3v2TagLength(header);
  if (tagLength === null || tagLength > LONGEST_TAG_CHANGED_IN_PLACE_BYTES) {
    return null;
  }
  const tag = new Uint8Array(tagLength);
  const { bytesRead } = await file.read(tag, 0, tagLength, 0);
  return bytesRead === tagLength ? tag : null;
}

/** Returns the frames a change gives new texts, by their ids. */
function toFrameTexts(changes: SoundTagChanges): TextFrameTexts {
  const { album, title } = tidyTagChanges(changes);
  return {
    ...(title === null ? {} : { [TITLE_FRAME_ID]: title }),
    ...(album === null ? {} : { [ALBUM_FRAME_ID]: album }),
  };
}

/** Has ffmpeg write a changed copy of the file, which then takes the file's place. */
async function changeTagsInCopy(
  ffmpegPath: string,
  filePath: string,
  change: Mp3TagChange,
): Promise<void> {
  const changedCopyPath = `${filePath}${CHANGED_COPY_SUFFIX}`;
  try {
    await writeChangedCopy(ffmpegPath, filePath, changedCopyPath, change);
    await keepId3v1Tag(filePath, changedCopyPath);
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

/**
 * Puts the ID3v1 tag a file ends with, where it has one, at the end of its changed copy too: ffmpeg
 * leaves it out, and doesn't read it where the file has an ID3v2 tag.
 */
async function keepId3v1Tag(filePath: string, changedCopyPath: string): Promise<void> {
  const id3v1Tag = await readId3v1Tag(filePath);
  if (id3v1Tag !== null) {
    await appendFile(changedCopyPath, id3v1Tag);
  }
}

/** Reads the ID3v1 tag a file ends with; null where it ends with none. */
async function readId3v1Tag(filePath: string): Promise<Uint8Array | null> {
  const file = await open(filePath, "r");
  try {
    const { size } = await file.stat();
    if (size < ID3V1_TAG_BYTES) {
      return null;
    }
    const lastBytes = new Uint8Array(ID3V1_TAG_BYTES);
    await file.read(lastBytes, 0, ID3V1_TAG_BYTES, size - ID3V1_TAG_BYTES);
    return isId3v1TagStart(lastBytes) ? lastBytes : null;
  } finally {
    await file.close();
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
