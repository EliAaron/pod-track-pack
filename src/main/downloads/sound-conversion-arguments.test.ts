import { describe, expect, it } from "vitest";
import { getSoundQuality } from "@shared/downloads/download-settings";
import { chooseSoundEncoding, createSoundConversionArguments } from "./sound-conversion-arguments";
import { readSoundFacts, type SoundFacts } from "./sound-facts";
import type { SoundTags } from "./sound-tags";

const TAGS: SoundTags = {
  album: "שומר סף",
  artist: "שומר סף",
  title: "הם יגלו שיש גבול",
  date: "2026-12-18",
  genre: "Podcast",
};

const TAG_ARGUMENTS = [
  "-map_metadata",
  "-1",
  "-map_chapters",
  "-1",
  "-id3v2_version",
  "3",
  "-write_id3v1",
  "0",
  "-metadata",
  "title=הם יגלו שיש גבול",
  "-metadata",
  "album=שומר סף",
  "-metadata",
  "artist=שומר סף",
  "-metadata",
  "album_artist=שומר סף",
  "-metadata",
  "genre=Podcast",
  "-metadata",
  "date=2026-12-18",
];

const STEREO_MP3: SoundFacts = {
  codecName: "mp3",
  bitrateKilobitsPerSecond: 143,
  soundChannelCount: 2,
};
const UNKNOWN: SoundFacts = {
  codecName: null,
  bitrateKilobitsPerSecond: null,
  soundChannelCount: null,
};

describe("createSoundConversionArguments", () => {
  it("keeps an MP3's sound as it is, with fresh tags and the cover", () => {
    expect(
      createSoundConversionArguments({
        inputFilePath: "C:\\temp\\fetched.mp3",
        coverFilePath: "C:\\pictures\\show.cover.jpg",
        outputFilePath: "D:\\waiting\\שומר סף\\file.mp3.part",
        encoding: null,
        tags: TAGS,
      }),
    ).toEqual([
      "-hide_banner",
      "-nostdin",
      "-nostats",
      "-loglevel",
      "error",
      "-progress",
      "pipe:1",
      "-y",
      "-i",
      "C:\\temp\\fetched.mp3",
      "-i",
      "C:\\pictures\\show.cover.jpg",
      "-map",
      "0:a:0",
      "-map",
      "1:v:0",
      "-c:a",
      "copy",
      "-c:v",
      "copy",
      "-disposition:v:0",
      "attached_pic",
      "-metadata:s:v",
      "title=Album cover",
      "-metadata:s:v",
      "comment=Cover (front)",
      ...TAG_ARGUMENTS,
      "-f",
      "mp3",
      "D:\\waiting\\שומר סף\\file.mp3.part",
    ]);
  });

  it("encodes other sound to MP3 at the chosen bitrate and channels, without a cover when there is none", () => {
    expect(
      createSoundConversionArguments({
        inputFilePath: "in.webm",
        coverFilePath: null,
        outputFilePath: "out.part",
        encoding: { bitrateKilobitsPerSecond: 64, soundChannelCount: 1, isLoudnessEvened: false },
        tags: TAGS,
      }),
    ).toEqual([
      "-hide_banner",
      "-nostdin",
      "-nostats",
      "-loglevel",
      "error",
      "-progress",
      "pipe:1",
      "-y",
      "-i",
      "in.webm",
      "-map",
      "0:a:0",
      "-c:a",
      "libmp3lame",
      "-b:a",
      "64k",
      "-ac",
      "1",
      "-ar",
      "44100",
      ...TAG_ARGUMENTS,
      "-f",
      "mp3",
      "out.part",
    ]);
  });

  it("evens the loudness to the level for the file's channels", () => {
    const createArguments = (soundChannelCount: 1 | 2) =>
      createSoundConversionArguments({
        inputFilePath: "in.mp3",
        coverFilePath: null,
        outputFilePath: "out.part",
        encoding: { bitrateKilobitsPerSecond: 128, soundChannelCount, isLoudnessEvened: true },
        tags: TAGS,
      });
    expect(createArguments(2)).toContain("loudnorm=I=-16:TP=-1.5:LRA=11");
    expect(createArguments(1)).toContain("loudnorm=I=-19:TP=-1.5:LRA=11");
    expect(createArguments(2)).not.toContain("copy");
  });
});

