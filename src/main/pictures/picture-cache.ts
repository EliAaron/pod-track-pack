import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { open, rename, rm } from "node:fs/promises";
import { join, parse } from "node:path";
import { PlainFailure } from "../failures/plain-failure";
import { downloadWebFile } from "../network/web-file-downloads";
import {
  findPictureExtension,
  getPictureExtensions,
  PICTURE_FORMAT_BYTE_COUNT,
} from "./picture-format";

/** How many characters of an address's checksum name its kept picture: far more than enough to tell them apart. */
const PICTURE_KEY_LENGTH = 32;

/** What a picture's file name ends with while it is being fetched. */
const FETCHING_FILE_SUFFIX = ".fetching";

/** How long a picture that couldn't be fetched is left alone before it is asked for again. */
const FAILED_PICTURE_RETRY_MILLISECONDS = 10 * 60 * 1000;

/** Options of `PictureCache`. */
interface PictureCacheOptions {
  /** The folder the pictures are kept in (inside the app's data folder); created when first needed. */
  picturesFolderPath: string;
}

/**
 * The pictures of shows and channels, each fetched once from its web address and kept as a file, so the
 * pages show them at once and a file's tags can carry a copy.
 */
export class PictureCache {
  private readonly picturesFolderPath: string;
  /** The kept pictures' files, by the key of their addresses. */
  private readonly filePathsByKey = new Map<string, string>();
  /** The fetches in progress, by key, shared by everything that waits for the same picture. */
  private readonly pendingFetches = new Map<string, Promise<string>>();
  /** When a picture last failed to be fetched (milliseconds), by key. */
  private readonly failureTimesByKey = new Map<string, number>();

  constructor(options: PictureCacheOptions) {
    this.picturesFolderPath = options.picturesFolderPath;
    this.adoptKeptPictures();
  }

  /**
   * Returns the file of a picture by its web address, fetching it first when the app doesn't keep it
   * yet. Fails with a `PlainFailure` when the picture can't be had.
   */
  getPictureFilePath(pictureUrl: string): Promise<string> {
    const key = createPictureKey(pictureUrl);
    const keptFilePath = this.filePathsByKey.get(key);
    if (keptFilePath !== undefined && existsSync(keptFilePath)) {
      return Promise.resolve(keptFilePath);
    }
    const pendingFetch = this.pendingFetches.get(key);
    if (pendingFetch) {
      return pendingFetch;
    }
    const fetch = this.fetchPicture(pictureUrl, key).finally(() => this.pendingFetches.delete(key));
    this.pendingFetches.set(key, fetch);
    return fetch;
  }

  /** Notes the pictures already in the folder. */
  private adoptKeptPictures(): void {
    if (!existsSync(this.picturesFolderPath)) {
      return;
    }
    const pictureExtensions = getPictureExtensions();
    for (const fileName of readdirSync(this.picturesFolderPath)) {
      const { name, ext } = parse(fileName);
      if (name.length === PICTURE_KEY_LENGTH && pictureExtensions.includes(ext)) {
        this.filePathsByKey.set(name, join(this.picturesFolderPath, fileName));
      }
    }
  }

  /** Fetches a picture under a temporary name and keeps it under its key, with its format's extension. */
  private async fetchPicture(pictureUrl: string, key: string): Promise<string> {
    this.requireFetchable(pictureUrl, key);
    const fetchingFilePath = join(this.picturesFolderPath, `${key}${FETCHING_FILE_SUFFIX}`);
    try {
      mkdirSync(this.picturesFolderPath, { recursive: true });
      await downloadWebFile(pictureUrl, fetchingFilePath);
      const extension = findPictureExtension(await readFirstBytes(fetchingFilePath));
      if (extension === undefined) {
        throw new PlainFailure("The address didn't give a picture the app can show.");
      }
      const filePath = join(this.picturesFolderPath, `${key}${extension}`);
      await rename(fetchingFilePath, filePath);
      this.filePathsByKey.set(key, filePath);
      return filePath;
    } catch (error) {
      await rm(fetchingFilePath, { force: true }).catch(() => undefined);
      this.failureTimesByKey.set(key, Date.now());
      throw error;
    }
  }

  /**
   * Refuses what must not be fetched: anything but a web address (the pages name the pictures, and must
   * not reach files through this), and a picture that failed a moment ago.
   */
  private requireFetchable(pictureUrl: string, key: string): void {
    const isWebAddress = URL.canParse(pictureUrl) && /^https?:$/.test(new URL(pictureUrl).protocol);
    if (!isWebAddress) {
      throw new PlainFailure("This is not a picture's web address.");
    }
    const failureTime = this.failureTimesByKey.get(key);
    if (failureTime !== undefined && Date.now() - failureTime < FAILED_PICTURE_RETRY_MILLISECONDS) {
      throw new PlainFailure("The picture couldn't be fetched a moment ago.");
    }
  }
}

/** Returns the key a picture is kept under: the start of its address's checksum. */
function createPictureKey(pictureUrl: string): string {
  return createHash("sha256").update(pictureUrl).digest("hex").slice(0, PICTURE_KEY_LENGTH);
}

/** Returns the first bytes of a file: those that tell a picture's format. */
async function readFirstBytes(filePath: string): Promise<Buffer> {
  const file = await open(filePath, "r");
  try {
    const firstBytes = Buffer.alloc(PICTURE_FORMAT_BYTE_COUNT);
    const { bytesRead } = await file.read(firstBytes, 0, PICTURE_FORMAT_BYTE_COUNT, 0);
    return firstBytes.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}
