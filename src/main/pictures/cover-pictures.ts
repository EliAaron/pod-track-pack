import { existsSync } from "node:fs";
import { rename, rm } from "node:fs/promises";
import { join, parse } from "node:path";
import { PlainFailure, StoppedOnRequest } from "../failures/plain-failure";
import { runFfmpeg } from "../helper-programs/ffmpeg-runs";
import type { HelperProgramProvider } from "../helper-programs/helper-program-provider";
import type { PictureCache } from "./picture-cache";

/** The side of a cover, in pixels: small enough for a simple player, and to add little to each file. */
const COVER_SIDE_PIXELS = 300;

/** The cover's JPEG quality on ffmpeg's scale (2 is the best, 31 the worst). */
const COVER_JPEG_QUALITY = 3;

/** What a cover's file name ends with, after its picture's name. */
const COVER_FILE_SUFFIX = ".cover.jpg";

/** What `CoverPictures` works with. */
interface CoverPicturesDependencies {
  pictureCache: Pick<PictureCache, "getPictureFilePath">;
  helperPrograms: HelperProgramProvider;
}

/**
 * The covers that go into the MP3 files' tags: a small, square JPEG copy of a show's or channel's
 * picture, made with ffmpeg on first use and kept beside the picture.
 */
export class CoverPictures {
  /** The covers being made, by their files, shared by everything that waits for the same cover. */
  private readonly pendingCovers = new Map<string, Promise<void>>();

  constructor(private readonly dependencies: CoverPicturesDependencies) {}

  /**
   * Returns the file of a picture's cover, making it first when there is none yet. Returns null when it
   * can't be made (the MP3 file then goes without a picture); fails only with `StoppedOnRequest`, when
   * the signal stopped the wait for it.
   */
  async getCoverFilePath(pictureUrl: string, signal: AbortSignal): Promise<string | null> {
    try {
      const pictureFilePath = await this.dependencies.pictureCache.getPictureFilePath(pictureUrl);
      const coverFilePath = createCoverFilePath(pictureFilePath);
      if (!existsSync(coverFilePath)) {
        await this.makeCoverOnce(pictureFilePath, coverFilePath);
      }
      if (signal.aborted) {
        throw new StoppedOnRequest();
      }
      return coverFilePath;
    } catch (error) {
      if (error instanceof StoppedOnRequest) {
        throw error;
      }
      if (!(error instanceof PlainFailure)) {
        console.error("A cover picture could not be made.", error);
      }
      return null;
    }
  }

  /** Makes a cover, or joins the making of it that is already under way. */
  private makeCoverOnce(pictureFilePath: string, coverFilePath: string): Promise<void> {
    const pendingCover = this.pendingCovers.get(coverFilePath);
    if (pendingCover) {
      return pendingCover;
    }
    const cover = this.makeCover(pictureFilePath, coverFilePath).finally(() =>
      this.pendingCovers.delete(coverFilePath),
    );
    this.pendingCovers.set(coverFilePath, cover);
    return cover;
  }

  /** Has ffmpeg write the cover under an unfinished name, which becomes the real one when complete. */
  private async makeCover(pictureFilePath: string, coverFilePath: string): Promise<void> {
    const ffmpegPath = await this.dependencies.helperPrograms.getProgramPath("ffmpeg");
    const unfinishedFilePath = `${coverFilePath}.part`;
    try {
      const result = await runFfmpeg(
        ffmpegPath,
        createCoverMakingArguments(pictureFilePath, unfinishedFilePath),
      );
      if (result.exitCode !== 0) {
        throw new Error(`ffmpeg could not make a cover of the picture: ${result.errorOutput}`);
      }
      await rename(unfinishedFilePath, coverFilePath);
    } catch (error) {
      await rm(unfinishedFilePath, { force: true }).catch(() => undefined);
      throw error;
    }
  }
}

/** Returns where a picture's cover is kept: beside the picture, under its name. */
function createCoverFilePath(pictureFilePath: string): string {
  const { dir, name } = parse(pictureFilePath);
  return join(dir, `${name}${COVER_FILE_SUFFIX}`);
}

/**
 * Returns ffmpeg's arguments for making a cover: the picture's first frame, scaled to cover a square and
 * cut to it around its middle, as a plain JPEG in the colors every player reads.
 */
function createCoverMakingArguments(pictureFilePath: string, outputFilePath: string): string[] {
  const side = COVER_SIDE_PIXELS;
  return [
    "-hide_banner",
    "-nostdin",
    "-nostats",
    "-loglevel",
    "error",
    "-y",
    "-i",
    pictureFilePath,
    "-vf",
    `scale=${side}:${side}:force_original_aspect_ratio=increase,crop=${side}:${side}`,
    "-frames:v",
    "1",
    "-pix_fmt",
    "yuvj420p",
    "-q:v",
    String(COVER_JPEG_QUALITY),
    "-f",
    "mjpeg",
    outputFilePath,
  ];
}
