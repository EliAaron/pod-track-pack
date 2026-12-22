import type { DownloadSettings } from "@shared/downloads/download-settings";
import { createEpisodeName } from "./episode-file-name";
import { toLocalDay } from "./local-day";
import type { Mp3FileContents, SoundEncoding } from "./sound-conversion-arguments";
import type { SoundDownloadRequest } from "./sound-download-request";
import {
  giveUpSoundFilePlace,
  prepareSoundFilePlace,
  type SoundFilePlace,
} from "./sound-file-placement";
import { createSoundTags, type SoundTags } from "./sound-tags";

/** Where and as what an episode's MP3 file is written. */
export interface Mp3Target {
  place: SoundFilePlace;
  /** When the episode came out (ISO time), as the file's name and date tag go by. */
  publishedAt: string | null;
  /** The picture stored in the file as its cover; null for none. */
  coverFilePath: string | null;
  tags: SoundTags;
}

/** What preparing an episode's target works with. */
interface Mp3TargetSetup {
  request: SoundDownloadRequest;
  nameDateStyle: DownloadSettings["nameDateStyle"];
  /** The folder finished files wait in for the player. */
  waitingFolderPath: string;
  /** Makes the small copy of a picture that goes into a file's tags; null when it can't be made. */
  getCoverFilePath(pictureUrl: string, signal: AbortSignal): Promise<string | null>;
  signal: AbortSignal;
}

/**
 * An episode's target, prepared once by whichever step of its download needs it first, and given up
 * where its file doesn't get finished.
 */
export interface Mp3TargetPreparation {
  /**
   * Prepares the target the first time it is called; later calls get that same target, whatever time they
   * give. Fails plainly when its place can't be taken.
   */
  prepare(publishedAt: string | null): Promise<Mp3Target>;
  /** Gives the target's place up, where it was taken; never fails. */
  giveUp(): Promise<void>;
}

/** What the target's file is written as, its sound encoded as planned (null keeps it as it is). */
export function toMp3FileContents(
  target: Mp3Target,
  encoding: SoundEncoding | null,
): Mp3FileContents {
  return {
    outputFilePath: target.place.unfinishedFilePath,
    coverFilePath: target.coverFilePath,
    encoding,
    tags: target.tags,
  };
}

/** Creates the preparation of an episode's target (nothing is prepared before it is asked for). */
export function createMp3TargetPreparation(setup: Mp3TargetSetup): Mp3TargetPreparation {
  let preparation: Promise<Mp3Target> | null = null;
  return {
    prepare: (publishedAt) => (preparation ??= prepareTarget(setup, publishedAt)),
    giveUp: async () => {
      const target = await preparation?.catch(() => null);
      if (target) {
        await giveUpSoundFilePlace(target.place);
      }
    },
  };
}

/**
 * Gathers the target's name, cover, and tags, then takes its place last: a failure before leaves nothing
 * to give up.
 */
async function prepareTarget(
  setup: Mp3TargetSetup,
  publishedAt: string | null,
): Promise<Mp3Target> {
  const { request } = setup;
  const publishedDay = toLocalDay(publishedAt);
  const episodeName = createEpisodeName(request.episode.title, publishedDay, setup.nameDateStyle);
  const coverFilePath =
    request.pictureUrl === null
      ? null
      : await setup.getCoverFilePath(request.pictureUrl, setup.signal);
  const place = await prepareSoundFilePlace({
    waitingFolderPath: setup.waitingFolderPath,
    albumName: request.albumName,
    episodeName,
  });
  return {
    place,
    publishedAt,
    coverFilePath,
    tags: createSoundTags({ albumName: request.albumName, title: episodeName, publishedDay }),
  };
}
