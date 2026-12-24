import { describe, expect, it } from "vitest";
import { getSoundQuality } from "@shared/downloads/download-settings";
import { createSoundConversionArguments, planSoundWriting } from "./sound-conversion-arguments";
import { readSoundFacts, type SoundFacts } from "./sound-facts";
import type { SoundTags } from "./sound-tags";

const TAGS: SoundTags = {
  album: "שומר סף",
  artist: "שומר סף",
  title: "הם יגלו שיש גבול",
  date: "2026-12-18",
  genre: "Podcast",
  pageUrl: null,
};

const TAG_ARGUMENTS = [
  "-map_metadata",
  "-1",
  "-map_chapters",
  "-1",
  "-id3v2_version",
  "3",
  "-metadata_header_padding",
  "4096",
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
      createSoundConversionArguments("C:\\temp\\fetched.mp3", {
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
      "-thread_queue_size",
      "4096",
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
      createSoundConversionArguments("in.webm", {
        coverFilePath: null,
        outputFilePath: "out.part",
        encoding: { bitrateKilobitsPerSecond: 64, soundChannelCount: 1, volumeChangeDecibels: 0 },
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
      "-thread_queue_size",
      "4096",
      "-i",
      "in.webm",
      "-map",
      "0:a:0",
      "-c:a",
      "libmp3lame",
      "-compression_level",
      "7",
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

  it("makes the sound louder or quieter while encoding, by the planned change", () => {
    const createArguments = (volumeChangeDecibels: number) =>
      createSoundConversionArguments("in.mp3", {
        coverFilePath: null,
        outputFilePath: "out.part",
        encoding: { bitrateKilobitsPerSecond: 128, soundChannelCount: 2, volumeChangeDecibels },
        tags: TAGS,
      });
    expect(createArguments(3.25)).toContain("volume=3.3dB");
    expect(createArguments(-2)).toContain("volume=-2.0dB");
    expect(createArguments(0).some((argument) => argument.startsWith("volume="))).toBe(false);
  });
});

describe("planSoundWriting", () => {
  const speech = getSoundQuality("speech");
  const music = getSoundQuality("music");
  const OPUS: SoundFacts = {
    codecName: "opus",
    bitrateKilobitsPerSecond: 144,
    soundChannelCount: 2,
  };
  const plan = (changes: Partial<Parameters<typeof planSoundWriting>[0]>) =>
    planSoundWriting({
      isMp3: true,
      facts: { ...STEREO_MP3, bitrateKilobitsPerSecond: 128 },
      quality: speech,
      highestBitrateKilobitsPerSecond: 128,
      loudness: null,
      ...changes,
    });

  it("keeps an MP3 at or below the highest bitrate as it is", () => {
    expect(plan({})).toEqual({
      encoding: null,
      mp3GainSteps: 0,
    });
  });

  it("encodes an MP3 above the highest bitrate at it, keeping its channels", () => {
    expect(plan({ facts: { ...STEREO_MP3, bitrateKilobitsPerSecond: 256 } })).toEqual({
      encoding: { bitrateKilobitsPerSecond: 128, soundChannelCount: 2, volumeChangeDecibels: 0 },
      mp3GainSteps: 0,
    });
  });

  it("keeps every MP3 as it is without a highest bitrate", () => {
    expect(
      plan({
        facts: { ...STEREO_MP3, bitrateKilobitsPerSecond: 320 },
        highestBitrateKilobitsPerSecond: 0,
      }).encoding,
    ).toBeNull();
  });

  it("encodes other sound at the chosen quality, never above the highest bitrate", () => {
    expect(plan({ isMp3: false, facts: OPUS }).encoding).toEqual({
      bitrateKilobitsPerSecond: 64,
      soundChannelCount: 1,
      volumeChangeDecibels: 0,
    });
    expect(
      plan({
        isMp3: false,
        facts: OPUS,
        quality: getSoundQuality("musicHigh"),
        highestBitrateKilobitsPerSecond: 128,
      }).encoding?.bitrateKilobitsPerSecond,
    ).toBe(128);
    expect(plan({ isMp3: false, facts: UNKNOWN, quality: music }).encoding).toEqual({
      bitrateKilobitsPerSecond: 128,
      soundChannelCount: 2,
      volumeChangeDecibels: 0,
    });
  });

  it("never gives mono sound two channels", () => {
    const monoAac: SoundFacts = {
      codecName: "aac",
      bitrateKilobitsPerSecond: 65,
      soundChannelCount: 1,
    };
    expect(plan({ isMp3: false, facts: monoAac, quality: music }).encoding?.soundChannelCount).toBe(
      1,
    );
  });

  it("evens a kept MP3's loudness in whole steps of 1.5 dB, without encoding it", () => {
    const quiet = { integratedLufs: -20.6, samplePeakDecibels: -9 };
    expect(plan({ loudness: quiet })).toEqual({ encoding: null, mp3GainSteps: 3 });
    const loud = { integratedLufs: -12, samplePeakDecibels: -0.1 };
    expect(plan({ loudness: loud })).toEqual({ encoding: null, mp3GainSteps: -2 });
  });

  it("evens the loudness of encoded sound while encoding, to the level for its channels", () => {
    const loudness = { integratedLufs: -24, samplePeakDecibels: -12 };
    expect(
      plan({ isMp3: false, facts: OPUS, quality: music, loudness }).encoding?.volumeChangeDecibels,
    ).toBe(8);
    expect(
      plan({ isMp3: false, facts: OPUS, quality: speech, loudness }).encoding?.volumeChangeDecibels,
    ).toBe(5);
  });

  it("never makes sound so loud that its loudest sample goes above -1 dB", () => {
    const quietWithPeaks = { integratedLufs: -24, samplePeakDecibels: -4 };
    expect(
      plan({ isMp3: false, facts: OPUS, quality: music, loudness: quietWithPeaks }).encoding
        ?.volumeChangeDecibels,
    ).toBe(3);
    const alreadyPeaking = { integratedLufs: -24, samplePeakDecibels: 0.5 };
    expect(plan({ loudness: alreadyPeaking }).mp3GainSteps).toBe(0);
  });

  it("leaves silence as it is", () => {
    expect(plan({ loudness: { integratedLufs: -70, samplePeakDecibels: null } }).mp3GainSteps).toBe(
      0,
    );
  });

  it("rounds a bitrate to the nearest one MP3 has, upward between two", () => {
    const encodedAt = (highestBitrateKilobitsPerSecond: number, bitrate: number) =>
      plan({
        isMp3: false,
        facts: OPUS,
        quality: { ...music, bitrateKilobitsPerSecond: bitrate },
        highestBitrateKilobitsPerSecond,
      }).encoding?.bitrateKilobitsPerSecond;
    expect(encodedAt(0, 72)).toBe(80);
    expect(encodedAt(0, 24)).toBe(32);
    expect(encodedAt(0, 500)).toBe(320);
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
