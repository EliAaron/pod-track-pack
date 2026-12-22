import type { EpisodeForm, ListedEpisode } from "@shared/sources/listed-episode";
import { isPlainObject } from "@shared/json/plain-object";
import type { AudioFormat, VideoQuality } from "@shared/single-link/linked-item";
import { readNumberField, readTextField, toIsoTime } from "./json-fields";
import { isUnfinishedBroadcast } from "./youtube-entries";
import { createVideoPageLink } from "./youtube-links";

// Reads what yt-dlp writes when it describes one video (its single JSON value, formats included).

/** One video as yt-dlp describes it. */
export interface VideoFacts {
  /** The video as an episode, with its exact time. */
  episode: ListedEpisode;
  channelName: string | null;
  /** The video's own picture. */
  pictureUrl: string | null;
  /** True for a broadcast that is not ready to be heard: still running, or only scheduled. */
  isUnfinishedBroadcast: boolean;
  /** The qualities it can be saved in as an MP4 file, the best first. */
  videoQualities: VideoQuality[];
  /** Its sound streams, which can be saved as they are, the best first. */
  audioFormats: AudioFormat[];
}

/** Reads a video's description; null for one that can't be read. */
export function readVideoFacts(videoDescription: unknown): VideoFacts | null {
  const video = isPlainObject(videoDescription) ? videoDescription : {};
  const videoId = readTextField(video, "id");
  const title = readTextField(video, "title");
  if (videoId === null || title === null) {
    return null;
  }
  const length = readNumberField(video, "duration");
  const lengthSeconds = length !== null && length > 0 ? Math.round(length) : null;
  return {
    episode: {
      id: videoId,
      title,
      publishedAt: toIsoTime(
        readNumberField(video, "timestamp") ?? readNumberField(video, "release_timestamp"),
      ),
      isPublishedAtApproximate: false,
      lengthSeconds,
      sizeBytes: null,
      mediaUrl: null,
      pageUrl: createVideoPageLink(videoId),
      form: readVideoForm(video),
    },
    channelName: readTextField(video, "channel") ?? readTextField(video, "uploader"),
    pictureUrl: readTextField(video, "thumbnail"),
    isUnfinishedBroadcast: isUnfinishedBroadcast(video),
    videoQualities: readVideoQualities(video.formats, lengthSeconds),
    audioFormats: readAudioFormats(video.formats, lengthSeconds),
  };
}

function readVideoForm(video: Record<string, unknown>): EpisodeForm {
  const mediaType = readTextField(video, "media_type");
  if (mediaType === "short") {
    return "short";
  }
  return mediaType === "livestream" || readTextField(video, "live_status") === "was_live"
    ? "liveBroadcast"
    : "regular";
}

/** One of the forms YouTube has a video in, as far as choosing a quality needs it. */
interface MediaFormat {
  /** yt-dlp's id of it, e.g. "251". */
  id: string | null;
  /** The kind of file, e.g. "mp4". */
  extension: string | null;
  hasPicture: boolean;
  hasSound: boolean;
  /** True for a picture in H.264, which every player of MP4 files plays. */
  isH264: boolean;
  /** The sound's codec as yt-dlp names it, e.g. "opus", "mp4a.40.2"; null without sound. */
  soundCodec: string | null;
  /** The sound's own bitrate; null where YouTube doesn't state it. */
  soundBitrateKilobitsPerSecond: number | null;
  /** The language of its sound, e.g. "en"; null where YouTube doesn't state it. */
  soundLanguage: string | null;
  heightPixels: number | null;
  /** Null where YouTube doesn't state it. */
  sizeBytes: number | null;
  bitrateKilobitsPerSecond: number | null;
}

function readMediaFormat(format: Record<string, unknown>): MediaFormat {
  const pictureCodec = readTextField(format, "vcodec");
  const soundCodec = readTextField(format, "acodec");
  const heightPixels = readNumberField(format, "height");
  const hasSound = soundCodec !== null && soundCodec !== "none";
  return {
    id: readTextField(format, "format_id"),
    extension: readTextField(format, "ext"),
    hasPicture: pictureCodec !== "none" && heightPixels !== null,
    hasSound,
    isH264: pictureCodec?.startsWith("avc1") ?? false,
    soundCodec: hasSound ? soundCodec : null,
    soundBitrateKilobitsPerSecond: readNumberField(format, "abr"),
    soundLanguage: readTextField(format, "language"),
    heightPixels,
    sizeBytes: readNumberField(format, "filesize") ?? readNumberField(format, "filesize_approx"),
    bitrateKilobitsPerSecond: readNumberField(format, "tbr"),
  };
}

/**
 * Returns the heights a video can be saved at as an MP4 file, the highest first, each with the size its
 * file is expected to have: its picture's and its sound's together.
 */
