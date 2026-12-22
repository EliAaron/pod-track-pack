import { describe, expect, it } from "vitest";
import { readVideoFacts } from "./youtube-video-facts";

// yt-dlp's own names of fields that these tests set
const LIVE_STATUS = "live_status";
const MEDIA_TYPE = "media_type";
const APPROXIMATE_SIZE = "filesize_approx";
const BROADCAST_TIME = "release_timestamp";
const FORMAT_ID = "format_id";

// Formats as yt-dlp describes them, with the values that choosing a quality reads
const SOUND_M4A_LOW = { ext: "m4a", vcodec: "none", acodec: "mp4a.40.5", filesize: 117526 };
const SOUND_M4A = { ext: "m4a", vcodec: "none", acodec: "mp4a.40.2", filesize: 309288 };
const SOUND_WEBM = { ext: "webm", vcodec: "none", acodec: "opus", filesize: 252182 };
const STORYBOARD = { ext: "mhtml", vcodec: "none", acodec: "none", height: 45, width: 80 };

/** Makes a format that is an MP4 picture in H.264 without sound, but for the given values. */
function pictureOf(height: number, values: Record<string, unknown>): Record<string, unknown> {
  return {
    ext: "mp4",
    vcodec: "avc1.4D400C",
    acodec: "none",
    height,
    width: Math.round((height * 4) / 3),
    ...values,
  };
}

/** A video as yt-dlp describes it: "Me at the zoo", with fewer of its formats. */
const VIDEO_DESCRIPTION = {
  id: "jNQXAC9IVRw",
  title: "Me at the zoo",
  thumbnail: "https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg",
  channel: "jawed",
  uploader: "jawed's uploads",
  duration: 19,
  [LIVE_STATUS]: "not_live",
  [MEDIA_TYPE]: "video",
  timestamp: 1114313512,
  formats: [
    STORYBOARD,
    SOUND_M4A_LOW,
    SOUND_WEBM,
    SOUND_M4A,
    pictureOf(144, { tbr: 139.566 }),
    pictureOf(144, { filesize: 195278, tbr: 82.513 }),
    pictureOf(144, { ext: "webm", vcodec: "vp9", filesize: 185292 }),
    pictureOf(240, { filesize: 322379 }),
    pictureOf(240, { filesize: 433081 }),
    pictureOf(240, { acodec: "mp4a.40.2", [APPROXIMATE_SIZE]: 635110 }),
    pictureOf(240, { vcodec: "av01.0.00M.08", filesize: 999999 }),
  ],
};

function qualitiesOf(formats: unknown, duration: number | null = 19) {
  return readVideoFacts({ ...VIDEO_DESCRIPTION, duration, formats })?.videoQualities;
}

