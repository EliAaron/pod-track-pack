import { rm } from "node:fs/promises";
import { join } from "node:path";
import type { DownloadSettings } from "@shared/downloads/download-settings";
import type { Mp3FileTags } from "@shared/single-link/linked-item";
import { createEpisodeName, SOUND_FILE_EXTENSION } from "./episode-file-name";
import { toLocalDay } from "./local-day";
import { placeOwnFile } from "./own-file-placement";
import type { Mp3FileContents, SoundEncoding } from "./sound-conversion-arguments";
import type { SoundDownloadRequest } from "./sound-download-request";
import {
  giveUpSoundFilePlace,
  prepareSoundFilePlace,
  putFileInPlace,
} from "./sound-file-placement";
import { createGivenSoundTags, createSoundTags, type SoundTags } from "./sound-tags";

/** The name an MP3 file of its own is written under in the download's own folder, until it is placed. */
const OWN_FILE_WRITING_NAME = `written${SOUND_FILE_EXTENSION}`;

/** Where and as what an episode's MP3 file is written. */
export interface Mp3Target {
  place: Mp3FilePlace;
  /** When the episode came out (ISO time), as the file's name and date tag go by. */
  publishedAt: string | null;
  /** The picture stored in the file as its cover; null for none. */
  coverFilePath: string | null;
  tags: SoundTags;
}

/** Where an MP3 file is written, and how it gets to where it goes. */
interface Mp3FilePlace {
  /** The file is written here until it is complete. */
  unfinishedFilePath: string;
  /** Puts the complete file where it goes and returns its path there. Fails plainly. */
  finish(): Promise<string>;
  /** Gives the place up when its file doesn't get finished; never fails. */
  giveUp(): Promise<void>;
}

/** Where an MP3 file goes: to the MP3 library, or into the audio folder as a file of its own. */
export type Mp3Destination =
  | {
      kind: "mp3Library";
      /** The folder finished files wait in for the MP3 library. */
      waitingFolderPath: string;
    }
  | {
      kind: "ownFile";
      /** The tags the user gave the file. */
      tags: Mp3FileTags;
      /** The folder files of their own are saved in. */
      audioFolderPath: string;
      /** The download's own folder, where the file is written until it is complete. */
      temporaryFolderPath: string;
    };

/** What preparing an episode's target works with. */
interface Mp3TargetSetup {
  request: SoundDownloadRequest;
  destination: Mp3Destination;
  nameDateStyle: DownloadSettings["nameDateStyle"];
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
      await target?.place.giveUp();
    },
  };
}

/** Prepares the target of a file for the MP3 library, or of a file of its own. */
function prepareTarget(setup: Mp3TargetSetup, publishedAt: string | null): Promise<Mp3Target> {
  const { destination } = setup;
  return destination.kind === "mp3Library"
    ? prepareLibraryFileTarget(setup, destination.waitingFolderPath, publishedAt)
    : prepareOwnFileTarget(setup, destination, publishedAt);
}

/**
 * Gathers the target's name, cover, and tags, then takes its place in its album's folder inside the
 * waiting folder last: a failure before leaves nothing to give up.
 */
async function prepareLibraryFileTarget(
  setup: Mp3TargetSetup,
  waitingFolderPath: string,
  publishedAt: string | null,
): Promise<Mp3Target> {
  const { request } = setup;
  const publishedDay = toLocalDay(publishedAt);
  const episodeName = createEpisodeName(request.episode.title, publishedDay, setup.nameDateStyle);
  const coverFilePath = await getCoverFilePath(setup);
  const place = await prepareSoundFilePlace({
    waitingFolderPath,
    albumName: request.albumName,
    episodeName,
  });
  return {
    place: {
      unfinishedFilePath: place.unfinishedFilePath,
      finish: async () => {
        await putFileInPlace(place);
        return place.finalFilePath;
      },
      giveUp: () => giveUpSoundFilePlace(place),
    },
    publishedAt,
    coverFilePath,
    tags: createSoundTags({
      albumName: request.albumName,
      title: episodeName,
      publishedDay,
      pageUrl: request.episode.pageUrl,
    }),
  };
}

/**
 * Gathers the target of a file of its own: tagged as the user gave the tags, its cover only where asked,
 * written in the download's own folder, and placed in the audio folder under its title once complete.
 */
async function prepareOwnFileTarget(
  setup: Mp3TargetSetup,
  destination: Extract<Mp3Destination, { kind: "ownFile" }>,
  publishedAt: string | null,
): Promise<Mp3Target> {
  const givenTags = destination.tags;
  const unfinishedFilePath = join(destination.temporaryFolderPath, OWN_FILE_WRITING_NAME);
  return {
    place: {
      unfinishedFilePath,
      finish: () =>
        placeOwnFile(unfinishedFilePath, {
          folderPath: destination.audioFolderPath,
          title: givenTags.title,
          extension: SOUND_FILE_EXTENSION,
          noun: "MP3 file",
          fallbackName: "Audio",
        }),
      giveUp: () => rm(unfinishedFilePath, { force: true }).catch(() => undefined),
    },
    publishedAt,
    coverFilePath: givenTags.hasCover ? await getCoverFilePath(setup) : null,
    tags: createGivenSoundTags(givenTags, setup.request.episode.pageUrl),
  };
}

/** Returns the small copy of the request's picture for the file's cover; null where there is none. */
function getCoverFilePath(setup: Mp3TargetSetup): Promise<string | null> {
  const { pictureUrl } = setup.request;
  return pictureUrl === null
    ? Promise.resolve(null)
    : setup.getCoverFilePath(pictureUrl, setup.signal);
}