function readVideoQualities(formats: unknown, lengthSeconds: number | null): VideoQuality[] {
  const mediaFormats = (Array.isArray(formats) ? formats : [])
    .filter(isPlainObject)
    .map(readMediaFormat);
  const mp4Pictures = mediaFormats.filter(
    (format) => format.hasPicture && format.extension === "mp4",
  );
  const soundBytes = estimateBestFormatBytes(
    mediaFormats.filter(
      (format) => format.hasSound && !format.hasPicture && format.extension === "m4a",
    ),
    lengthSeconds,
  );
  const heights = [...new Set(mp4Pictures.flatMap((format) => format.heightPixels ?? []))];
  return heights
    .sort((first, second) => second - first)
    .map((heightPixels) => ({
      id: String(heightPixels),
      label: `${heightPixels}p`,
      estimatedSizeBytes: estimateVideoFileBytes(
        mp4Pictures.filter((format) => format.heightPixels === heightPixels),
        soundBytes,
        lengthSeconds,
      ),
    }));
}

/**
 * Estimates the size of the MP4 file of one height, by the order its picture is chosen in when it is
 * fetched: a picture in H.264 alone, any picture alone, a picture that has its sound with it.
 */
function estimateVideoFileBytes(
  picturesOfHeight: readonly MediaFormat[],
  soundBytes: number | null,
  lengthSeconds: number | null,
): number | null {
  const picturesAlone = picturesOfHeight.filter((format) => !format.hasSound);
  const h264PicturesAlone = picturesAlone.filter((format) => format.isH264);
  const chosenPictures = [h264PicturesAlone, picturesAlone].find((group) => group.length > 0);
  if (chosenPictures === undefined) {
    return estimateBestFormatBytes(picturesOfHeight, lengthSeconds);
  }
  const pictureBytes = estimateBestFormatBytes(chosenPictures, lengthSeconds);
  return pictureBytes === null ? null : pictureBytes + (soundBytes ?? 0);
}

/** The names the user knows sound codecs by, by the start of yt-dlp's name of them. */
const SOUND_CODEC_NAMES: readonly (readonly [codecStart: string, name: string])[] = [
  ["opus", "Opus"],
  ["mp4a", "AAC"],
  ["mp3", "MP3"],
  ["vorbis", "Vorbis"],
  ["flac", "FLAC"],
  ["ac-3", "Dolby Digital"],
  ["ec-3", "Dolby Digital Plus"],
];

/** What yt-dlp's id of a sound ends with where its loudness range is compressed (a copy of another). */
const COMPRESSED_COPY_ID_END = "-drc";

/**
 * Returns a video's sound streams that can be saved as they are, the best first (by bitrate), each with
 * the size its file is expected to have; copies whose loudness range is compressed are left out. Where
 * the sound comes in more than one language, each names its own.
 */
function readAudioFormats(formats: unknown, lengthSeconds: number | null): AudioFormat[] {
  const soundsAlone = (Array.isArray(formats) ? formats : [])
    .filter(isPlainObject)
    .map(readMediaFormat)
    .filter(
      (format) =>
        format.hasSound &&
        !format.hasPicture &&
        format.id !== null &&
        !format.id.endsWith(COMPRESSED_COPY_ID_END),
    );
  const languageCount = new Set(soundsAlone.map((format) => format.soundLanguage)).size;
  return soundsAlone
    .sort(
      (first, second) =>
        (second.soundBitrateKilobitsPerSecond ?? 0) - (first.soundBitrateKilobitsPerSecond ?? 0),
    )
    .map((format) => ({
      id: format.id ?? "",
      label: describeSoundFormat(format, languageCount > 1),
      estimatedSizeBytes: estimateBestFormatBytes([format], lengthSeconds),
    }));
}

/** Writes a sound stream as the user chooses it, e.g. "Opus, 135 kbps (WEBM)"; its language if asked. */
function describeSoundFormat(format: MediaFormat, isLanguageNamed: boolean): string {
  const codec = format.soundCodec ?? "";
  const codecName =
    SOUND_CODEC_NAMES.find(([codecStart]) => codec.startsWith(codecStart))?.[1] ?? codec;
  const bitrate = format.soundBitrateKilobitsPerSecond;
  const parts = [
    codecName,
    bitrate === null ? null : `${Math.round(bitrate)} kbps`,
    isLanguageNamed && format.soundLanguage !== null ? format.soundLanguage : null,
  ].filter((part) => part !== null && part !== "");
  const extension = format.extension === null ? "" : ` (${format.extension.toUpperCase()})`;
  return `${parts.join(", ")}${extension}`;
}

/** How many bytes a second one kilobit a second is. */
const BYTES_PER_SECOND_PER_KILOBIT = 125;

/**
 * Estimates the size of the one that yt-dlp takes as the best of some formats: the largest of those whose
 * size YouTube states, otherwise the one of the highest bitrate, its size worked out from the length.
 */
function estimateBestFormatBytes(
  formats: readonly MediaFormat[],
  lengthSeconds: number | null,
): number | null {
  const statedSizes = formats.flatMap((format) => format.sizeBytes ?? []);
  if (statedSizes.length > 0) {
    return Math.max(...statedSizes);
  }
  const bitrates = formats.flatMap((format) => format.bitrateKilobitsPerSecond ?? []);
  return bitrates.length > 0 && lengthSeconds !== null
    ? Math.round(Math.max(...bitrates) * BYTES_PER_SECOND_PER_KILOBIT * lengthSeconds)
    : null;
}
