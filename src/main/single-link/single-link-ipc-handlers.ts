import { ipcMain } from "electron";
import { z } from "zod";
import type { Mp3FileTags } from "@shared/single-link/linked-item";
import { SINGLE_LINK_CHANNELS } from "@shared/single-link/single-link-ipc";
import { requireNonEmptyString } from "../ipc/ipc-argument-validation";
import { toOutcome } from "../ipc/outcome";
import type { SingleLink } from "./single-link";

/** The longest text a tag can be given over IPC. */
const LONGEST_TAG_LENGTH = 1000;

/** The MP3 libraries a page names, by their ids; null where it leaves them to the album's channel. */
const CHOSEN_LIBRARY_IDS_SCHEMA = z.array(z.string().min(1)).nullable();

const mp3FileTagsSchema: z.ZodType<Mp3FileTags, unknown> = z.object({
  title: z.string().max(LONGEST_TAG_LENGTH),
  artist: z.string().max(LONGEST_TAG_LENGTH),
  album: z.string().max(LONGEST_TAG_LENGTH),
  date: z.string().max(LONGEST_TAG_LENGTH),
  hasCover: z.boolean(),
});

/** Registers the main-process handlers for the single link feature. */
export function registerSingleLinkIpcHandlers(singleLink: SingleLink): void {
  ipcMain.handle(SINGLE_LINK_CHANNELS.describeLink, (_event, link: unknown) =>
    toOutcome(() => singleLink.describe(requireNonEmptyString(link, "link"))),
  );
  ipcMain.handle(
    SINGLE_LINK_CHANNELS.downloadSound,
    (_event, link: unknown, albumName: unknown, chosenLibraryIds: unknown) =>
      toOutcome(() =>
        singleLink.downloadSound(
          requireNonEmptyString(link, "link"),
          requireNonEmptyString(albumName, "albumName"),
          CHOSEN_LIBRARY_IDS_SCHEMA.parse(chosenLibraryIds),
        ),
      ),
  );
  ipcMain.handle(SINGLE_LINK_CHANNELS.downloadMp3File, (_event, link: unknown, tags: unknown) =>
    toOutcome(() =>
      singleLink.downloadMp3File(
        requireNonEmptyString(link, "link"),
        mp3FileTagsSchema.parse(tags),
      ),
    ),
  );
  ipcMain.handle(
    SINGLE_LINK_CHANNELS.downloadOriginalAudio,
    (_event, link: unknown, audioFormatId: unknown) =>
      toOutcome(() =>
        singleLink.downloadOriginalAudio(
          requireNonEmptyString(link, "link"),
          requireNonEmptyString(audioFormatId, "audioFormatId"),
        ),
      ),
  );
  ipcMain.handle(
    SINGLE_LINK_CHANNELS.downloadVideo,
    (_event, link: unknown, videoQualityId: unknown) =>
      toOutcome(() =>
        singleLink.downloadVideo(
          requireNonEmptyString(link, "link"),
          requireNonEmptyString(videoQualityId, "videoQualityId"),
        ),
      ),
  );
  ipcMain.handle(SINGLE_LINK_CHANNELS.downloadFile, (_event, link: unknown) =>
    toOutcome(() => singleLink.downloadFile(requireNonEmptyString(link, "link"))),
  );
}