describe("chooseSoundEncoding", () => {
  const speech = getSoundQuality("speech");
  const music = getSoundQuality("music");

  it("keeps an MP3 as it is", () => {
    expect(
      chooseSoundEncoding({
        isMp3: true,
        facts: STEREO_MP3,
        quality: speech,
        isLoudnessEvened: false,
      }),
    ).toBeNull();
  });

  it("encodes other sound at the chosen quality", () => {
    const opus: SoundFacts = {
      codecName: "opus",
      bitrateKilobitsPerSecond: 144,
      soundChannelCount: 2,
    };
    expect(
      chooseSoundEncoding({ isMp3: false, facts: opus, quality: speech, isLoudnessEvened: false }),
    ).toEqual({ bitrateKilobitsPerSecond: 64, soundChannelCount: 1, isLoudnessEvened: false });
    expect(
      chooseSoundEncoding({ isMp3: false, facts: UNKNOWN, quality: music, isLoudnessEvened: true }),
    ).toEqual({ bitrateKilobitsPerSecond: 128, soundChannelCount: 2, isLoudnessEvened: true });
  });

  it("never gives mono sound two channels", () => {
    const monoAac: SoundFacts = {
      codecName: "aac",
      bitrateKilobitsPerSecond: 65,
      soundChannelCount: 1,
    };
    expect(
      chooseSoundEncoding({ isMp3: false, facts: monoAac, quality: music, isLoudnessEvened: false })
        ?.soundChannelCount,
    ).toBe(1);
  });

  it("re-encodes an MP3 whose loudness is evened at about its own bitrate and channels", () => {
    expect(
      chooseSoundEncoding({
        isMp3: true,
        facts: STEREO_MP3,
        quality: speech,
        isLoudnessEvened: true,
      }),
    ).toEqual({ bitrateKilobitsPerSecond: 128, soundChannelCount: 2, isLoudnessEvened: true });
  });

  it("rounds an MP3's bitrate to the nearest one MP3 has, upward between two", () => {
    const withBitrate = (bitrateKilobitsPerSecond: number) =>
      chooseSoundEncoding({
        isMp3: true,
        facts: { ...STEREO_MP3, bitrateKilobitsPerSecond },
        quality: speech,
        isLoudnessEvened: true,
      })?.bitrateKilobitsPerSecond;
    expect(withBitrate(256)).toBe(256);
    expect(withBitrate(72)).toBe(80);
    expect(withBitrate(24)).toBe(32);
    expect(withBitrate(500)).toBe(320);
  });

  it("falls back to the chosen quality for an MP3 whose facts are not known", () => {
    expect(
      chooseSoundEncoding({ isMp3: true, facts: UNKNOWN, quality: speech, isLoudnessEvened: true }),
    ).toEqual({ bitrateKilobitsPerSecond: 64, soundChannelCount: 1, isLoudnessEvened: true });
  });
});

describe("readSoundFacts", () => {
  it("reads an MP3's format, bitrate, and channels", () => {
    const report = [
      "Input #0, mp3, from 'episode.mp3':",
      "  Duration: 01:10:02.40, start: 0.025057, bitrate: 5 kb/s",
      "  Stream #0:0: Audio: mp3, 44100 Hz, stereo, fltp, 256 kb/s",
      "At least one output file must be specified",
    ].join("\n");
    expect(readSoundFacts(report)).toEqual({
      codecName: "mp3",
      bitrateKilobitsPerSecond: 256,
      soundChannelCount: 2,
    });
  });

  it("takes the file's bitrate when the sound's line states none", () => {
    const report = [
      "Input #0, matroska,webm, from 'sample.webm':",
      "  Duration: 00:00:30.02, start: -0.007000, bitrate: 144 kb/s",
      "  Stream #0:0: Audio: opus, 48000 Hz, stereo, fltp",
    ].join("\n");
    expect(readSoundFacts(report)).toEqual({
      codecName: "opus",
      bitrateKilobitsPerSecond: 144,
      soundChannelCount: 2,
    });
  });

  it("reads mono sound, also behind a stream's id and language", () => {
    const report = [
      "Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'sample-mono.m4a':",
      "  Duration: 00:00:30.02, start: 0.000000, bitrate: 66 kb/s",
      "  Stream #0:0[0x1](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 65 kb/s (default)",
    ].join("\n");
    expect(readSoundFacts(report)).toEqual({
      codecName: "aac",
      bitrateKilobitsPerSecond: 65,
      soundChannelCount: 1,
    });
  });

  it("reads the sound of a file that also holds a picture", () => {
    const report = [
      "Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'video.mp4':",
      "  Duration: 00:00:30.04, start: 0.000000, bitrate: 900 kb/s",
      "  Stream #0:0(und): Video: h264 (High), yuv420p, 1280x720, 768 kb/s, 30 fps (default)",
      "  Stream #0:1(und): Audio: mp3 (mp3float), 44100 Hz, stereo, fltp, 128 kb/s (default)",
    ].join("\n");
    expect(readSoundFacts(report)).toEqual({
      codecName: "mp3",
      bitrateKilobitsPerSecond: 128,
      soundChannelCount: 2,
    });
  });

  it("knows nothing of a file without sound", () => {
    expect(readSoundFacts("episode.mp3: Invalid data found when processing input")).toEqual(
      UNKNOWN,
    );
  });
});
