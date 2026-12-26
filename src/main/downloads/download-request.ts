import { z } from "zod";
import { EPISODE_FORMS, type ListedEpisode } from "@shared/sources/listed-episode";
import type { Mp3FileTags } from "@shared/single-link/linked-item";
import { SOURCE_KIND_IDS } from "@shared/sources/source-kinds";
import type { LinkedFileDownloadRequest } from "./linked-file-download-task";
import type { OriginalAudioDownloadRequest } from "./original-audio-download-task";
import type { SoundDownloadRequest } from "./sound-download-request";
import type { VideoDownloadRequest } from "./video-download-task";

/**
 * What the download queue is asked for: everything a download needs, as plain data, so an unfinished one
 * can be kept in a file and carried on in the app's next run.
 */
export type DownloadRequest =
  | { kind: "sound"; sound: SoundDownloadRequest }
  | { kind: "originalAudio"; originalAudio: OriginalAudioDownloadRequest }
  | { kind: "video"; video: VideoDownloadRequest }
  | { kind: "linkedFile"; linkedFile: LinkedFileDownloadRequest };

const listedEpisodeSchema: z.ZodType<ListedEpisode> = z.object({
  id: z.string().min(1),
  title: z.string(),
  publishedAt: z.string().nullable(),
  isPublishedAtApproximate: z.boolean(),
  lengthSeconds: z.number().nullable(),
  sizeBytes: z.number().nullable(),
  mediaUrl: z.string().nullable(),
  pageUrl: z.string().nullable(),
  form: z.enum(EPISODE_FORMS),
});

const mp3FileTagsSchema: z.ZodType<Mp3FileTags> = z.object({
  title: z.string(),
  artist: z.string(),
  album: z.string(),
  date: z.string(),
  hasCover: z.boolean(),
});

/** What every kind of request says of its episode. */
const requestedEpisodeFields = {
  episodeKey: z.string().min(1),
  kindId: z.enum(SOURCE_KIND_IDS),
  episode: listedEpisodeSchema,
};

/** One of the forms an item is offered in: an audio format, or a video quality. */
const offeredFormSchema = z.object({ id: z.string().min(1), label: z.string() });

/** A stored download request; one that can't be read is not valid. */
export const downloadRequestSchema: z.ZodType<DownloadRequest, unknown> = z.discriminatedUnion(
  "kind",
  [
    z.object({
      kind: z.literal("sound"),
      sound: z.object({
        ...requestedEpisodeFields,
        channelId: z.string().nullable(),
        albumName: z.string(),
        chosenLibraryIds: z.array(z.string().min(1)).nullable().catch(null),
        pictureUrl: z.string().nullable(),
        ownFileTags: mp3FileTagsSchema.nullable(),
      }),
    }),
    z.object({
      kind: z.literal("originalAudio"),
      originalAudio: z.object({ ...requestedEpisodeFields, audioFormat: offeredFormSchema }),
    }),
    z.object({
      kind: z.literal("video"),
      video: z.object({ ...requestedEpisodeFields, quality: offeredFormSchema }),
    }),
    z.object({
      kind: z.literal("linkedFile"),
      linkedFile: z.object({
        key: z.string().min(1),
        link: z.string().min(1),
        name: z.string().min(1),
        typeLabel: z.string().nullable(),
      }),
    }),
  ],
);
