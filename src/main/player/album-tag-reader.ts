import { parseFile } from "music-metadata";

/** What is remembered of a file whose tags were read. */
interface ReadTag {
  sizeBytes: number;
  modifiedAtMilliseconds: number;
  albumTag: string | null;
}

/** A file whose album tag is wanted. */
interface TaggedFile {
  path: string;
  sizeBytes: number;
  modifiedAtMilliseconds: number;
}

/**
 * Reads the album tag of sound files (MP3, M4A, WMA, FLAC, and the other kinds players take). What was
 * read is remembered while a file keeps its size and time, so a list read again (e.g. after each file a
 * sending copied) reads only what changed.
 */
export class AlbumTagReader {
  private readonly readTagsByPath = new Map<string, ReadTag>();

  /** Returns a file's album tag; null when it has none, or its tags can't be read. */
  async readAlbumTag(file: TaggedFile): Promise<string | null> {
    const remembered = this.readTagsByPath.get(file.path);
    if (
      remembered?.sizeBytes === file.sizeBytes &&
      remembered.modifiedAtMilliseconds === file.modifiedAtMilliseconds
    ) {
      return remembered.albumTag;
    }
    const albumTag = await readAlbumTagOfFile(file.path);
    this.readTagsByPath.set(file.path, { ...file, albumTag });
    return albumTag;
  }
}

/** Reads a file's album tag from its tags alone (its sound isn't read); null when there is none. */
async function readAlbumTagOfFile(filePath: string): Promise<string | null> {
  try {
    const metadata = await parseFile(filePath, {
      duration: false,
      skipCovers: true,
      skipPostHeaders: true,
    });
    const albumTag = metadata.common.album?.trim() ?? "";
    return albumTag === "" ? null : albumTag;
  } catch (error) {
    console.warn(`The tags of "${filePath}" could not be read.`, error);
    return null;
  }
}
