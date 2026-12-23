import { describe, expect, it } from "vitest";
import {
  createCommonArguments,
  createEntryLinesArguments,
  createFetchedPageArguments,
  createListDescriptionArguments,
  createSignInArguments,
  createSoundFetchArguments,
  createVideoDescriptionArguments,
  createVideoFetchArguments,
} from "./yt-dlp-arguments";

const VIDEO_LINK = "https://www.youtube.com/watch?v=jNQXAC9IVRw";
const TAB_LINK = "https://www.youtube.com/channel/UC1rREwCkxnNerva93iAmrdQ/videos";
const TARGET_FOLDER = String.raw`C:\data\downloads\שומר סף`;

/** Returns the value that follows an option in a run's arguments. */
function valueOf(runArguments: readonly string[], option: string): string | undefined {
  const optionIndex = runArguments.indexOf(option);
  return optionIndex < 0 ? undefined : runArguments[optionIndex + 1];
}

describe("createCommonArguments", () => {
  it("trusts the Windows certificate store, ignores the user's settings, and names the JavaScript runtime", () => {
    const commonArguments = createCommonArguments({
      javaScriptRuntimePath: String.raw`C:\Program Files\App\app.exe`,
      cacheFolderPath: String.raw`C:\data\yt-dlp-cache`,
    });

    expect(commonArguments).toEqual([
      "--compat-options",
      "no-certifi",
      "--ignore-config",
      "--no-update",
      "--encoding",
      "utf-8",
      "--no-js-runtimes",
      "--js-runtimes",
      String.raw`node:C:\Program Files\App\app.exe`,
      "--cache-dir",
      String.raw`C:\data\yt-dlp-cache`,
    ]);
  });
});

describe("the arguments of listing", () => {
  it("lists entries as lines, without visiting each video, up to a limit", () => {
    expect(createEntryLinesArguments(TAB_LINK, 60)).toEqual([
      "--flat-playlist",
      "--extractor-args",
      "youtubetab:approximate_date",
      "--playlist-end",
      "60",
      "--lazy-playlist",
      "--dump-json",
      TAB_LINK,
    ]);
  });

  it("sets no limit for a whole list", () => {
    expect(createEntryLinesArguments(TAB_LINK, null)).not.toContain("--playlist-end");
    expect(createListDescriptionArguments(TAB_LINK, null)).not.toContain("--playlist-end");
  });

  it("describes a list as one JSON value", () => {
    const listArguments = createListDescriptionArguments(TAB_LINK, 60);

    expect(listArguments).toContain("--dump-single-json");
    expect(listArguments).toContain("--flat-playlist");
    expect(valueOf(listArguments, "--playlist-end")).toBe("60");
    expect(listArguments.at(-1)).toBe(TAB_LINK);
  });

  it("tells YouTube's player the fetched page's visitor token, unless the run uses Firefox's sign-in", () => {
    expect(createFetchedPageArguments("Cgt4eHh4", false)).toEqual([
      "--extractor-args",
      "youtube:player_skip=webpage;visitor_data=Cgt4eHh4",
    ]);
    expect(createFetchedPageArguments("Cgt4eHh4", true)).toEqual([
      "--extractor-args",
      "youtube:player_skip=webpage",
    ]);
    expect(createSignInArguments()).toEqual(["--cookies-from-browser", "firefox"]);
  });

  it("describes one video, also when its link names a playlist", () => {
    expect(createVideoDescriptionArguments(VIDEO_LINK)).toEqual([
      "--no-playlist",
      "--dump-single-json",
      VIDEO_LINK,
    ]);
  });
});

describe("the arguments of fetching", () => {
  it("fetches the best sound alone into the folder, leaving a running broadcast", () => {
    const fetchArguments = createSoundFetchArguments(VIDEO_LINK, TARGET_FOLDER);

    expect(valueOf(fetchArguments, "--format")).toBe("bestaudio/best");
    expect(valueOf(fetchArguments, "--paths")).toBe(TARGET_FOLDER);
    expect(valueOf(fetchArguments, "--output")).toBe("fetched-%(format_id)s.%(ext)s");
    expect(valueOf(fetchArguments, "--match-filters")).toBe("!is_live");
    expect(fetchArguments).toContain("--no-playlist");
    expect(fetchArguments).not.toContain("--ffmpeg-location");
    expect(fetchArguments.at(-1)).toBe(VIDEO_LINK);
  });

  it("fetches a kept sound stream by its id, its container repaired by the given ffmpeg", () => {
    const ffmpegPath = String.raw`C:\data\programs\ffmpeg.exe`;

    const fetchArguments = createSoundFetchArguments(VIDEO_LINK, TARGET_FOLDER, {
      formatId: "251",
      ffmpegPath,
    });

    expect(valueOf(fetchArguments, "--format")).toBe("251");
    expect(valueOf(fetchArguments, "--ffmpeg-location")).toBe(ffmpegPath);
    expect(fetchArguments).not.toContain("--fixup");
    expect(valueOf(fetchArguments, "--paths")).toBe(TARGET_FOLDER);
    expect(fetchArguments.at(-1)).toBe(VIDEO_LINK);
  });

  it("writes the size, the progress, and the finished file as lines that start with their marks", () => {
    const fetchArguments = createSoundFetchArguments(VIDEO_LINK, TARGET_FOLDER);

    expect(valueOf(fetchArguments, "--progress-template")).toBe(
      "download:[fetching]%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s",
    );
    expect(fetchArguments).toContain("before_dl:[size]%(filesize,filesize_approx)s");
    expect(fetchArguments).toContain("after_move:[fetched]%(timestamp)s|%(filepath)s");
    expect(fetchArguments).toContain("--no-simulate");
    expect(fetchArguments).toContain("--newline");
  });

  it("fetches a video at one height as an MP4 file, H.264 with AAC first, joined by the given ffmpeg", () => {
    const ffmpegPath = String.raw`C:\data\programs\ffmpeg.exe`;

    const fetchArguments = createVideoFetchArguments(VIDEO_LINK, 720, TARGET_FOLDER, ffmpegPath);

    expect(valueOf(fetchArguments, "--format")).toBe(
      [
        "bestvideo[height=720][vcodec^=avc1]+bestaudio[ext=m4a]",
        "bestvideo[height=720][ext=mp4]+bestaudio[ext=m4a]",
        "best[height=720][ext=mp4]",
        "bestvideo[height=720]+bestaudio",
        "best[height=720]",
      ].join("/"),
    );
    expect(valueOf(fetchArguments, "--merge-output-format")).toBe("mp4");
    expect(valueOf(fetchArguments, "--ffmpeg-location")).toBe(ffmpegPath);
    expect(valueOf(fetchArguments, "--paths")).toBe(TARGET_FOLDER);
    expect(fetchArguments.at(-1)).toBe(VIDEO_LINK);
  });

  it("joins a video without the second pass that moves its index, and tells the file it joins into", () => {
    const fetchArguments = createVideoFetchArguments(VIDEO_LINK, 720, TARGET_FOLDER, "ffmpeg.exe");

    expect(valueOf(fetchArguments, "--postprocessor-args")).toBe(
      "Merger+ffmpeg_o:-movflags -faststart",
    );
    expect(fetchArguments).toContain(
      "post_process:[joining]%(requested_formats.0.format_id|)s|%(filepath)s",
    );
    expect(createSoundFetchArguments(VIDEO_LINK, TARGET_FOLDER)).not.toContain(
      "--postprocessor-args",
    );
  });
});
