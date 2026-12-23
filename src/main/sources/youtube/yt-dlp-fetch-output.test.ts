import { describe, expect, it } from "vitest";
import type { DownloadProgress } from "../../network/web-file-downloads";
import type { ArrivingSound } from "../source-kind";
import { FetchOutputReader, type JoiningFiles } from "./yt-dlp-fetch-output";

/** Gives a reader the lines of a fetch's output, and returns the progress each line told (null: none). */
function readLines(
  reader: FetchOutputReader,
  lines: readonly string[],
): (DownloadProgress | null)[] {
  return lines.map((line) => reader.readLine(line));
}

function progressOf(receivedBytes: number, totalBytes: number | null): DownloadProgress {
  return { receivedBytes, totalBytes };
}

describe("FetchOutputReader", () => {
  it("follows the fetch of one file, as a video's sound is", () => {
    const reader = new FetchOutputReader();

    const progress = readLines(reader, [
      "[youtube] Extracting URL: https://www.youtube.com/watch?v=jNQXAC9IVRw",
      "[size]252182",
      "[fetching]1024|252182|NA",
      "[fetching]130048|252182|NA",
      "[fetching]252182|252182|NA",
      String.raw`[fetched]1114313512|C:\Users\someone\downloads\fetched.webm`,
    ]);

    expect(progress).toEqual([
      null,
      null,
      progressOf(1024, 252182),
      progressOf(130048, 252182),
      progressOf(252182, 252182),
      null,
    ]);
    expect(reader.getFetchedFile()).toEqual({
      filePath: String.raw`C:\Users\someone\downloads\fetched.webm`,
      publishedAt: "2005-04-24T03:31:52.000Z",
    });
  });

  it("adds up the two files of a video, its picture and then its sound", () => {
    const reader = new FetchOutputReader();

    const progress = readLines(reader, [
      "[size]742369",
      "[fetching]1024|433081|NA",
      "[fetching]433081|433081|NA",
      "[fetching]433081|433081|NA",
      "[fetching]1024|309288|NA",
      "[fetching]309288|309288|NA",
    ]);

    expect(progress).toEqual([
      null,
      progressOf(1024, 742369),
      progressOf(433081, 742369),
      progressOf(433081, 742369),
      progressOf(434105, 742369),
      progressOf(742369, 742369),
    ]);
  });

  it("uses the first file's own size while the size of everything is not known", () => {
    const reader = new FetchOutputReader();

    const progress = readLines(reader, [
      "[size]NA",
      "[fetching]1024|433081|NA",
      "[fetching]433081|433081|NA",
      "[fetching]1024|309288|NA",
    ]);

    expect(progress).toEqual([
      null,
      progressOf(1024, 433081),
      progressOf(433081, 433081),
      progressOf(434105, null),
    ]);
  });

  it("counts a file that was there in full already, of which only the total is told", () => {
    const reader = new FetchOutputReader();

    const progress = readLines(reader, [
      "[size]742369",
      "[fetching]NA|433081|NA",
      "[fetching]100000|309288|NA",
      "[fetching]309288|309288|NA",
    ]);

    expect(progress).toEqual([
      null,
      progressOf(433081, 742369),
      progressOf(533081, 742369),
      progressOf(742369, 742369),
    ]);
  });

  it("uses yt-dlp's estimate of a file's size where it states no size", () => {
    const reader = new FetchOutputReader();

    expect(reader.readLine("[fetching]1024|NA|500000.5")).toEqual(progressOf(1024, 500001));
    expect(reader.readLine("[fetching]2048|NA|NA")).toEqual(progressOf(2048, null));
  });

  it("never tells more received than the total", () => {
    const reader = new FetchOutputReader();

    reader.readLine("[size]1000");

    expect(reader.readLine("[fetching]2000|NA|NA")).toEqual(progressOf(2000, 2000));
  });

  it("tells no progress for a line without the received bytes, or for other lines", () => {
    const reader = new FetchOutputReader();

    expect(
      readLines(reader, ["[fetching]NA|NA|NA", "[fetching]", "[download] 100% of 246.27KiB", ""]),
    ).toEqual([null, null, null, null]);
  });

  it("knows no finished file before the output tells of one", () => {
    const reader = new FetchOutputReader();

    reader.readLine("[fetching]1024|252182|NA");

    expect(reader.getFetchedFile()).toBeNull();
  });

  it("reads a finished file whose upload time yt-dlp doesn't know", () => {
    const reader = new FetchOutputReader();

    reader.readLine(String.raw`[fetched]NA|C:\downloads\שומר סף\fetched.mp4`);

    expect(reader.getFetchedFile()).toEqual({
      filePath: String.raw`C:\downloads\שומר סף\fetched.mp4`,
      publishedAt: null,
    });
  });

  it("knows no finished file from a line that names none", () => {
    const reader = new FetchOutputReader();

    reader.readLine("[fetched]1114313512|");
    expect(reader.getFetchedFile()).toBeNull();

    reader.readLine("[fetched]1114313512");
    expect(reader.getFetchedFile()).toBeNull();
  });

  it("tells of the file a sound is about to arrive in, under the name it has until it is complete", () => {
    const arrivingSounds: ArrivingSound[] = [];
    const reader = new FetchOutputReader({ onArriving: (sound) => arrivingSounds.push(sound) });

    const progress = reader.readLine(
      String.raw`[arriving]1114313512|C:\downloads\שומר סף\fetched.webm`,
    );

    expect(progress).toBeNull();
    expect(arrivingSounds).toEqual([
      {
        filePath: String.raw`C:\downloads\שומר סף\fetched.webm.part`,
        publishedAt: "2005-04-24T03:31:52.000Z",
      },
    ]);
    expect(reader.getFetchedFile()).toBeNull();
  });

  it("tells of an arriving sound whose upload time yt-dlp doesn't know, and of none where no file is named", () => {
    const arrivingSounds: ArrivingSound[] = [];
    const reader = new FetchOutputReader({ onArriving: (sound) => arrivingSounds.push(sound) });

    readLines(reader, [
      String.raw`[arriving]NA|C:\downloads\fetched.webm`,
      "[arriving]1114313512|",
      "[arriving]",
    ]);

    expect(arrivingSounds).toEqual([
      { filePath: String.raw`C:\downloads\fetched.webm.part`, publishedAt: null },
    ]);
  });

  it("tells of the joining of a video's picture and sound, with the file they go into and their size", () => {
    const joinings: JoiningFiles[] = [];
    const reader = new FetchOutputReader({ onJoining: (joining) => joinings.push(joining) });

    readLines(reader, [
      "[size]742369",
      "[fetching]433081|433081|NA",
      "[fetching]309288|309288|NA",
      String.raw`[joining]137|C:\downloads\שומר סף\fetched.mp4`,
    ]);

    expect(joinings).toEqual([
      {
        unfinishedFilePath: String.raw`C:\downloads\שומר סף\fetched.temp.mp4`,
        fetchedBytes: 742369,
      },
    ]);
  });

  it("tells of no joining for a video that came as one file", () => {
    const joinings: JoiningFiles[] = [];
    const reader = new FetchOutputReader({ onJoining: (joining) => joinings.push(joining) });

    readLines(reader, [
      String.raw`[joining]|C:\downloads\fetched.mp4`,
      String.raw`[joining]NA|C:\downloads\fetched.mp4`,
      "[joining]137|",
    ]);

    expect(joinings).toEqual([]);
  });
});
