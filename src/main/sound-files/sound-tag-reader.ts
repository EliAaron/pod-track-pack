import { parseFile, type IAudioMetadata } from "music-metadata";
import { PAGE_URL_TAG_NAME } from "../downloads/sound-tags";

/** The tags of a sound file that the MP3 library screen shows and Organize goes by. */
export interface SoundFileTags {
  /** The album it names; null when it names none (or the tags can't be made out). */
  albumTag: string | null;
  /** The title it gives; null when it gives none (or the tags can't be made out). */
  titleTag: string | null;
  /** The link of the page it came from, where its tags hold one (see `PAGE_URL_TAG_NAME`); null otherwise. */
  pageUrl: string | null;
}

/** The tags of a file that has none. */
export const NO_SOUND_FILE_TAGS: SoundFileTags = { albumTag: null, titleTag: null, pageUrl: null };

/** What is remembered of a file whose tags were read. */
interface RememberedTags {
  sizeBytes: number;
  modifiedAtMilliseconds: number;
  tags: SoundFileTags;
}

/** A file whose tags are wanted. */
interface TaggedFile {
  path: string;
  sizeBytes: number;
  modifiedAtMilliseconds: number;
}

/**
 * Reads the tags of sound files (MP3, M4A, WMA, FLAC, and the other kinds players take) that the app goes by.
 * What was read is remembered while a file keeps its size and time, so a list read again (e.g. after each
 * file a sending copied) reads only what changed.
 */
export class SoundTagReader {
  private readonly rememberedTagsByPath = new Map<string, RememberedTags>();

  /**
   * Returns a file's tags; each null when the file has none of it, or they can't be made out. Null when
   * the file itself can't be read now (e.g. another program holds it, or its drive was just disconnected):
   * the next call tries again.
   */
  async readTags(file: TaggedFile): Promise<SoundFileTags | null> {
    const remembered = this.rememberedTagsByPath.get(file.path);
    if (
      remembered?.sizeBytes === file.sizeBytes &&
      remembered.modifiedAtMilliseconds === file.modifiedAtMilliseconds
    ) {
      return remembered.tags;
    }
    const tags = await readTagsOfFile(file.path);
    if (tags !== null) {
      this.rememberedTagsByPath.set(file.path, { ...file, tags });
    }
    return tags;
  }
}

/**
 * Reads a file's tags alone (its sound isn't read), those at its end (ID3v1) too, which some players read
 * where a file has no others. Null when the file can't be read.
 */
async function readTagsOfFile(filePath: string): Promise<SoundFileTags | null> {
  try {
    const { common, native } = await parseFile(filePath, { duration: false, skipCovers: true });
    return {
      albumTag: toTagText(common.album),
      titleTag: toTagText(common.title),
      pageUrl: readPageUrl(native),
    };
  } catch (error) {
    console.warn(`The tags of "${filePath}" could not be read.`, error);
    return isFileUnreadable(error) ? null : NO_SOUND_FILE_TAGS;
  }
}

/** Returns true for a failure to read the file at all, which Windows gives a code for; not of what it holds. */
function isFileUnreadable(error: unknown): boolean {
  return typeof (error as NodeJS.ErrnoException | undefined)?.code === "string";
}

/** The id the page's link is read by among an MP3 file's own tags: a user's text frame of its name. */
const PAGE_URL_FRAME_ID = `TXXX:${PAGE_URL_TAG_NAME}`;

/** Returns the link of the page a file came from, from its tags as the file itself holds them. */
function readPageUrl(nativeTags: IAudioMetadata["native"]): string | null {
  for (const tags of Object.values(nativeTags)) {
    const pageUrlTag = tags.find((tag) => tag.id === PAGE_URL_FRAME_ID);
    if (typeof pageUrlTag?.value === "string") {
      return toTagText(pageUrlTag.value);
    }
  }
  return null;
}

/** Returns a tag's text without spaces around it; null for a missing or empty one. */
function toTagText(value: string | undefined): string | null {
  const text = value?.trim() ?? "";
  return text === "" ? null : text;
}