describe("readVideoFacts", () => {
  it("reads a video as an episode with its exact time, its channel, and its picture", () => {
    const facts = readVideoFacts(VIDEO_DESCRIPTION);

    expect(facts).toMatchObject({
      episode: {
        id: "jNQXAC9IVRw",
        title: "Me at the zoo",
        publishedAt: "2005-04-24T03:31:52.000Z",
        isPublishedAtApproximate: false,
        lengthSeconds: 19,
        sizeBytes: null,
        mediaUrl: null,
        pageUrl: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
        form: "regular",
      },
      channelName: "jawed",
      pictureUrl: "https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg",
      isUnfinishedBroadcast: false,
    });
  });

  it("offers each height that has an MP4 picture, the highest first, with the size of its file", () => {
    // The largest H.264 picture alone of each height, and the best M4A sound
    expect(readVideoFacts(VIDEO_DESCRIPTION)?.videoQualities).toEqual([
      { id: "240", label: "240p", estimatedSizeBytes: 433081 + 309288 },
      { id: "144", label: "144p", estimatedSizeBytes: 195278 + 309288 },
    ]);
  });

  it("offers no height that has only pictures of other kinds of file", () => {
    const formats = [
      SOUND_M4A,
      pictureOf(1080, { ext: "webm", vcodec: "vp9", filesize: 5_000_000 }),
    ];

    expect(qualitiesOf(formats)).toEqual([]);
  });

  it("takes a picture of another coding where a height has none in H.264", () => {
    const formats = [SOUND_M4A, pictureOf(2160, { vcodec: "av01.0.12M.08", filesize: 9_000_000 })];

    expect(qualitiesOf(formats)).toEqual([
      { id: "2160", label: "2160p", estimatedSizeBytes: 9_000_000 + 309288 },
    ]);
  });

  it("takes a picture that has its sound with it where a height has no picture alone", () => {
    const formats = [
      SOUND_M4A,
      pictureOf(360, { acodec: "mp4a.40.2", [APPROXIMATE_SIZE]: 635110 }),
    ];

    expect(qualitiesOf(formats)).toEqual([
      { id: "360", label: "360p", estimatedSizeBytes: 635110 },
    ]);
  });

  it("works a size out from the bitrate and the length where no size is stated", () => {
    const formats = [
      { ...SOUND_M4A, filesize: undefined, tbr: 128 },
      pictureOf(720, { tbr: 1000 }),
      pictureOf(720, { tbr: 1500 }),
    ];

    // 1500 kilobits a second and 128 kilobits a second, for 100 seconds
    expect(qualitiesOf(formats, 100)).toEqual([
      { id: "720", label: "720p", estimatedSizeBytes: 18_750_000 + 1_600_000 },
    ]);
  });

  it("gives a quality's size as not known where nothing tells it", () => {
    expect(qualitiesOf([SOUND_M4A, pictureOf(720, {})])).toEqual([
      { id: "720", label: "720p", estimatedSizeBytes: null },
    ]);
    expect(qualitiesOf([pictureOf(720, { tbr: 1000 })], null)).toEqual([
      { id: "720", label: "720p", estimatedSizeBytes: null },
    ]);
  });

  it("offers no qualities for a video without formats", () => {
    expect(qualitiesOf(undefined)).toEqual([]);
    expect(qualitiesOf([SOUND_M4A, SOUND_WEBM, STORYBOARD])).toEqual([]);
  });

  it("offers each sound stream alone, the highest bitrate first, without copies of compressed loudness", () => {
    const formats = [
      { ...SOUND_M4A_LOW, [FORMAT_ID]: "139", abr: 48.8 },
      { ...SOUND_WEBM, [FORMAT_ID]: "251", abr: 135.2 },
      { ...SOUND_WEBM, [FORMAT_ID]: "251-drc", abr: 135.2 },
      { ...SOUND_M4A, [FORMAT_ID]: "140", abr: 129.5 },
      pictureOf(240, { [FORMAT_ID]: "133", filesize: 322379 }),
      pictureOf(240, { [FORMAT_ID]: "18", acodec: "mp4a.40.2", [APPROXIMATE_SIZE]: 635110 }),
    ];

    expect(readVideoFacts({ ...VIDEO_DESCRIPTION, formats })?.audioFormats).toEqual([
      { id: "251", label: "Opus, 135 kbps (WEBM)", estimatedSizeBytes: 252182 },
      { id: "140", label: "AAC, 130 kbps (M4A)", estimatedSizeBytes: 309288 },
      { id: "139", label: "AAC, 49 kbps (M4A)", estimatedSizeBytes: 117526 },
    ]);
  });

  it("names each sound stream's language where the sound comes in more than one", () => {
    const formats = [
      { ...SOUND_M4A, [FORMAT_ID]: "140-0", abr: 129.5, language: "en" },
      { ...SOUND_M4A, [FORMAT_ID]: "140-1", abr: 129.5, language: "he" },
    ];
    const labels = readVideoFacts({ ...VIDEO_DESCRIPTION, formats })?.audioFormats.map(
      (format) => format.label,
    );

    expect(labels).toEqual(["AAC, 130 kbps, en (M4A)", "AAC, 130 kbps, he (M4A)"]);
  });

  it("tells a Short and a finished live broadcast by the video's own values", () => {
    const formOf = (values: Record<string, unknown>) =>
      readVideoFacts({ ...VIDEO_DESCRIPTION, ...values })?.episode.form;

    expect(formOf({ [MEDIA_TYPE]: "short" })).toBe("short");
    expect(formOf({ [MEDIA_TYPE]: "livestream" })).toBe("liveBroadcast");
    expect(formOf({ [MEDIA_TYPE]: null, [LIVE_STATUS]: "was_live" })).toBe("liveBroadcast");
  });

  it("tells a broadcast that is not ready to be heard", () => {
    for (const liveStatus of ["is_live", "is_upcoming", "post_live"]) {
      const facts = readVideoFacts({ ...VIDEO_DESCRIPTION, [LIVE_STATUS]: liveStatus });

      expect(facts?.isUnfinishedBroadcast).toBe(true);
    }
  });

  it("takes the time a broadcast went out, and the uploader's name, where the other values are missing", () => {
    const facts = readVideoFacts({
      ...VIDEO_DESCRIPTION,
      timestamp: null,
      [BROADCAST_TIME]: 1797638400,
      channel: null,
      duration: null,
    });

    expect(facts?.episode.publishedAt).toBe("2026-12-19T00:00:00.000Z");
    expect(facts?.episode.lengthSeconds).toBeNull();
    expect(facts?.channelName).toBe("jawed's uploads");
  });

  it("gives nothing for a description that can't be read", () => {
    expect(readVideoFacts({ title: "No id" })).toBeNull();
    expect(readVideoFacts({ id: "jNQXAC9IVRw" })).toBeNull();
    expect(readVideoFacts("a text")).toBeNull();
    expect(readVideoFacts(undefined)).toBeNull();
  });
});
